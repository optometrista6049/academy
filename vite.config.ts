import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import {defineConfig} from 'vite';

export default defineConfig(({ command }) => {
  const VIRTUAL_REPO_ASSETS_ID = 'virtual:repo-assets';
  const RESOLVED_VIRTUAL_REPO_ASSETS_ID = '\0' + VIRTUAL_REPO_ASSETS_ID;
  const isProdBuild = command === 'build';

  const computeSha256Short = (input: Buffer | string) =>
    crypto.createHash('sha256').update(input).digest('hex').slice(0, 12);

  type RepoAssetHashInfo = { hash: string; size: number; mtimeMs: number };
  type PdfManifestEntry = {
    missionId: string;
    missionLabel: string;
    title: string;
    catalogId?: string;
    updatedAt: number;
    sha256?: string;
    size?: number;
  };
  type RepoModelEntry = {
    filename: string;
    assetPath: string;
    url: string;
    size: number;
    hash: string;
  };

  const scanPublicAssetsState = () => {
    const publicAssetsDir = path.resolve(__dirname, 'public/assets');
    const hashes: Record<string, RepoAssetHashInfo> = {};

    const walkAssets = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          walkAssets(full);
        } else if (ent.isFile()) {
          if (/\.backup/i.test(ent.name) || ent.name === 'dev_world_versions.json' || ent.name === 'world_layout_versions.json') {
            continue;
          }
          try {
            const stat = fs.statSync(full);
            if (stat.size <= 50 * 1024 * 1024) {
              const relFromPublic = path.relative(path.resolve(__dirname, 'public'), full).replace(/\\/g, '/');
              const buf = fs.readFileSync(full);
              hashes[relFromPublic] = {
                hash: computeSha256Short(buf),
                size: stat.size,
                mtimeMs: stat.mtimeMs
              };
            }
          } catch (_) {}
        }
      }
    };

    walkAssets(publicAssetsDir);

    const docsManifestPath = path.resolve(publicAssetsDir, 'docs/docs_manifest.json');
    const docsManifest: Record<string, PdfManifestEntry> = {};
    try {
      if (fs.existsSync(docsManifestPath)) {
        const parsed = JSON.parse(fs.readFileSync(docsManifestPath, 'utf8'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          for (const [fname, entry] of Object.entries(parsed)) {
            if (!entry || typeof entry !== 'object') continue;
            const e = entry as Record<string, unknown>;
            const info = hashes[`assets/docs/${fname}`];
            docsManifest[fname] = {
              missionId: String(e.missionId || 'unassigned'),
              missionLabel: String(e.missionLabel || 'Sin misión asignada'),
              title: String(e.title || ''),
              ...(e.catalogId ? { catalogId: String(e.catalogId) } : {}),
              updatedAt: Number(e.updatedAt || 0),
              ...(info ? { sha256: info.hash, size: info.size } : {})
            };
          }
        }
      }
    } catch (_) {}

    const modelsList: RepoModelEntry[] = Object.entries(hashes)
      .filter(([assetPath]) => assetPath.toLowerCase().startsWith('assets/models/custom/') && /\.(glb|gltf)$/i.test(assetPath))
      .map(([assetPath, info]) => {
        const filename = path.basename(assetPath);
        return {
          filename,
          assetPath,
          url: `./${assetPath}`,
          size: info.size,
          hash: info.hash
        };
      })
      .sort((a, b) => a.filename.localeCompare(b.filename));

    return {
      buildTimestamp: Date.now(),
      hashes,
      docsManifest,
      modelsList
    };
  };

  const publicDir = path.resolve(__dirname, 'public');

  const isModelAssetCandidate = (entry: Record<string, unknown> | null | undefined): boolean => {
    if (!entry || typeof entry !== 'object') return false;
    if (entry.source === 'glb') return true;
    if (typeof entry.url !== 'string') return false;
    const raw = entry.url.trim();
    if (!raw) return false;
    return /\.(?:glb|gltf)(?:[?#].*)?$/i.test(raw) || /^(?:blob|data):/i.test(raw) || /assets\/models\//i.test(raw);
  };

  type ModelValidationResult =
    | { ok: true; relAsset: string; reason?: undefined }
    | { ok: false; relAsset?: undefined; reason: string };

  const validatePhysicalModelOnDisk = (
    rawUrl: unknown,
    snapshot: ReturnType<typeof scanPublicAssetsState>
  ): ModelValidationResult => {
    const raw = String(rawUrl || '').trim();
    if (!raw) {
      return { ok: false, reason: 'URL de modelo vacía' };
    }
    if (/^(?:blob|data):/i.test(raw)) {
      return { ok: false, reason: 'URL temporal (blob:/data:) no permitida para exportación' };
    }
    if (/^https?:\/\//i.test(raw)) {
      return { ok: false, reason: 'URL externa no permitida; debe residir en public/assets/models/' };
    }

    const cleaned = raw
      .split(/[?#]/)[0]
      .replace(/^\.\//, '')
      .replace(/^\/+/, '')
      .replace(/\\/g, '/');

    if (!cleaned || !/\.(?:glb|gltf)$/i.test(cleaned)) {
      return { ok: false, reason: `Ruta no apunta a un archivo .glb/.gltf (${raw})` };
    }

    const absTarget = path.resolve(publicDir, cleaned);
    if (!absTarget.startsWith(publicDir + path.sep)) {
      return { ok: false, reason: 'Ruta fuera del directorio public/' };
    }

    const parentDir = path.dirname(absTarget);
    const exactName = path.basename(absTarget);
    const existsExactCase =
      Boolean(snapshot.hashes[cleaned]) &&
      fs.existsSync(parentDir) &&
      fs.readdirSync(parentDir).includes(exactName);

    if (!existsExactCase) {
      return { ok: false, reason: `Falta el archivo físico public/${cleaned} (o difieren mayúsculas/minúsculas)` };
    }

    if (/\.glb$/i.test(exactName)) {
      const fd = fs.openSync(absTarget, 'r');
      try {
        const header = Buffer.alloc(12);
        const bytesRead = fs.readSync(fd, header, 0, 12, 0);
        if (bytesRead < 12 || header.subarray(0, 4).toString('ascii') !== 'glTF') {
          return { ok: false, reason: `public/${cleaned} no es un binario .glb válido (cabecera glTF ausente)` };
        }
      } finally {
        fs.closeSync(fd);
      }
    }

    return { ok: true, relAsset: cleaned };
  };

  const baselineRepoAssets = scanPublicAssetsState();

  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'repo-assets-manifest-plugin',
        resolveId(id) {
          if (id === VIRTUAL_REPO_ASSETS_ID) {
            return RESOLVED_VIRTUAL_REPO_ASSETS_ID;
          }
        },
        load(id) {
          if (id === RESOLVED_VIRTUAL_REPO_ASSETS_ID) {
            const snapshot = scanPublicAssetsState();
            return `
export const REPO_BUILD_TIMESTAMP = ${snapshot.buildTimestamp};
export const REPO_ASSET_HASHES = ${JSON.stringify(snapshot.hashes, null, 2)};
export const REPO_DOCS_MANIFEST = ${JSON.stringify(snapshot.docsManifest, null, 2)};
export const REPO_MODELS_LIST = ${JSON.stringify(snapshot.modelsList, null, 2)};
`;
          }
        },
        buildStart() {
          const snapshot = scanPublicAssetsState();
          const missingManifestDocs = Object.keys(snapshot.docsManifest).filter(
            (fname) => !snapshot.hashes[`assets/docs/${fname}`]
          );
          if (missingManifestDocs.length > 0) {
            this.warn(
              `[RepoAssets] docs_manifest.json referencia archivos ausentes en public/assets/docs/: ${missingManifestDocs.join(', ')}`
            );
          }

          // Validar que cada modelo .glb/.gltf referenciado en src/, manifiestos del escenario y catálogo exista en public/ (case-sensitive y sin blob:/data:)
          const srcDir = path.resolve(__dirname, 'src');
          const referencedModels = new Map<string, Set<string>>();
          const modelRefRegex = /['"`](?:\.?\/)?(assets\/models\/[A-Za-z0-9_./-]+\.(?:glb|gltf))['"`]/g;

          const scanSourceForModels = (dir: string) => {
            if (!fs.existsSync(dir)) return;
            for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
              const full = path.join(dir, ent.name);
              if (ent.isDirectory()) {
                scanSourceForModels(full);
              } else if (ent.isFile() && /\.(js|ts|jsx|tsx)$/i.test(ent.name)) {
                try {
                  const text = fs.readFileSync(full, 'utf8');
                  let match: RegExpExecArray | null;
                  modelRefRegex.lastIndex = 0;
                  while ((match = modelRefRegex.exec(text)) !== null) {
                    const relAsset = match[1];
                    if (!referencedModels.has(relAsset)) {
                      referencedModels.set(relAsset, new Set());
                    }
                    referencedModels.get(relAsset)!.add(path.relative(__dirname, full).replace(/\\/g, '/'));
                  }
                } catch (_) {}
              }
            }
          };

          scanSourceForModels(srcDir);

          const modelIssues: string[] = [];
          for (const [relAsset, sources] of referencedModels.entries()) {
            const check = validatePhysicalModelOnDisk(relAsset, snapshot);
            if (!check.ok) {
              modelIssues.push(`${check.reason} (referenciado en ${Array.from(sources).join(', ')})`);
            }
          }

          const validateManifestEntries = (entries: unknown, label: string) => {
            if (!Array.isArray(entries)) return;
            for (const item of entries) {
              if (!item || typeof item !== 'object') continue;
              const rec = item as Record<string, unknown>;
              if (!isModelAssetCandidate(rec)) continue;
              const check = validatePhysicalModelOnDisk(rec.url, snapshot);
              if (!check.ok) {
                const name = String(rec.name || rec.id || 'sin-nombre');
                modelIssues.push(`${label} -> "${name}" (${String(rec.url || 'sin URL')}): ${check.reason}`);
              }
            }
          };

          const inspectJsonManifest = (relPath: string, arrayKey: 'objects' | 'items') => {
            const absPath = path.resolve(__dirname, relPath);
            if (!fs.existsSync(absPath)) return;
            try {
              const parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
              const list = Array.isArray(parsed) ? parsed : parsed?.[arrayKey];
              validateManifestEntries(list, relPath);
            } catch (err) {
              modelIssues.push(`${relPath}: JSON inválido (${String(err)})`);
            }
          };

          const extractJsonArrayAfterExport = (text: string, exportName: string): string | null => {
            const declMatch = text.match(new RegExp(`export\\s+const\\s+${exportName}\\s*=\\s*\\[`));
            if (!declMatch || declMatch.index === undefined) return null;
            const startIdx = declMatch.index + declMatch[0].length - 1;
            let depth = 0;
            let inString = false;
            let escaped = false;
            for (let i = startIdx; i < text.length; i++) {
              const ch = text[i];
              if (inString) {
                if (escaped) {
                  escaped = false;
                } else if (ch === '\\') {
                  escaped = true;
                } else if (ch === '"') {
                  inString = false;
                }
                continue;
              }
              if (ch === '"') {
                inString = true;
              } else if (ch === '[') {
                depth++;
              } else if (ch === ']') {
                depth--;
                if (depth === 0) {
                  return text.slice(startIdx, i + 1);
                }
              }
            }
            return null;
          };

          const inspectJsExportArray = (relPath: string, exportName: string) => {
            const absPath = path.resolve(__dirname, relPath);
            if (!fs.existsSync(absPath)) return;
            try {
              const text = fs.readFileSync(absPath, 'utf8');
              const jsonSlice = extractJsonArrayAfterExport(text, exportName);
              if (jsonSlice) {
                const parsed = JSON.parse(jsonSlice);
                validateManifestEntries(parsed, `${relPath} (${exportName})`);
              } else {
                modelIssues.push(`${relPath} (${exportName}): no se encontró el array exportado`);
              }
            } catch (err) {
              modelIssues.push(`${relPath} (${exportName}): no se pudo validar (${String(err)})`);
            }
          };

          inspectJsExportArray('src/systems/worldObjectsDefaults.js', 'DEFAULT_PLACED_WORLD_OBJECTS');
          inspectJsonManifest('public/assets/data/world_placed_objects.json', 'objects');
          inspectJsonManifest('assets/data/world_placed_objects.json', 'objects');

          inspectJsExportArray('src/systems/customItemStorage.js', 'DEFAULT_3D_PRESETS');
          inspectJsonManifest('public/assets/data/custom_3d_items.json', 'items');
          inspectJsonManifest('assets/data/custom_3d_items.json', 'items');

          if (modelIssues.length > 0) {
            const msg = `[RepoAssets] Problemas con modelos 3D para exportación/GitHub Pages:\n - ${modelIssues.join('\n - ')}`;
            if (isProdBuild) {
              this.error(msg);
            } else {
              this.warn(msg);
            }
          }
        }
      },
      {
        name: 'logo-upload-server',
        configureServer(server) {
          const readRequestBody = (
            req: import('http').IncomingMessage,
            maxBytes: number = 50 * 1024 * 1024
          ): Promise<string> => {
            return new Promise((resolve, reject) => {
              const chunks: Buffer[] = [];
              let totalBytes = 0;
              let settled = false;
              req.on('data', (chunk: Buffer | string) => {
                if (settled) return;
                const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
                totalBytes += buf.length;
                if (totalBytes > maxBytes) {
                  settled = true;
                  req.destroy();
                  reject(new Error(`Payload demasiado grande (máximo ${Math.round(maxBytes / (1024 * 1024))} MB)`));
                  return;
                }
                chunks.push(buf);
              });
              req.on('end', () => {
                if (!settled) {
                  settled = true;
                  resolve(Buffer.concat(chunks).toString('utf8'));
                }
              });
              req.on('error', (err) => {
                if (!settled) {
                  settled = true;
                  reject(err);
                }
              });
            });
          };

          server.middlewares.use('/api/repo-assets-status', (_req, res) => {
            try {
              const live = scanPublicAssetsState();
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({
                success: true,
                baseline: baselineRepoAssets,
                live
              }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: String(err) }));
            }
          });

          server.middlewares.use('/api/upload-logo', async (req, res) => {
            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const data = JSON.parse(body || '{}');
                let logoHash = '';
                let logoSize = 0;
                const publicUiDir = path.resolve(__dirname, 'public/assets/ui');
                fs.mkdirSync(publicUiDir, { recursive: true });

                if (data.cleanBase64Data) {
                  const cleanBuffer = Buffer.from(
                    data.cleanBase64Data.replace(/^data:image\/\w+;base64,/, ''),
                    'base64'
                  );
                  logoHash = computeSha256Short(cleanBuffer);
                  logoSize = cleanBuffer.length;
                  fs.writeFileSync(path.resolve(publicUiDir, 'monteserin_academy_logo_clean.png'), cleanBuffer);
                  fs.writeFileSync(path.resolve(publicUiDir, 'monteserin_academy_logo.png'), cleanBuffer);
                  fs.writeFileSync(path.resolve(publicUiDir, 'monteserin_academy_logo_trans.png'), cleanBuffer);
                  fs.writeFileSync(path.resolve(publicUiDir, 'monteserin_official_logo.png'), cleanBuffer);
                  try {
                    fs.mkdirSync(path.resolve(__dirname, 'src/assets/images'), { recursive: true });
                    fs.writeFileSync(path.resolve(__dirname, 'src/assets/images/monteserin_official_logo.png'), cleanBuffer);
                  } catch (_) {}
                }
                if (data.rawBase64Data) {
                  const rawBuffer = Buffer.from(
                    data.rawBase64Data.replace(/^data:image\/\w+;base64,/, ''),
                    'base64'
                  );
                  fs.writeFileSync(path.resolve(publicUiDir, 'monteserin_academy_logo_raw.png'), rawBuffer);
                }
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: true,
                  message: 'Logotipo guardado en public/assets/ui/',
                  hash: logoHash,
                  size: logoSize,
                  url: './assets/ui/monteserin_academy_logo_clean.png'
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: String(err) }));
              }
            } else {
              res.statusCode = 405;
              res.end('Method Not Allowed');
            }
          });

          server.middlewares.use('/api/upload-carnet', async (req, res) => {
            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const data = JSON.parse(body || '{}');
                let carnetHash = '';
                let carnetSize = 0;
                if (data.carnetBase64Data) {
                  const carnetBuffer = Buffer.from(
                    data.carnetBase64Data.replace(/^data:image\/\w+;base64,/, ''),
                    'base64'
                  );
                  carnetHash = computeSha256Short(carnetBuffer);
                  carnetSize = carnetBuffer.length;
                  const publicCarnetDir = path.resolve(__dirname, 'public/assets/carnet');
                  const publicUiDir = path.resolve(__dirname, 'public/assets/ui');
                  fs.mkdirSync(publicCarnetDir, { recursive: true });
                  fs.mkdirSync(publicUiDir, { recursive: true });
                  fs.writeFileSync(path.resolve(publicCarnetDir, 'carnet_oficial.jpg'), carnetBuffer);
                  fs.writeFileSync(path.resolve(publicUiDir, 'ASPIRANTE.jpg'), carnetBuffer);
                }
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({
                  success: true,
                  message: 'Carnet JPG guardado en public/assets/',
                  hash: carnetHash,
                  size: carnetSize,
                  url: './assets/ui/ASPIRANTE.jpg'
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: String(err) }));
              }
            } else {
              res.statusCode = 405;
              res.end('Method Not Allowed');
            }
          });

          server.middlewares.use('/api/upload-custom-model', async (req, res) => {
            const publicCustomDir = path.resolve(__dirname, 'public/assets/models/custom');

            if (req.method === 'GET') {
              try {
                const seen = new Map<string, { filename: string; url: string; assetPath: string; size: number; hash: string }>();
                if (fs.existsSync(publicCustomDir)) {
                  for (const entry of fs.readdirSync(publicCustomDir)) {
                    if (!/\.(glb|gltf)$/i.test(entry)) continue;
                    const fullPath = path.resolve(publicCustomDir, entry);
                    try {
                      const stat = fs.statSync(fullPath);
                      if (stat.isFile() && !seen.has(entry)) {
                        seen.set(entry, {
                          filename: entry,
                          assetPath: `assets/models/custom/${entry}`,
                          url: `./assets/models/custom/${entry}`,
                          size: stat.size,
                          hash: computeSha256Short(fs.readFileSync(fullPath))
                        });
                      }
                    } catch (_) {}
                  }
                }

                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({
                  success: true,
                  models: Array.from(seen.values()).sort((a, b) => a.filename.localeCompare(b.filename))
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const { filename, base64Data } = JSON.parse(body || '{}');
                if (!filename || !base64Data) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename y base64Data son requeridos' }));
                }

                const safeName = path
                  .basename(String(filename || '').trim())
                  .replace(/[^a-zA-Z0-9._-]/g, '_')
                  .replace(/^\.+/, '');
                if (!safeName || safeName === '.' || safeName === '..' || !/\.(glb|gltf)$/i.test(safeName)) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename inválido (solo se permiten .glb o .gltf)' }));
                }
                const buffer = Buffer.from(
                  base64Data.replace(/^data:.*?;base64,/, ''),
                  'base64'
                );
                if (!buffer.length || buffer.length > 50 * 1024 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'Archivo vacío o superior a 50 MB' }));
                }
                if (safeName.toLowerCase().endsWith('.glb')) {
                  if (buffer.length < 12 || buffer.subarray(0, 4).toString('ascii') !== 'glTF') {
                    res.statusCode = 400;
                    res.setHeader('Content-Type', 'application/json');
                    return res.end(JSON.stringify({ error: 'El archivo .glb no tiene una cabecera binaria glTF válida' }));
                  }
                } else {
                  try {
                    const gltfJson = JSON.parse(buffer.toString('utf8'));
                    if (!gltfJson || typeof gltfJson !== 'object') {
                      throw new Error('JSON glTF inválido');
                    }
                  } catch {
                    res.statusCode = 400;
                    res.setHeader('Content-Type', 'application/json');
                    return res.end(JSON.stringify({ error: 'El archivo .gltf no contiene un JSON válido' }));
                  }
                }

                fs.mkdirSync(publicCustomDir, { recursive: true });
                const publicFilePath = path.resolve(publicCustomDir, safeName);
                fs.writeFileSync(publicFilePath, buffer);

                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({
                  success: true,
                  url: `./assets/models/custom/${safeName}`,
                  assetPath: `assets/models/custom/${safeName}`,
                  filename: safeName,
                  size: buffer.length,
                  hash: computeSha256Short(buffer)
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            if (req.method === 'DELETE') {
              const handleDeleteModel = (rawName: string) => {
                const safeName = path
                  .basename(String(rawName || '').trim())
                  .replace(/[^a-zA-Z0-9._-]/g, '_')
                  .replace(/^\.+/, '');
                if (!safeName || safeName === '.' || safeName === '..') {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename inválido' }));
                }
                let deleted = false;
                const p = path.resolve(publicCustomDir, safeName);
                if (fs.existsSync(p)) {
                  fs.unlinkSync(p);
                  deleted = true;
                }
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ success: true, deleted, filename: safeName }));
              };

              try {
                const parsedUrl = new URL(req.url || '', 'http://localhost');
                const queryName = parsedUrl.searchParams.get('filename');
                if (queryName) {
                  return handleDeleteModel(queryName);
                }
                const body = await readRequestBody(req);
                const parsed = JSON.parse(body || '{}');
                if (!parsed.filename) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename es requerido' }));
                }
                return handleDeleteModel(parsed.filename);
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            res.statusCode = 405;
            res.end('Method Not Allowed');
          });

          // Servidor estático directo para modelos personalizados (fuente única: public/assets/models/custom)
          server.middlewares.use('/assets/models/custom', (req, res, next) => {
            const cleanUrl = (req.url || '').split('?')[0].replace(/^\//, '');
            let decodedUrl = '';
            try {
              decodedUrl = decodeURIComponent(cleanUrl);
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: 'Malformed model URL' }));
            }
            const safeFile = path.basename(decodedUrl);
            if (!safeFile) {
              return next();
            }
            const pubFile = path.resolve(__dirname, 'public/assets/models/custom', safeFile);
            if (fs.existsSync(pubFile)) {
              const stat = fs.statSync(pubFile);
              res.setHeader('Content-Type', safeFile.toLowerCase().endsWith('.gltf') ? 'model/gltf+json' : 'model/gltf-binary');
              res.setHeader('Content-Length', String(stat.size));
              res.setHeader('Cache-Control', 'no-cache');
              if (req.method === 'HEAD') {
                res.statusCode = 200;
                return res.end();
              }
              return fs.createReadStream(pubFile).pipe(res);
            }
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'Custom model not found', filename: safeFile }));
          });

          // ======================================================
          // GESTOR PERMANENTE DE DOCUMENTOS PDF (Fuente única: public/assets/docs)
          // ======================================================
          server.middlewares.use('/api/upload-pdf', async (req, res) => {
            const publicDocsDir = path.resolve(__dirname, 'public/assets/docs');
            const manifestFilename = 'docs_manifest.json';

            const DOC_EXT_REGEX = /\.(pdf|jpe?g|png|webp)$/i;

            const detectBufferDocFormat = (buffer: Buffer): '.pdf' | '.jpg' | '.png' | '.webp' | null => {
              if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') return '.pdf';
              if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
              if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return '.png';
              if (
                buffer.length >= 12 &&
                buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
                buffer.subarray(8, 12).toString('ascii') === 'WEBP'
              ) return '.webp';
              return null;
            };

            const sanitizeDocName = (rawName: string, fallbackExt: string = '.pdf') => {
              const base = path.basename(String(rawName || '').trim());
              let clean = base.replace(/[^a-zA-Z0-9._-]/g, '_');
              clean = clean.replace(/^\.+/, '');
              const safeExt = DOC_EXT_REGEX.test(`x${fallbackExt}`) ? fallbackExt : '.pdf';
              if (!clean) clean = `documento_${Date.now()}${safeExt}`;
              if (!DOC_EXT_REGEX.test(clean)) {
                clean = clean.replace(/\.[^.]+$/, '') + safeExt;
              }
              return clean;
            };

            const isImageFilename = (fname: string) => /\.(jpe?g|png|webp)$/i.test(String(fname || ''));

            const validateDocBuffer = (buffer: Buffer, fname: string): string | null => {
              const lower = fname.toLowerCase();
              const detectedExt = detectBufferDocFormat(buffer);
              if (lower.endsWith('.pdf')) {
                if (detectedExt !== '.pdf') {
                  if (detectedExt) {
                    return `El archivo subido es ${detectedExt.toUpperCase()}, pero el nombre de destino termina en .pdf. Cambia la extensión a ${detectedExt} o usa "+ Nuevo Documento".`;
                  }
                  return 'El archivo seleccionado no tiene una cabecera PDF válida (%PDF-).';
                }
                return null;
              }
              if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
                if (detectedExt !== '.jpg') {
                  if (detectedExt) {
                    return `El archivo subido es ${detectedExt.toUpperCase()}, pero el nombre de destino termina en .jpg.`;
                  }
                  return 'El archivo seleccionado no es una imagen JPG válida.';
                }
                return null;
              }
              if (lower.endsWith('.png')) {
                if (detectedExt !== '.png') {
                  if (detectedExt) {
                    return `El archivo subido es ${detectedExt.toUpperCase()}, pero el nombre de destino termina en .png.`;
                  }
                  return 'El archivo seleccionado no es una imagen PNG válida.';
                }
                return null;
              }
              if (lower.endsWith('.webp')) {
                if (detectedExt !== '.webp') {
                  if (detectedExt) {
                    return `El archivo subido es ${detectedExt.toUpperCase()}, pero el nombre de destino termina en .webp.`;
                  }
                  return 'El archivo seleccionado no es una imagen WEBP válida.';
                }
                return null;
              }
              return 'Formato de documento no soportado.';
            };

            const sanitizeMetaText = (raw: unknown, maxLen: number = 120) =>
              String(raw || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);

            const inferDefaultMeta = (fname: string) => {
              const lower = fname.toLowerCase();
              if (lower === 'higiene_visual.pdf' || lower.includes('higien')) {
                return {
                  missionId: 'mission002',
                  missionLabel: 'Misión 2: El Registro de Entrada',
                  title: 'Guía de Higiene Visual y Postural'
                };
              }
              if (lower === 'control_tiempo.pdf') {
                return {
                  missionId: 'mission002',
                  missionLabel: 'Misión 2: El Registro de Entrada',
                  title: 'Sistema de Control de Tiempo'
                };
              }
              const prefixMatch = lower.match(/^m(\d{2,3})_/);
              if (prefixMatch) {
                const num = Number(prefixMatch[1]);
                const padded = String(num).padStart(3, '0');
                return {
                  missionId: `mission${padded}`,
                  missionLabel: `Misión ${num}`,
                  title: ''
                };
              }
              return {
                missionId: 'unassigned',
                missionLabel: 'Sin misión asignada',
                title: ''
              };
            };

            const sanitizeCatalogId = (raw: unknown) =>
              sanitizeMetaText(raw, 60).replace(/[^a-zA-Z0-9_-]/g, '');

            const readDocsManifest = (): Record<string, PdfManifestEntry> => {
              const p = path.resolve(publicDocsDir, manifestFilename);
              try {
                if (fs.existsSync(p)) {
                  const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
                  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    return parsed as Record<string, PdfManifestEntry>;
                  }
                }
              } catch (_) {}
              return {};
            };

            const writeDocsManifest = (manifest: Record<string, PdfManifestEntry>) => {
              const json = JSON.stringify(manifest, null, 2) + '\n';
              fs.mkdirSync(publicDocsDir, { recursive: true });
              fs.writeFileSync(path.resolve(publicDocsDir, manifestFilename), json, 'utf8');
            };

            if (req.method === 'GET') {
              try {
                const manifest = readDocsManifest();
                const docs: Array<{
                  filename: string;
                  fileType: 'image' | 'pdf';
                  url: string;
                  assetPath: string;
                  size: number;
                  hash: string;
                  updatedAt: number;
                  inPublic: boolean;
                  inRepoBaseline: boolean;
                  matchesRepoHash: boolean;
                  missionId: string;
                  missionLabel: string;
                  title: string;
                  catalogId: string;
                  manifestUpdatedAt: number;
                }> = [];

                if (fs.existsSync(publicDocsDir)) {
                  for (const entry of fs.readdirSync(publicDocsDir)) {
                    if (!DOC_EXT_REGEX.test(entry)) continue;
                    const fullPath = path.resolve(publicDocsDir, entry);
                    try {
                      const stat = fs.statSync(fullPath);
                      if (!stat.isFile()) continue;
                      const buf = fs.readFileSync(fullPath);
                      const fileHash = computeSha256Short(buf);
                      const baselineInfo = baselineRepoAssets.hashes[`assets/docs/${entry}`];
                      const fallbackMeta = inferDefaultMeta(entry);
                      const savedMeta = manifest[entry];
                      docs.push({
                        filename: entry,
                        fileType: isImageFilename(entry) ? 'image' : 'pdf',
                        url: `./assets/docs/${encodeURIComponent(entry)}`,
                        assetPath: `assets/docs/${entry}`,
                        size: stat.size,
                        hash: fileHash,
                        updatedAt: stat.mtimeMs,
                        inPublic: true,
                        inRepoBaseline: Boolean(baselineInfo),
                        matchesRepoHash: Boolean(baselineInfo && baselineInfo.hash === fileHash),
                        missionId: sanitizeMetaText(savedMeta?.missionId, 60) || fallbackMeta.missionId,
                        missionLabel: sanitizeMetaText(savedMeta?.missionLabel, 120) || fallbackMeta.missionLabel,
                        title: sanitizeMetaText(savedMeta?.title, 120) || fallbackMeta.title,
                        catalogId: sanitizeCatalogId(savedMeta?.catalogId),
                        manifestUpdatedAt: Number(savedMeta?.updatedAt || 0)
                      });
                    } catch (_) {}
                  }
                }

                docs.sort((a, b) => a.filename.localeCompare(b.filename));
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({
                  success: true,
                  docs,
                  manifest,
                  baselineManifest: baselineRepoAssets.docsManifest
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const {
                  filename,
                  base64Data,
                  overwrite = false,
                  missionId,
                  missionLabel,
                  title,
                  catalogId
                } = JSON.parse(body || '{}');

                if (!filename || !base64Data) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename y base64Data son requeridos' }));
                }

                const cleanBase64 = String(base64Data).replace(/^data:.*?;base64,/i, '');
                const buffer = Buffer.from(cleanBase64, 'base64');

                if (!buffer.length || buffer.length > 25 * 1024 * 1024) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'El archivo está vacío o supera el límite de 25 MB.' }));
                }

                const detectedExt = detectBufferDocFormat(buffer) || '.pdf';
                const safeName = sanitizeDocName(filename, detectedExt);

                const magicError = validateDocBuffer(buffer, safeName);
                if (magicError) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: magicError }));
                }

                const publicFilePath = path.resolve(publicDocsDir, safeName);
                if (!publicFilePath.startsWith(publicDocsDir + path.sep)) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'Nombre de archivo no permitido.' }));
                }

                if (fs.existsSync(publicFilePath) && !overwrite) {
                  res.statusCode = 409;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({
                    error: 'exists',
                    filename: safeName,
                    message: `Ya existe el archivo "${safeName}". Confirma si deseas reemplazarlo.`
                  }));
                }

                fs.mkdirSync(publicDocsDir, { recursive: true });
                fs.writeFileSync(publicFilePath, buffer);

                const fileHash = computeSha256Short(buffer);
                const fallbackMeta = inferDefaultMeta(safeName);
                const manifest = readDocsManifest();
                const prevMeta = manifest[safeName];
                const finalMissionId = sanitizeMetaText(missionId, 60) || prevMeta?.missionId || fallbackMeta.missionId;
                const finalMissionLabel = sanitizeMetaText(missionLabel, 120) || prevMeta?.missionLabel || fallbackMeta.missionLabel;
                const finalTitle = sanitizeMetaText(title, 120) || prevMeta?.title || fallbackMeta.title;
                const finalCatalogId = catalogId !== undefined
                  ? sanitizeCatalogId(catalogId)
                  : sanitizeCatalogId(prevMeta?.catalogId);
                const now = Date.now();

                if (finalCatalogId) {
                  for (const [k, entry] of Object.entries(manifest)) {
                    if (k !== safeName && entry?.catalogId === finalCatalogId) {
                      delete entry.catalogId;
                    }
                  }
                }

                manifest[safeName] = {
                  missionId: finalMissionId,
                  missionLabel: finalMissionLabel,
                  title: finalTitle,
                  ...(finalCatalogId ? { catalogId: finalCatalogId } : {}),
                  updatedAt: now
                };
                writeDocsManifest(manifest);

                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({
                  success: true,
                  filename: safeName,
                  url: `./assets/docs/${encodeURIComponent(safeName)}`,
                  assetPath: `assets/docs/${safeName}`,
                  size: buffer.length,
                  hash: fileHash,
                  updatedAt: now,
                  missionId: finalMissionId,
                  missionLabel: finalMissionLabel,
                  title: finalTitle,
                  catalogId: finalCatalogId
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            if (req.method === 'PATCH') {
              try {
                const body = await readRequestBody(req);
                const { filename, missionId, missionLabel, title, catalogId } = JSON.parse(body || '{}');
                if (!filename) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename es requerido' }));
                }
                const safeName = sanitizeDocName(filename);
                const publicFilePath = path.resolve(publicDocsDir, safeName);
                if (!fs.existsSync(publicFilePath)) {
                  res.statusCode = 404;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: `No existe el archivo "${safeName}" en public/assets/docs/.` }));
                }

                const fallbackMeta = inferDefaultMeta(safeName);
                const manifest = readDocsManifest();
                const prevMeta = manifest[safeName];
                const finalMissionId = sanitizeMetaText(missionId, 60) || prevMeta?.missionId || fallbackMeta.missionId;
                const finalMissionLabel = sanitizeMetaText(missionLabel, 120) || prevMeta?.missionLabel || fallbackMeta.missionLabel;
                const finalTitle = title !== undefined
                  ? sanitizeMetaText(title, 120)
                  : (prevMeta?.title || fallbackMeta.title);
                const finalCatalogId = catalogId !== undefined
                  ? sanitizeCatalogId(catalogId)
                  : sanitizeCatalogId(prevMeta?.catalogId);
                const now = Date.now();

                if (finalCatalogId) {
                  for (const [k, entry] of Object.entries(manifest)) {
                    if (k !== safeName && entry?.catalogId === finalCatalogId) {
                      delete entry.catalogId;
                    }
                  }
                }

                manifest[safeName] = {
                  missionId: finalMissionId,
                  missionLabel: finalMissionLabel,
                  title: finalTitle,
                  ...(finalCatalogId ? { catalogId: finalCatalogId } : {}),
                  updatedAt: now
                };
                writeDocsManifest(manifest);

                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({
                  success: true,
                  filename: safeName,
                  entry: manifest[safeName],
                  manifest
                }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            if (req.method === 'DELETE') {
              const handleDelete = (rawName: string) => {
                const safeName = sanitizeDocName(rawName);
                const publicFilePath = path.resolve(publicDocsDir, safeName);
                let deleted = false;
                if (fs.existsSync(publicFilePath)) {
                  fs.unlinkSync(publicFilePath);
                  deleted = true;
                }
                const manifest = readDocsManifest();
                if (manifest[safeName]) {
                  delete manifest[safeName];
                  writeDocsManifest(manifest);
                }
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ success: true, deleted, filename: safeName }));
              };

              try {
                const parsedUrl = new URL(req.url || '', 'http://localhost');
                const queryName = parsedUrl.searchParams.get('filename');
                if (queryName) {
                  return handleDelete(queryName);
                }

                const body = await readRequestBody(req);
                const parsed = JSON.parse(body || '{}');
                if (!parsed.filename) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ error: 'filename es requerido' }));
                }
                return handleDelete(parsed.filename);
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            res.statusCode = 405;
            res.end('Method Not Allowed');
          });

          // Servidor estático directo para documentos PDF/JSON (fuente única: public/assets/docs)
          server.middlewares.use('/assets/docs', (req, res, next) => {
            const cleanUrl = (req.url || '').split('?')[0].replace(/^\//, '');
            let decodedUrl = '';
            try {
              decodedUrl = decodeURIComponent(cleanUrl);
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ error: 'Malformed PDF URL' }));
            }
            const safeFile = path.basename(decodedUrl);
            if (!safeFile) {
              return next();
            }
            const pubFile = path.resolve(__dirname, 'public/assets/docs', safeFile);
            if (fs.existsSync(pubFile)) {
              const stat = fs.statSync(pubFile);
              const lowerFile = safeFile.toLowerCase();
              const isJson = lowerFile.endsWith('.json');
              const mimeType = isJson
                ? 'application/json; charset=utf-8'
                : lowerFile.endsWith('.jpg') || lowerFile.endsWith('.jpeg')
                  ? 'image/jpeg'
                  : lowerFile.endsWith('.png')
                    ? 'image/png'
                    : lowerFile.endsWith('.webp')
                      ? 'image/webp'
                      : 'application/pdf';
              res.setHeader('Content-Type', mimeType);
              if (!isJson) {
                res.setHeader('Content-Disposition', `inline; filename="${safeFile}"`);
              }
              res.setHeader('Content-Length', String(stat.size));
              res.setHeader('Cache-Control', 'no-cache');
              if (req.method === 'HEAD') {
                res.statusCode = 200;
                return res.end();
              }
              return fs.createReadStream(pubFile).pipe(res);
            }
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: 'PDF document not found', filename: safeFile }));
          });

          server.middlewares.use('/api/custom-items', async (req, res) => {
            const dataDir = path.resolve(__dirname, 'assets/data');
            const publicDataDir = path.resolve(__dirname, 'public/assets/data');
            const dataFile = path.resolve(dataDir, 'custom_3d_items.json');
            const publicDataFile = path.resolve(publicDataDir, 'custom_3d_items.json');

            const readItemsFromDisk = (): { items: unknown[]; updatedAt: number } => {
              const candidates = [publicDataFile, dataFile];
              for (const fPath of candidates) {
                try {
                  if (fs.existsSync(fPath)) {
                    const raw = fs.readFileSync(fPath, 'utf8');
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) {
                      const maxItemTs = parsed.reduce((acc: number, it: Record<string, unknown>) => Math.max(acc, Number(it?.updatedAt) || 0), 0);
                      return { items: parsed, updatedAt: maxItemTs };
                    }
                    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.items)) {
                      return { items: parsed.items, updatedAt: Number(parsed.updatedAt || 0) };
                    }
                  }
                } catch (e) {
                  console.warn('[Server] Error leyendo custom_3d_items.json:', e);
                }
              }
              return { items: [], updatedAt: 0 };
            };

            const writeItemsToDisk = (items: unknown[], updatedAt: number = Date.now()) => {
              try {
                fs.mkdirSync(dataDir, { recursive: true });
                fs.mkdirSync(publicDataDir, { recursive: true });
                const content = JSON.stringify({ items, updatedAt }, null, 2);
                fs.writeFileSync(dataFile, content, 'utf8');
                fs.writeFileSync(publicDataFile, content, 'utf8');
                return true;
              } catch (err) {
                console.error('[Server] Error escribiendo custom_3d_items.json:', err);
                return false;
              }
            };

            if (req.method === 'GET') {
              const { items, updatedAt } = readItemsFromDisk();
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, items, updatedAt }));
            }

            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const payload = JSON.parse(body || '{}');
                const { items: currentItems } = readItemsFromDisk();
                const { action } = payload;

                if (action === 'sync-all' && Array.isArray(payload.items)) {
                  const ts = Number(payload.updatedAt) || Date.now();
                  writeItemsToDisk(payload.items, ts);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, count: payload.items.length, updatedAt: ts }));
                }

                if (action === 'save' && payload.item) {
                  const idx = currentItems.findIndex((i: { id: string }) => i.id === payload.item.id);
                  if (idx >= 0) {
                    currentItems[idx] = payload.item;
                  } else {
                    currentItems.unshift(payload.item);
                  }
                  const ts = Date.now();
                  writeItemsToDisk(currentItems, ts);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, count: currentItems.length, updatedAt: ts }));
                }

                if (action === 'delete' && payload.id) {
                  const filtered = currentItems.filter((i: { id: string }) => i.id !== payload.id);
                  const ts = Date.now();
                  writeItemsToDisk(filtered, ts);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, count: filtered.length, updatedAt: ts }));
                }

                if (action === 'rename' && payload.id && payload.name) {
                  const target = currentItems.find((i: { id: string }) => i.id === payload.id) as { name?: string; updatedAt?: number } | undefined;
                  const ts = Date.now();
                  if (target) {
                    target.name = String(payload.name).trim();
                    target.updatedAt = ts;
                    writeItemsToDisk(currentItems, ts);
                  }
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, count: currentItems.length, updatedAt: ts }));
                }

                if (action === 'transform' && payload.id && payload.transform) {
                  const target = currentItems.find((i: { id: string }) => i.id === payload.id) as { transform?: unknown; socket?: string; scale?: number; updatedAt?: number } | undefined;
                  const ts = Date.now();
                  if (target) {
                    target.transform = payload.transform;
                    if (payload.transform.socket) target.socket = payload.transform.socket;
                    if (typeof payload.transform.scale === 'number') target.scale = payload.transform.scale;
                    target.updatedAt = ts;
                    writeItemsToDisk(currentItems, ts);
                  }
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, count: currentItems.length, updatedAt: ts }));
                }

                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Acción no reconocida' }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            res.statusCode = 405;
            res.end('Method Not Allowed');
          });

          server.middlewares.use('/api/world-objects', async (req, res) => {
            const dataDir = path.resolve(__dirname, 'assets/data');
            const publicDataDir = path.resolve(__dirname, 'public/assets/data');
            const dataFile = path.resolve(dataDir, 'world_placed_objects.json');
            const publicDataFile = path.resolve(publicDataDir, 'world_placed_objects.json');
            const devVersionsFile = path.resolve(dataDir, 'dev_world_versions.json');
            const MAX_VERSIONS = 15;

            const writeWorldObjectsOnly = (objects: unknown[], updatedAt: number = Date.now()) => {
              try {
                fs.mkdirSync(dataDir, { recursive: true });
                fs.mkdirSync(publicDataDir, { recursive: true });
                const content = JSON.stringify({ objects, updatedAt }, null, 2);
                fs.writeFileSync(dataFile, content, 'utf8');
                fs.writeFileSync(publicDataFile, content, 'utf8');
                return true;
              } catch (err) {
                console.error('[Server] Error escribiendo world_placed_objects.json:', err);
                return false;
              }
            };

            const writeWorldVersionsOnly = (versions: unknown[]) => {
              try {
                fs.mkdirSync(dataDir, { recursive: true });
                const capped = Array.isArray(versions) ? versions.slice(0, MAX_VERSIONS) : [];
                fs.writeFileSync(devVersionsFile, JSON.stringify(capped, null, 2), 'utf8');
                return true;
              } catch (err) {
                console.error('[Server] Error escribiendo dev_world_versions.json:', err);
                return false;
              }
            };

            const readWorldData = (): { objects: unknown[]; versions: unknown[]; updatedAt: number } => {
              let localObjects: unknown[] = [];
              let localUpdatedAt = 0;
              let publicObjects: unknown[] = [];
              let publicUpdatedAt = 0;
              let legacyVersions: unknown[] = [];
              let hadLegacyVersionsInPublicJson = false;

              try {
                if (fs.existsSync(dataFile)) {
                  const raw = fs.readFileSync(dataFile, 'utf8');
                  const parsed = JSON.parse(raw);
                  if (parsed && typeof parsed === 'object') {
                    localObjects = Array.isArray(parsed.objects) ? parsed.objects : (Array.isArray(parsed) ? parsed : []);
                    localUpdatedAt = Number(parsed.updatedAt || 0);
                    if (Array.isArray(parsed.versions)) {
                      legacyVersions = parsed.versions;
                      hadLegacyVersionsInPublicJson = true;
                    }
                  }
                }
              } catch (e) {
                console.warn('[Server] Error leyendo assets/data/world_placed_objects.json:', e);
              }

              try {
                if (fs.existsSync(publicDataFile)) {
                  const rawPub = fs.readFileSync(publicDataFile, 'utf8');
                  const parsedPub = JSON.parse(rawPub);
                  if (parsedPub && typeof parsedPub === 'object') {
                    publicObjects = Array.isArray(parsedPub.objects) ? parsedPub.objects : (Array.isArray(parsedPub) ? parsedPub : []);
                    publicUpdatedAt = Number(parsedPub.updatedAt || 0);
                    if (!legacyVersions.length && Array.isArray(parsedPub.versions)) {
                      legacyVersions = parsedPub.versions;
                      hadLegacyVersionsInPublicJson = true;
                    }
                  }
                }
              } catch (e) {
                console.warn('[Server] Error leyendo public/assets/data/world_placed_objects.json:', e);
              }

              let objects = localObjects;
              let updatedAt = localUpdatedAt;

              if (publicUpdatedAt > localUpdatedAt && (publicObjects.length > 0 || publicUpdatedAt > 0)) {
                objects = publicObjects;
                updatedAt = publicUpdatedAt;
                writeWorldObjectsOnly(objects, updatedAt);
              } else if (localUpdatedAt > publicUpdatedAt && (localObjects.length > 0 || localUpdatedAt > 0)) {
                writeWorldObjectsOnly(objects, updatedAt);
              } else if (localObjects.length === 0 && publicObjects.length > 0) {
                objects = publicObjects;
                updatedAt = publicUpdatedAt || Date.now();
                writeWorldObjectsOnly(objects, updatedAt);
              }

              let versions: unknown[] = [];
              try {
                if (fs.existsSync(devVersionsFile)) {
                  const rawV = fs.readFileSync(devVersionsFile, 'utf8');
                  const parsedV = JSON.parse(rawV);
                  if (Array.isArray(parsedV)) {
                    versions = parsedV.slice(0, MAX_VERSIONS);
                  }
                } else if (legacyVersions.length > 0) {
                  versions = legacyVersions.slice(0, MAX_VERSIONS);
                  writeWorldVersionsOnly(versions);
                }
              } catch (e) {
                console.warn('[Server] Error leyendo dev_world_versions.json:', e);
              }

              // Auto-limpiar versiones antiguas del JSON público si existían
              if (hadLegacyVersionsInPublicJson) {
                writeWorldObjectsOnly(objects, updatedAt || Date.now());
              }

              return { objects, versions, updatedAt: updatedAt || 0 };
            };

            if (req.method === 'GET') {
              const current = readWorldData();
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({
                success: true,
                objects: current.objects,
                versions: current.versions,
                updatedAt: current.updatedAt || 0
              }));
            }

            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const payload = JSON.parse(body || '{}');
                const current = readWorldData();
                const { action } = payload;

                if (action === 'sync-all') {
                  const objects = Array.isArray(payload.objects) ? payload.objects : current.objects;
                  const versions = (Array.isArray(payload.versions) ? payload.versions : current.versions).slice(0, MAX_VERSIONS);
                  writeWorldObjectsOnly(objects, Date.now());
                  writeWorldVersionsOnly(versions);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, objectCount: objects.length, versionCount: versions.length }));
                }

                if (action === 'save-objects') {
                  const objects = Array.isArray(payload.objects) ? payload.objects : [];
                  writeWorldObjectsOnly(objects, Date.now());
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, objectCount: objects.length }));
                }

                if (action === 'save-versions') {
                  const versions = (Array.isArray(payload.versions) ? payload.versions : current.versions).slice(0, MAX_VERSIONS);
                  writeWorldVersionsOnly(versions);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, versionCount: versions.length }));
                }

                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Acción no reconocida' }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            res.statusCode = 405;
            res.end('Method Not Allowed');
          });

          server.middlewares.use('/api/world-layout', async (req, res) => {
            const dataDir = path.resolve(__dirname, 'assets/data');
            const publicDataDir = path.resolve(__dirname, 'public/assets/data');
            const layoutFile = path.resolve(dataDir, 'world_layout.json');
            const publicLayoutFile = path.resolve(publicDataDir, 'world_layout.json');
            const versionsFile = path.resolve(dataDir, 'world_layout_versions.json');
            const publicVersionsFile = path.resolve(publicDataDir, 'world_layout_versions.json');
            const MAX_LAYOUT_VERSIONS = 15;

            const readLayoutData = (): { layout: Record<string, unknown>; versions: unknown[] } => {
              let layout: Record<string, unknown> = {};
              let publicLayout: Record<string, unknown> = {};
              let versions: unknown[] = [];
              try {
                if (fs.existsSync(layoutFile)) {
                  layout = JSON.parse(fs.readFileSync(layoutFile, 'utf8'));
                }
              } catch (e) {
                console.warn('[Server] Error leyendo world_layout.json:', e);
              }
              try {
                if (fs.existsSync(publicLayoutFile)) {
                  publicLayout = JSON.parse(fs.readFileSync(publicLayoutFile, 'utf8'));
                }
              } catch (e) {
                console.warn('[Server] Error leyendo public/assets/data/world_layout.json:', e);
              }

              const localUpdated = Number(layout?.updatedAt || 0);
              const publicUpdated = Number(publicLayout?.updatedAt || 0);
              if (publicUpdated > localUpdated && Object.keys(publicLayout).length > 0) {
                layout = publicLayout;
                try {
                  fs.mkdirSync(dataDir, { recursive: true });
                  fs.writeFileSync(layoutFile, JSON.stringify(layout, null, 2), 'utf8');
                } catch (_) {}
              } else if (localUpdated > publicUpdated && Object.keys(layout).length > 0) {
                try {
                  fs.mkdirSync(publicDataDir, { recursive: true });
                  fs.writeFileSync(publicLayoutFile, JSON.stringify(layout, null, 2), 'utf8');
                } catch (_) {}
              }

              try {
                if (fs.existsSync(versionsFile)) {
                  const raw = fs.readFileSync(versionsFile, 'utf8');
                  versions = JSON.parse(raw);
                }
              } catch (_) {}
              return { layout, versions: Array.isArray(versions) ? versions.slice(0, MAX_LAYOUT_VERSIONS) : [] };
            };

            const writeLayoutData = (layout: Record<string, unknown>) => {
              try {
                fs.mkdirSync(dataDir, { recursive: true });
                fs.mkdirSync(publicDataDir, { recursive: true });
                const content = JSON.stringify(layout, null, 2);
                fs.writeFileSync(layoutFile, content, 'utf8');
                fs.writeFileSync(publicLayoutFile, content, 'utf8');
                return true;
              } catch (err) {
                console.error('[Server] Error escribiendo world_layout.json:', err);
                return false;
              }
            };

            const writeVersionsData = (versions: unknown[]) => {
              try {
                fs.mkdirSync(dataDir, { recursive: true });
                const capped = Array.isArray(versions) ? versions.slice(0, MAX_LAYOUT_VERSIONS) : [];
                const content = JSON.stringify(capped, null, 2);
                fs.writeFileSync(versionsFile, content, 'utf8');
                if (fs.existsSync(publicVersionsFile)) {
                  try { fs.unlinkSync(publicVersionsFile); } catch (_) {}
                }
                return true;
              } catch (err) {
                console.error('[Server] Error escribiendo world_layout_versions.json:', err);
                return false;
              }
            };

            if (req.method === 'GET') {
              const current = readLayoutData();
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, layout: current.layout, versions: current.versions }));
            }

            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const payload = JSON.parse(body || '{}');
                const current = readLayoutData();
                const { action } = payload;

                if (action === 'save-layout' && payload.layout) {
                  const merged = { ...current.layout, ...payload.layout, updatedAt: Date.now() };
                  writeLayoutData(merged);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, layout: merged }));
                }

                if (action === 'update-entity' && payload.category && payload.transform) {
                  const { category, entityId, transform } = payload;
                  const layout = { ...current.layout };
                  if (category === 'playerSpawn') {
                    layout.playerSpawn = transform;
                  } else {
                    if (!layout[category] || typeof layout[category] !== 'object') {
                      layout[category] = {};
                    }
                    const catObj = layout[category] as Record<string, unknown>;
                    catObj[entityId] = { ...(catObj[entityId] as Record<string, unknown> || {}), ...transform };
                  }
                  layout.updatedAt = Date.now();
                  writeLayoutData(layout);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, layout }));
                }

                if (action === 'save-versions' && Array.isArray(payload.versions)) {
                  const capped = payload.versions.slice(0, MAX_LAYOUT_VERSIONS);
                  writeVersionsData(capped);
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({ success: true, versionCount: capped.length }));
                }

                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: 'Acción no reconocida en /api/world-layout' }));
              } catch (err) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ error: String(err) }));
              }
            }

            res.statusCode = 405;
            res.end('Method Not Allowed');
          });

          server.middlewares.use('/api/bake-world-to-code', async (req, res) => {
            if (req.method === 'POST') {
              try {
                const body = await readRequestBody(req);
                const { layout, placedObjects, customItems } = JSON.parse(body || '{}');
                const bakedAt = Date.now();

                const normalizeBakedUrl = (rawUrl: unknown) => {
                  if (typeof rawUrl !== 'string') return rawUrl;
                  const t = rawUrl.trim();
                  if (t.startsWith('/assets/')) return '.' + t;
                  if (t.startsWith('assets/')) return './' + t;
                  return t;
                };
                const defaultsPath = path.resolve(__dirname, 'src/systems/worldObjectsDefaults.js');
                const objectsList = (Array.isArray(placedObjects) ? placedObjects : []).map((obj: Record<string, unknown>) =>
                  obj && typeof obj === 'object' && typeof obj.url === 'string'
                    ? { ...obj, url: normalizeBakedUrl(obj.url) }
                    : obj
                );
                const normalizedCustomItems = Array.isArray(customItems)
                  ? customItems.map((item: Record<string, unknown>) =>
                      item && typeof item === 'object' && typeof item.url === 'string'
                        ? { ...item, url: normalizeBakedUrl(item.url) }
                        : item
                    )
                  : null;

                // Validar estrictamente antes de hornear que ningún modelo sea temporal (blob:/data:) ni falte en public/
                const snapshot = scanPublicAssetsState();
                const invalidBakeIssues: string[] = [];
                for (const obj of objectsList) {
                  if (!obj || typeof obj !== 'object') continue;
                  const rec = obj as Record<string, unknown>;
                  if (!isModelAssetCandidate(rec)) continue;
                  const check = validatePhysicalModelOnDisk(rec.url, snapshot);
                  if (!check.ok) {
                    invalidBakeIssues.push(`Escenario "${String(rec.name || rec.id || 'objeto')}": ${check.reason}`);
                  }
                }
                if (normalizedCustomItems) {
                  for (const item of normalizedCustomItems) {
                    if (!item || typeof item !== 'object') continue;
                    const rec = item as Record<string, unknown>;
                    if (!isModelAssetCandidate(rec)) continue;
                    const check = validatePhysicalModelOnDisk(rec.url, snapshot);
                    if (!check.ok) {
                      invalidBakeIssues.push(`Catálogo "${String(rec.name || rec.id || 'item')}": ${check.reason}`);
                    }
                  }
                }
                if (invalidBakeIssues.length > 0) {
                  res.statusCode = 400;
                  res.setHeader('Content-Type', 'application/json');
                  return res.end(JSON.stringify({
                    success: false,
                    error: `No se puede hornear el mundo porque faltan modelos físicos en public/ o hay URLs temporales:\n- ${invalidBakeIssues.join('\n- ')}`
                  }));
                }

                // 1. Hornear DEFAULT_WORLD_LAYOUT directamente en src/systems/worldLayoutSystem.js
                const layoutPath = path.resolve(__dirname, 'src/systems/worldLayoutSystem.js');
                const bakedLayout = layout && typeof layout === 'object'
                  ? { ...layout, updatedAt: bakedAt }
                  : null;
                if (bakedLayout && fs.existsSync(layoutPath)) {
                  let content = fs.readFileSync(layoutPath, 'utf8');
                  const formattedLayout = JSON.stringify(bakedLayout, null, 4);
                  const regex = /export const DEFAULT_WORLD_LAYOUT = \{[\s\S]*?\n\};/;
                  if (!regex.test(content)) {
                    throw new Error('No se encontró el bloque DEFAULT_WORLD_LAYOUT en worldLayoutSystem.js');
                  }
                  content = content.replace(regex, `export const DEFAULT_WORLD_LAYOUT = ${formattedLayout};`);
                  fs.writeFileSync(layoutPath, content, 'utf8');
                }

                // 2. Hornear DEFAULT_PLACED_WORLD_OBJECTS + timestamp en src/systems/worldObjectsDefaults.js
                const formattedObjects = JSON.stringify(objectsList, null, 4);
                const defaultsCode = `/* ======================================================
   MONTESERIN ACADEMY - DEFAULT WORLD OBJECTS MANIFEST
   Objetos y modelos 3D colocados por defecto en el escenario
   (incluye modelos .GLB, geometrías Three.js y elementos procedurales).
   Este archivo es fijado desde Modo Dios para viajar en el código a GitHub.
   ====================================================== */

export const DEFAULT_PLACED_WORLD_OBJECTS_UPDATED_AT = ${bakedAt};

export const DEFAULT_PLACED_WORLD_OBJECTS = ${formattedObjects};
`;
                fs.writeFileSync(defaultsPath, defaultsCode, 'utf8');

                // 3. Hornear DEFAULT_3D_PRESETS + timestamp en src/systems/customItemStorage.js
                const customStoragePath = path.resolve(__dirname, 'src/systems/customItemStorage.js');
                const hasCustomItems = Array.isArray(normalizedCustomItems);
                if (hasCustomItems && fs.existsSync(customStoragePath)) {
                  let storageContent = fs.readFileSync(customStoragePath, 'utf8');
                  const presetsRegex = /\/\/ BAKE_DEFAULT_3D_PRESETS_START[\s\S]*?\/\/ BAKE_DEFAULT_3D_PRESETS_END/;
                  if (!presetsRegex.test(storageContent)) {
                    throw new Error('No se encontraron los marcadores BAKE_DEFAULT_3D_PRESETS en customItemStorage.js');
                  }
                  const bakedPresetsBlock = `// BAKE_DEFAULT_3D_PRESETS_START
export const DEFAULT_3D_PRESETS_UPDATED_AT = ${bakedAt};

export const DEFAULT_3D_PRESETS = ${JSON.stringify(normalizedCustomItems, null, 4)};
// BAKE_DEFAULT_3D_PRESETS_END`;
                  storageContent = storageContent.replace(presetsRegex, bakedPresetsBlock);
                  fs.writeFileSync(customStoragePath, storageContent, 'utf8');
                }

                // 4. Escribir copias espejo limpias (SIN versions) en assets/data y public/assets/data
                const dataDir = path.resolve(__dirname, 'assets/data');
                const publicDataDir = path.resolve(__dirname, 'public/assets/data');
                fs.mkdirSync(dataDir, { recursive: true });
                fs.mkdirSync(publicDataDir, { recursive: true });

                if (bakedLayout) {
                  const lStr = JSON.stringify(bakedLayout, null, 2);
                  fs.writeFileSync(path.resolve(dataDir, 'world_layout.json'), lStr, 'utf8');
                  fs.writeFileSync(path.resolve(publicDataDir, 'world_layout.json'), lStr, 'utf8');
                }

                const oStr = JSON.stringify({ objects: objectsList, updatedAt: bakedAt }, null, 2);
                fs.writeFileSync(path.resolve(dataDir, 'world_placed_objects.json'), oStr, 'utf8');
                fs.writeFileSync(path.resolve(publicDataDir, 'world_placed_objects.json'), oStr, 'utf8');

                if (hasCustomItems) {
                  const cStr = JSON.stringify({ items: normalizedCustomItems, updatedAt: bakedAt }, null, 2);
                  fs.writeFileSync(path.resolve(dataDir, 'custom_3d_items.json'), cStr, 'utf8');
                  fs.writeFileSync(path.resolve(publicDataDir, 'custom_3d_items.json'), cStr, 'utf8');
                }

                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({
                  success: true,
                  bakedAt,
                  message: 'Escenario, objetos y catálogo 3D horneados con éxito en el código fuente para Git',
                  npcsCount: Object.keys(bakedLayout?.npcs || {}).length,
                  objectsCount: objectsList.length,
                  customItemsCount: hasCustomItems ? customItems.length : 0
                }));
              } catch (err) {
                console.error('[Server] Error en /api/bake-world-to-code:', err);
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                return res.end(JSON.stringify({ success: false, error: String(err) }));
              }
            }

            res.statusCode = 405;
            res.end('Method Not Allowed');
          });

          server.middlewares.use('/api/bake-status', (_req, res) => {
            try {
              const extractNumber = (filePath: string, regex: RegExp): number => {
                try {
                  if (!fs.existsSync(filePath)) return 0;
                  const txt = fs.readFileSync(filePath, 'utf8');
                  const m = txt.match(regex);
                  return m ? Number(m[1] || 0) : 0;
                } catch {
                  return 0;
                }
              };

              const readJsonMeta = (filePath: string): { updatedAt: number; count: number } => {
                try {
                  if (!fs.existsSync(filePath)) return { updatedAt: 0, count: 0 };
                  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                  if (Array.isArray(parsed)) return { updatedAt: 0, count: parsed.length };
                  const arr = Array.isArray(parsed?.objects)
                    ? parsed.objects
                    : (Array.isArray(parsed?.items) ? parsed.items : []);
                  return { updatedAt: Number(parsed?.updatedAt || 0), count: arr.length };
                } catch {
                  return { updatedAt: 0, count: 0 };
                }
              };

              const bakedObjectsAt = extractNumber(
                path.resolve(__dirname, 'src/systems/worldObjectsDefaults.js'),
                /export const DEFAULT_PLACED_WORLD_OBJECTS_UPDATED_AT\s*=\s*(\d+)/
              );
              const bakedLayoutAt = extractNumber(
                path.resolve(__dirname, 'src/systems/worldLayoutSystem.js'),
                /export const DEFAULT_WORLD_LAYOUT\s*=\s*\{[\s\S]*?"updatedAt":\s*(\d+)/
              );
              const bakedPresetsAt = extractNumber(
                path.resolve(__dirname, 'src/systems/customItemStorage.js'),
                /export const DEFAULT_3D_PRESETS_UPDATED_AT\s*=\s*(\d+)/
              );

              const pubObjMeta = readJsonMeta(path.resolve(__dirname, 'public/assets/data/world_placed_objects.json'));
              const locObjMeta = readJsonMeta(path.resolve(__dirname, 'assets/data/world_placed_objects.json'));
              const pubLayMeta = readJsonMeta(path.resolve(__dirname, 'public/assets/data/world_layout.json'));
              const locLayMeta = readJsonMeta(path.resolve(__dirname, 'assets/data/world_layout.json'));
              const pubPreMeta = readJsonMeta(path.resolve(__dirname, 'public/assets/data/custom_3d_items.json'));
              const locPreMeta = readJsonMeta(path.resolve(__dirname, 'assets/data/custom_3d_items.json'));

              const diskObjectsAt = Math.max(pubObjMeta.updatedAt, locObjMeta.updatedAt);
              const diskLayoutAt = Math.max(pubLayMeta.updatedAt, locLayMeta.updatedAt);
              const diskPresetsAt = Math.max(pubPreMeta.updatedAt, locPreMeta.updatedAt);

              const needsRebake =
                diskObjectsAt > bakedObjectsAt ||
                diskLayoutAt > bakedLayoutAt ||
                diskPresetsAt > bakedPresetsAt;

              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({
                success: true,
                bakedObjectsAt,
                bakedLayoutAt,
                bakedPresetsAt,
                diskObjectsAt,
                diskObjectsCount: Math.max(pubObjMeta.count, locObjMeta.count),
                diskLayoutAt,
                diskPresetsAt,
                diskPresetsCount: Math.max(pubPreMeta.count, locPreMeta.count),
                needsRebake
              }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: false, error: String(err) }));
            }
          });

          server.middlewares.use('/api/baked-world-bundle', (_req, res) => {
            try {
              const targetRepoPaths = [
                'src/systems/worldObjectsDefaults.js',
                'src/systems/worldLayoutSystem.js',
                'src/systems/customItemStorage.js',
                'public/assets/data/world_placed_objects.json',
                'public/assets/data/world_layout.json',
                'public/assets/data/custom_3d_items.json',
                'assets/data/world_placed_objects.json',
                'assets/data/world_layout.json',
                'assets/data/custom_3d_items.json'
              ];
              const files: Array<{ repoPath: string; content: string }> = [];
              for (const relPath of targetRepoPaths) {
                const abs = path.resolve(__dirname, relPath);
                if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
                  files.push({
                    repoPath: relPath,
                    content: fs.readFileSync(abs, 'utf8')
                  });
                }
              }
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: true, files }));
            } catch (err) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ success: false, error: String(err) }));
            }
          });
        },
        closeBundle() {
          // Blindaje de compilación para GitHub Pages: eliminar backups y archivos de verificación
          // y enriquecer dist/assets/docs/docs_manifest.json con sha256 + size reales
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) return;

          const pruneDir = (dir: string) => {
            for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
              const fullPath = path.join(dir, ent.name);
              if (ent.isDirectory()) {
                pruneDir(fullPath);
              } else if (
                /\.backup/i.test(ent.name) ||
                /^verificacion_.*\.html$/i.test(ent.name) ||
                ent.name === 'dev_world_versions.json' ||
                ent.name === 'world_layout_versions.json'
              ) {
                try {
                  fs.unlinkSync(fullPath);
                } catch (_) {}
              }
            }
          };

          pruneDir(distDir);

          try {
            const snapshot = scanPublicAssetsState();
            const distManifestPath = path.resolve(distDir, 'assets/docs/docs_manifest.json');
            if (fs.existsSync(path.dirname(distManifestPath))) {
              fs.writeFileSync(distManifestPath, JSON.stringify(snapshot.docsManifest, null, 2) + '\n', 'utf8');
            }
          } catch (_) {}
        }
      }
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      allowedHosts: ['.run.app'],
    },
  };
});

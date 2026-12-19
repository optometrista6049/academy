// ======================================================
// DOG WORLD ROAM GRAPH · NAVEGACIÓN LIBRE POR TODO EL MAPA
// Grafo ligero de waypoints en los 3 sectores (central, nw, east)
// más los 2 accesos alineados de cada uno de los 5 puentes.
// Permite al perro recorrer toda la academia cruzando puentes
// sin atravesar agua, lago ni recintos cerrados.
// ======================================================

import { WORLD_LIMIT } from '../../core/config.js';
import { isPointInRiverWater } from '../../terrain/riverPath.js';
import { LAKE_CENTER_X, LAKE_CENTER_Z, getLakeBasinRadius, getShoreRatio } from '../../terrain/terrainHeight.js';
import { getBridgeCrossings, isPointNearBridge } from '../../environment/bridgeSystem.js';
import { isWaterCollision } from '../collisions.js';

const ROAM_MARGIN = 10.0;
const BRIDGE_APPROACH_OFFSET = 3.0; // metros fuera de cada cabecera del puente (rampas miden 1.6 m)
const SEGMENT_SAMPLE_STEP = 2.2;
const INITIAL_SPAWN_NODE_ID = 'c_spawn';

// Zonas excluidas (cabaña/tablón de Telerín, jardín vallado de Alto, caballete de Telerón)
const EXCLUSION_BOXES = [
    { name: 'alto_yard', minX: 193, maxX: 224, minZ: -205, maxZ: -172 },
    { name: 'telerin_area', minX: -149, maxX: -126, minZ: -228, maxZ: -196 },
    { name: 'teleron_area', minX: -216, maxX: -202, minZ: -77, maxZ: -62 }
];

// Sectores de cada extremo de los 5 puentes
const BRIDGE_SECTOR_MAP = {
    bridge_river3_1: { start: 'nw', end: 'central' },
    bridge_river3_2: { start: 'central', end: 'nw' },
    bridge_river2_1: { start: 'central', end: 'east' },
    bridge_river2_2: { start: 'central', end: 'east' },
    bridge_river1_1: { start: 'east', end: 'nw' }
};

// Waypoints base distribuidos por las 3 zonas terrestres del mapa ([-223, 223])
const BASE_WAYPOINTS = [
    // --- SECTOR CENTRAL ---
    { id: 'c_spawn', x: -24, z: 18, sector: 'central' },
    { id: 'c_plaza_s', x: 0, z: -24, sector: 'central' },
    { id: 'c_plaza_e', x: 44, z: 6, sector: 'central' },
    { id: 'c_lake_sw', x: 8, z: 62, sector: 'central' },
    { id: 'c_lake_s', x: 68, z: 28, sector: 'central' },
    { id: 'c_lake_se', x: 118, z: 24, sector: 'central' },
    { id: 'c_r2_n', x: 130, z: -18, sector: 'central' },
    { id: 'c_r2_mid', x: 124, z: -68, sector: 'central' },
    { id: 'c_r2_b2', x: 114, z: -112, sector: 'central' },
    { id: 'c_r2_s', x: 110, z: -162, sector: 'central' },
    { id: 'c_south_e', x: 52, z: -172, sector: 'central' },
    { id: 'c_south_c', x: -18, z: -168, sector: 'central' },
    { id: 'c_south_mid', x: 14, z: -104, sector: 'central' },
    { id: 'c_telerin_n', x: -116, z: -156, sector: 'central' },
    { id: 'c_telerin_e', x: -86, z: -198, sector: 'central' },
    { id: 'c_mid_w', x: -56, z: -98, sector: 'central' },
    { id: 'c_mid_nw', x: -54, z: -28, sector: 'central' },
    { id: 'c_mid_b1', x: -94, z: 16, sector: 'central' },
    { id: 'c_nw_r3', x: -70, z: 56, sector: 'central' },
    { id: 'c_b5_s', x: -32, z: 58, sector: 'central' },
    { id: 'c_east_mid', x: 68, z: -62, sector: 'central' },

    // --- SECTOR NOROESTE (nw) ---
    { id: 'n_b1_w', x: -149, z: -22, sector: 'nw' },
    { id: 'n_sheep_n', x: -178, z: 22, sector: 'nw' },
    { id: 'n_sheep_s', x: -168, z: -82, sector: 'nw' },
    { id: 'n_sw_tip', x: -198, z: -138, sector: 'nw' },
    { id: 'n_west_n', x: -174, z: 82, sector: 'nw' },
    { id: 'n_r3_nw', x: -126, z: 98, sector: 'nw' },
    { id: 'n_b5_n', x: -52, z: 134, sector: 'nw' },
    { id: 'n_nw_far', x: -136, z: 168, sector: 'nw' },
    { id: 'n_north_w', x: -38, z: 186, sector: 'nw' },
    { id: 'n_north_c', x: 36, z: 184, sector: 'nw' },
    { id: 'n_north_e', x: 108, z: 194, sector: 'nw' },
    { id: 'n_r1_w', x: 152, z: 186, sector: 'nw' },
    { id: 'n_b3_nw', x: 174, z: 198, sector: 'nw' },
    { id: 'n_west_mid', x: -202, z: 132, sector: 'nw' },

    // --- SECTOR ESTE (east) ---
    { id: 'e_b4_e', x: 184, z: 68, sector: 'east' },
    { id: 'e_lake_e', x: 176, z: 116, sector: 'east' },
    { id: 'e_m5_s', x: 204, z: 146, sector: 'east' },
    { id: 'e_m5_mid', x: 216, z: 174, sector: 'east' },
    { id: 'e_far_e_n', x: 212, z: 92, sector: 'east' },
    { id: 'e_far_e_m', x: 210, z: 22, sector: 'east' },
    { id: 'e_far_e_s', x: 208, z: -42, sector: 'east' },
    { id: 'e_r2_e_mid', x: 188, z: -88, sector: 'east' },
    { id: 'e_b2_e', x: 184, z: -124, sector: 'east' },
    { id: 'e_alto_n', x: 204, z: -154, sector: 'east' },
    { id: 'e_alto_w', x: 176, z: -168, sector: 'east' },
    { id: 'e_se_far', x: 168, z: -208, sector: 'east' }
];

let nodes = [];
let nodeById = new Map();
let adjacency = new Map(); // nodeId -> Array<{ to, cost, bridgeId, crossing, direction }>
let edges = [];
let graphReady = false;

export function isInDogExclusionZone(x, z, pad = 0) {
    const limit = WORLD_LIMIT - ROAM_MARGIN;
    if (x < -limit || x > limit || z < -limit || z > limit) return true;
    for (let i = 0; i < EXCLUSION_BOXES.length; i++) {
        const b = EXCLUSION_BOXES[i];
        if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) {
            return true;
        }
    }
    return false;
}

function isInLakeWaterStrict(x, z, margin = 1.8) {
    const dx = x - LAKE_CENTER_X;
    const dz = z - LAKE_CENTER_Z;
    const dist = Math.hypot(dx, dz);
    if (dist >= 84) return false;
    const theta = Math.atan2(dz, dx);
    const shoreR = getLakeBasinRadius(theta) * getShoreRatio(theta);
    return dist < shoreR + margin;
}

function isPointWetStrict(x, z) {
    return isWaterCollision(x, z, null) || isPointInRiverWater(x, z) || isInLakeWaterStrict(x, z, 1.6);
}

export function isDogLandSegmentClear(ax, az, bx, bz, { bridgeSafeDist = 1.8 } = {}) {
    const dx = bx - ax;
    const dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return true;
    const steps = Math.max(2, Math.ceil(dist / SEGMENT_SAMPLE_STEP));
    for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const px = ax + dx * t;
        const pz = az + dz * t;
        if (isPointWetStrict(px, pz)) return false;
        if (isPointNearBridge(px, pz, bridgeSafeDist)) return false;
        if (isInDogExclusionZone(px, pz, 0.4)) return false;
    }
    return true;
}

function hasEdge(aId, bId) {
    const list = adjacency.get(aId);
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
        if (list[i].to === bId) return true;
    }
    return false;
}

function addUndirectedEdge(aNode, bNode, bridgeMeta = null) {
    if (!aNode || !bNode || aNode.id === bNode.id) return false;
    if (hasEdge(aNode.id, bNode.id)) return false;
    const cost = Math.hypot(bNode.x - aNode.x, bNode.z - aNode.z);

    const edgeAB = bridgeMeta
        ? { to: bNode.id, cost, bridgeId: bridgeMeta.id, crossing: bridgeMeta.crossing, direction: 1 }
        : { to: bNode.id, cost, bridgeId: null, crossing: null, direction: 0 };
    const edgeBA = bridgeMeta
        ? { to: aNode.id, cost, bridgeId: bridgeMeta.id, crossing: bridgeMeta.crossing, direction: -1 }
        : { to: aNode.id, cost, bridgeId: null, crossing: null, direction: 0 };

    adjacency.get(aNode.id).push(edgeAB);
    adjacency.get(bNode.id).push(edgeBA);
    edges.push({ from: aNode.id, to: bNode.id, cost, bridgeId: bridgeMeta ? bridgeMeta.id : null });
    return true;
}

function nudgeNodeIfBlocked(x, z, isBlockedFn) {
    const valid = (cx, cz) => {
        if (isInDogExclusionZone(cx, cz, 0.8)) return false;
        if (isPointWetStrict(cx, cz)) return false;
        if (isPointNearBridge(cx, cz, 2.2)) return false;
        if (typeof isBlockedFn === 'function' && isBlockedFn(cx, cz)) return false;
        return true;
    };

    if (valid(x, z)) return { x, z };

    const radii = [2.4, 4.4, 6.8, 9.5];
    for (let rIdx = 0; rIdx < radii.length; rIdx++) {
        const r = radii[rIdx];
        const count = 12;
        for (let a = 0; a < count; a++) {
            const ang = (a / count) * Math.PI * 2;
            const cx = x + Math.cos(ang) * r;
            const cz = z + Math.sin(ang) * r;
            if (valid(cx, cz)) return { x: cx, z: cz };
        }
    }
    return null;
}

function computeConnectedComponents() {
    const visited = new Set();
    const comps = [];
    for (let i = 0; i < nodes.length; i++) {
        const start = nodes[i].id;
        if (visited.has(start)) continue;
        const comp = [];
        const queue = [start];
        visited.add(start);
        while (queue.length > 0) {
            const cur = queue.shift();
            comp.push(cur);
            const list = adjacency.get(cur) || [];
            for (let j = 0; j < list.length; j++) {
                if (!visited.has(list[j].to)) {
                    visited.add(list[j].to);
                    queue.push(list[j].to);
                }
            }
        }
        comps.push(comp);
    }
    return comps;
}

export function buildDogWorldRoamGraph({ isBlockedFn = null } = {}) {
    nodes = [];
    nodeById = new Map();
    adjacency = new Map();
    edges = [];

    const registerNode = (node) => {
        nodes.push(node);
        nodeById.set(node.id, node);
        adjacency.set(node.id, []);
    };

    // 1. Nodos de pradera/camino validados contra agua, exclusiones y obstáculos
    for (let i = 0; i < BASE_WAYPOINTS.length; i++) {
        const wp = BASE_WAYPOINTS[i];
        const resolved = nudgeNodeIfBlocked(wp.x, wp.z, isBlockedFn);
        if (!resolved) continue;
        registerNode({
            id: wp.id,
            x: resolved.x,
            z: resolved.z,
            sector: wp.sector,
            isBridgeNode: false,
            bridgeId: null
        });
    }

    // 2. Nodos de acceso alineados a cada cabecera de los 5 puentes + arista de cruce
    const crossings = getBridgeCrossings();
    const bridgeNodes = [];
    for (let i = 0; i < crossings.length; i++) {
        const c = crossings[i];
        const sectors = BRIDGE_SECTOR_MAP[c.id] || { start: 'central', end: 'east' };
        const startNode = {
            id: `b_${c.id}_start`,
            x: c.startX - c.dirX * BRIDGE_APPROACH_OFFSET,
            z: c.startZ - c.dirZ * BRIDGE_APPROACH_OFFSET,
            sector: sectors.start,
            isBridgeNode: true,
            bridgeId: c.id
        };
        const endNode = {
            id: `b_${c.id}_end`,
            x: c.endX + c.dirX * BRIDGE_APPROACH_OFFSET,
            z: c.endZ + c.dirZ * BRIDGE_APPROACH_OFFSET,
            sector: sectors.end,
            isBridgeNode: true,
            bridgeId: c.id
        };
        registerNode(startNode);
        registerNode(endNode);
        addUndirectedEdge(startNode, endNode, { id: c.id, crossing: c });
        bridgeNodes.push(startNode, endNode);
    }

    // 3. Conectar cada nodo de pradera con sus vecinos más cercanos del mismo sector (libres de agua)
    const landNodes = nodes.filter((n) => !n.isBridgeNode);
    const MAX_NEIGHBORS = 3;
    const MAX_EDGE_DIST = 98.0;

    for (let i = 0; i < landNodes.length; i++) {
        const a = landNodes[i];
        const candidates = [];
        for (let j = 0; j < landNodes.length; j++) {
            if (i === j) continue;
            const b = landNodes[j];
            if (a.sector !== b.sector) continue;
            const d = Math.hypot(b.x - a.x, b.z - a.z);
            if (d <= MAX_EDGE_DIST) {
                candidates.push({ node: b, d });
            }
        }
        candidates.sort((u, v) => u.d - v.d);
        let linked = 0;
        for (let k = 0; k < candidates.length && linked < MAX_NEIGHBORS; k++) {
            const b = candidates[k].node;
            if (hasEdge(a.id, b.id)) {
                linked += 1;
                continue;
            }
            if (isDogLandSegmentClear(a.x, a.z, b.x, b.z)) {
                addUndirectedEdge(a, b, null);
                linked += 1;
            }
        }
    }

    // 4. Conectar cada acceso de puente con sus 2-3 nodos de pradera más cercanos en su sector
    for (let i = 0; i < bridgeNodes.length; i++) {
        const bn = bridgeNodes[i];
        const candidates = [];
        for (let j = 0; j < landNodes.length; j++) {
            const ln = landNodes[j];
            if (ln.sector !== bn.sector) continue;
            const d = Math.hypot(ln.x - bn.x, ln.z - bn.z);
            if (d <= 125.0) {
                candidates.push({ node: ln, d });
            }
        }
        candidates.sort((u, v) => u.d - v.d);
        let linked = 0;
        for (let k = 0; k < candidates.length && linked < 2; k++) {
            const ln = candidates[k].node;
            if (isDogLandSegmentClear(bn.x, bn.z, ln.x, ln.z, { bridgeSafeDist: 1.7 })) {
                addUndirectedEdge(bn, ln, null);
                linked += 1;
            }
        }
        // Fallback si el acceso quedó ligeramente más cerca del puente: aceptar puente a 1.35 m
        if (linked === 0) {
            for (let k = 0; k < candidates.length && linked < 1; k++) {
                const ln = candidates[k].node;
                if (isDogLandSegmentClear(bn.x, bn.z, ln.x, ln.z, { bridgeSafeDist: 1.35 })) {
                    addUndirectedEdge(bn, ln, null);
                    linked += 1;
                }
            }
        }
    }

    // 5. Asegurar una única componente conexa si algún nodo quedó desplazado/aislado
    for (let pass = 0; pass < 8; pass++) {
        const comps = computeConnectedComponents();
        if (comps.length <= 1) break;
        comps.sort((a, b) => b.length - a.length);
        const mainSet = new Set(comps[0]);
        let mergedAny = false;

        for (let cIdx = 1; cIdx < comps.length; cIdx++) {
            let bestA = null;
            let bestB = null;
            let bestDist = Infinity;
            const comp = comps[cIdx];
            for (let i = 0; i < comp.length; i++) {
                const a = nodeById.get(comp[i]);
                if (!a) continue;
                for (let j = 0; j < comps[0].length; j++) {
                    const b = nodeById.get(comps[0][j]);
                    if (!b || a.sector !== b.sector) continue;
                    const d = Math.hypot(b.x - a.x, b.z - a.z);
                    if (d < bestDist && isDogLandSegmentClear(a.x, a.z, b.x, b.z, { bridgeSafeDist: 1.5 })) {
                        bestDist = d;
                        bestA = a;
                        bestB = b;
                    }
                }
            }
            if (bestA && bestB) {
                addUndirectedEdge(bestA, bestB, null);
                comp.forEach((id) => mainSet.add(id));
                mergedAny = true;
            }
        }
        if (!mergedAny) break;
    }

    graphReady = nodes.length > 0;
    return { nodes, edges };
}

export function isDogWorldRoamGraphReady() {
    return graphReady;
}

export function getDogWorldRoamNodes() {
    return nodes;
}

export function getDogWorldRoamEdges() {
    return edges;
}

export function getDogRoamNodeById(id) {
    return nodeById.get(id) || null;
}

export function getInitialDogSpawnNode() {
    return nodeById.get(INITIAL_SPAWN_NODE_ID) || findNearestDogRoamNode(-24, 18, { sector: 'central' });
}

export function findNearestDogRoamNode(x, z, { sector = null, excludeBridgeNodes = false, requireClearSegment = false } = {}) {
    let bestClear = null;
    let bestClearDistSq = Infinity;
    let bestAny = null;
    let bestAnyDistSq = Infinity;

    for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (sector && n.sector !== sector) continue;
        if (excludeBridgeNodes && n.isBridgeNode) continue;
        const dx = n.x - x;
        const dz = n.z - z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestAnyDistSq) {
            bestAnyDistSq = dSq;
            bestAny = n;
        }
        if (requireClearSegment && dSq < bestClearDistSq) {
            if (isDogLandSegmentClear(x, z, n.x, n.z, { bridgeSafeDist: 1.5 })) {
                bestClearDistSq = dSq;
                bestClear = n;
            }
        }
    }

    return (requireClearSegment && bestClear) ? bestClear : bestAny;
}

export function pickRandomDogRoamTarget(
    excludeNodeId = null,
    { minDistFromX = null, minDistFromZ = null, minDist = 65, preferOtherSector = null } = {}
) {
    const landNodes = nodes.filter((n) => !n.isBridgeNode && n.id !== excludeNodeId);
    if (landNodes.length === 0) return nodes[0] || null;

    const filterByDist = (list, distMin) => {
        if (minDistFromX === null || minDistFromZ === null || distMin <= 0) return list;
        const dSqMin = distMin * distMin;
        return list.filter((n) => {
            const dx = n.x - minDistFromX;
            const dz = n.z - minDistFromZ;
            return dx * dx + dz * dz >= dSqMin;
        });
    };

    let pool = landNodes;
    if (preferOtherSector) {
        const other = landNodes.filter((n) => n.sector !== preferOtherSector);
        const otherFar = filterByDist(other, minDist);
        if (otherFar.length > 0) {
            pool = otherFar;
        } else if (other.length > 0) {
            pool = other;
        }
    }

    if (pool === landNodes) {
        const far = filterByDist(landNodes, minDist);
        if (far.length > 0) pool = far;
    }

    return pool[Math.floor(Math.random() * pool.length)] || landNodes[0];
}

export function findDogRoamPath(fromNodeId, toNodeId) {
    if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) return [];
    const startNode = nodeById.get(fromNodeId);
    const goalNode = nodeById.get(toNodeId);
    if (!startNode || !goalNode) return [];

    const open = new Set([fromNodeId]);
    const cameFrom = new Map(); // id -> { prevId, edge }
    const gScore = new Map([[fromNodeId, 0]]);
    const fScore = new Map([[fromNodeId, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z)]]);

    while (open.size > 0) {
        let current = null;
        let lowestF = Infinity;
        for (const id of open) {
            const f = fScore.get(id) ?? Infinity;
            if (f < lowestF) {
                lowestF = f;
                current = id;
            }
        }
        if (current === null) break;

        if (current === toNodeId) {
            const path = [];
            let cursor = toNodeId;
            while (cameFrom.has(cursor)) {
                const step = cameFrom.get(cursor);
                const node = nodeById.get(cursor);
                if (node) path.push({ node, edge: step.edge });
                cursor = step.prevId;
            }
            path.reverse();
            return path;
        }

        open.delete(current);
        const neighbors = adjacency.get(current) || [];
        const curG = gScore.get(current) ?? Infinity;

        for (let i = 0; i < neighbors.length; i++) {
            const edge = neighbors[i];
            const tentativeG = curG + edge.cost;
            if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
                const neighborNode = nodeById.get(edge.to);
                if (!neighborNode) continue;
                cameFrom.set(edge.to, { prevId: current, edge });
                gScore.set(edge.to, tentativeG);
                fScore.set(
                    edge.to,
                    tentativeG + Math.hypot(goalNode.x - neighborNode.x, goalNode.z - neighborNode.z)
                );
                open.add(edge.to);
            }
        }
    }

    return [];
}

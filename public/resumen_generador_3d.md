# Sistema de Generación de Modelos 3D (Three.js r128) — Resumen y Guía de Puesta en Marcha

---

## 1. Visión general de la arquitectura

El generador transforma descripciones en español (por ejemplo, *"caballero dorado con espada en la derecha y escudo en la izquierda"* o *"silla de madera con cojín rojo sin brazos"*) en un `THREE.Group` ejecutable y compatible estrictamente con **Three.js r128** (sin usar geometrías posteriores como `CapsuleGeometry` o `RoundedBoxGeometry`).

El flujo completo se reparte en cuatro bloques principales:

| Módulo | Responsabilidad |
| :--- | :--- |
| `src/systems/semanticLexiconResolver.js` | Normalización de español, detección de negaciones (`sin ...`), léxico de **127 arquetipos** (`CONCEPT_LEXICON`), desambiguación contextual, tolerancia a erratas y planificador compuesto multi-objeto (`parseSpanishPromptPlan`). |
| `src/systems/threeGeneratorEngine.js` | Orquestador de resolución en cascada (`generateThreeModelFromPrompt`), extracción aislada de colores por cláusula, colores por parte (`partColors`), modificadores globales de material (`applyClauseMaterialModifiers`) y composición espacial `Box3` (`composeMultiObjectThreeCode`). |
| `src/systems/threeProceduralLibrary.js` | Librería procedural en Three.js r128 para los **127 arquetipos** y sus variantes especiales, además del compositor por atributos (`buildAttributeComposedModel`) para conceptos abiertos. |
| `src/systems/localSemanticEmbeddings.js` y `src/systems/localOllamaClient.js` | Capas opcionales de IA: embeddings locales en navegador con `@huggingface/transformers` (`CONCEPT_DESCRIPTIONS_ES`, 127/127 descripciones) y síntesis de código con **Ollama** local en PC. |

---

## 2. Cómo funciona el proceso paso a paso

### Paso 1: Análisis semántico y planificador compuesto
1. **Normalización y morfología segura**: limpia acentos, maneja plurales y diminutivos evitando falsos positivos de raíces cortas o cambios de género erróneos.
2. **Negaciones encadenadas (`sin ...`)**: extrae partes omitidas (por ejemplo `sin brazos`, `sin respaldo`, `sin ruedas`, `sin techo`, `sin cabecero`, `sin almohada`, `sin manta`, `sin libros`, `sin cuerdas`, `sin piernas`, `sin cabeza`, `sin antenas`, `sin puerta`, `sin chimenea`, `sin ventanas`, `sin torres`, `sin brillo`) antes de puntuar el objeto principal.
3. **Desambiguación y ámbito de piezas**: distingue palabras ambiguas según el contexto (*cascos* de música vs casco de combate, *llave* inglesa vs llave, *rosa*, *bajo*, *café*) y evita que nombres de subpartes (`PART_ONLY_NOUNS`) secuestren el objeto base si pertenecen al conjunto principal.
4. **Plan compuesto (`parseSpanishPromptPlan`)**: divide la frase por conectores (`con`, `y`, `encima`, `debajo`, `alrededor`, `en la derecha`, `en la izquierda`, etc.), interpreta cantidades (*"tres árboles"*), escalas (*"gigante"*, *"pequeño"*) y pares acompañantes automáticos (`espada + escudo`, `taza + plato`).

### Paso 2: Paleta, colores por parte y modificadores de material
1. **Aislamiento por cláusula**: cada color se busca dentro de su propia cláusula para impedir que el color de un detalle se propague al resto del modelo (por ejemplo, un rubí rojo en la guarda no tiñe de rojo toda la hoja de la espada).
2. **Colores por zona (`partColors`)**: soporta personalización por partes específicas (`blade`, `hilt`, `guard`, `handle`, `roof`, `door`, `seat`, `back`, `gem`, `light`, `eyes`, `wheels`, etc.).
3. **Modificadores de material**: aplica acabados como `madera`, `metal`, `oro`, `plata`, `piedra`, `cristal` o `neón`, y controla el brillo emisivo (o lo desactiva con `sin brillo`) preservando los colores por pieza cuando el prompt los define explícitamente.

### Paso 3: Resolución en cascada (`generateThreeModelFromPrompt`)
Para cada cláusula del prompt, el motor evalúa en orden:
1. **Diccionario personalizado + Léxico local**: coincidencias aprendidas por el usuario, frases exactas, desambiguación contextual, puntuación por palabras y tolerancia a erratas (distancia Damerau-Levenshtein).
2. **Búsqueda online opcional (sin API keys)**: caché local aprendida en `localStorage` cuando un término nuevo no está en el léxico.
3. **IA Semántica Local opcional (`@huggingface/transformers`)**: compara la frase contra las **127 descripciones en español** (`CONCEPT_DESCRIPTIONS_ES`) mediante similitud coseno en el navegador.
4. **Compositor por atributos (`buildAttributeComposedModel`)**: construye una pieza geométrica combinando forma, material, color y emisión luminosa si no hubo arquetipo exacto.
5. **Ollama local opcional**: si está activado y es necesario sintetizar código libre para un objeto fuera de catálogo, solicita al modelo local código compatible con Three.js r128.

### Paso 4: Construcción geométrica r128 y composición espacial `Box3`
- Los constructores generan código JavaScript puro con primitivas compatibles con Three.js r128 (`BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `ConeGeometry`, `TorusGeometry`, `OctahedronGeometry`, `ExtrudeGeometry`, `LatheGeometry`, etc.) garantizando que los modelos de suelo apoyen desde `y >= 0`.
- En escenas o equipamiento compuesto, `composeMultiObjectThreeCode` calcula los `THREE.Box3` de base y accesorios para apilar encima, colocar debajo, distribuir alrededor o acoplar en mano izquierda/derecha sin solapamientos.
- Finalmente, el código generado se ejecuta con `new Function('THREE', code)` para obtener el `THREE.Group` listo para previsualizar o guardar.

---

## 3. Catálogo actual y variantes destacadas

- **127 arquetipos** completos con **127/127 descripciones** sincronizadas entre `CONCEPT_LEXICON` y `CONCEPT_DESCRIPTIONS_ES`.
- **Nuevos o separados del catálogo**: caldero (`cauldron`), camión / bomberos / ambulancia (`truck`), moto / patinete (`motorcycle`), helicóptero (`helicopter`), anillo (`ring`), faro (`lighthouse`), tienda de campaña (`tent`), molino de viento (`windmill`), yunque (`anvil`), volcán (`volcano`), telescopio (`telescope`), araña (`spider`), serpiente / cobra (`snake`), caballero (`knight`) y pico de minero (`pickaxe`).
- **Variantes contextuales**: coche descapotable y de policía (`car`), pera (`apple`), arco con flecha (`bow`), silla de madera con cojín independiente (`chair`), alfombra redonda o rectangular (`rug`, segura también fuera del navegador cuando `document` no existe).

---

## 4. Qué hacer para ponerlo en marcha

### Puesta en marcha inmediata (modo base, 100 % local sin API keys)
1. **Arrancar la aplicación**: en desarrollo con `npm run dev` (puerto `3000`) o abriendo la URL de la aplicación. El catálogo de 127 modelos, negaciones, materiales, colores y composición multi-objeto funciona directamente sin claves externas.
2. **Abrir el Generador 3D en la interfaz**:
   - Pulsa **`F9`** o **`Ctrl + Shift + D`** (o usa el botón flotante de desarrollo) para abrir el panel **DevSuite** (`src/debug/devPanel.js`).
   - Selecciona la pestaña **Generador 3D** (`src/debug/modelGeneratorDebugger.js`).
3. **Condición de activación del editor**:
   - En `src/config/devConfig.js`, `DEV_CONFIG.enabled` debe permanecer en `true`.
   - `isLocalEditorRuntime()` habilita la pestaña en entornos `localhost`, red local (`192.168.*`, `10.*`, `172.16-31.*`), dominios de AI Studio (`.run.app`, `.usercontent.goog`, `.googleusercontent.com`) o `file:`.

### Configuración opcional de IA Semántica Local (Transformers.js en navegador)
1. Dentro de la pestaña **Generador 3D**, activa el interruptor de **IA Semántica Local** (ejecuta `warmupLocalNeuralEngine()`).
2. La primera activación requiere acceso a internet para descargar y cachear los pesos en el navegador; las siguientes ejecuciones funcionarán en local.

### Configuración opcional de Ollama Local (PC de desarrollo)
1. Instala [Ollama](https://ollama.com/) y descarga el modelo por defecto (`qwen2.5-coder:7b`) o el que prefieras:
   ```bash
   ollama pull qwen2.5-coder:7b
   ```
2. Inicia el servidor de Ollama permitiendo peticiones CORS si accedes desde la vista web:
   ```bash
   OLLAMA_ORIGINS="*" ollama serve
   ```
3. Activa **Ollama Local** dentro del panel del Generador 3D (por defecto apunta a `http://localhost:11434`, configurable desde el propio panel).

### Comprobación y despliegue a producción
1. Instalar dependencias (si es entorno limpio): `npm install`
2. Validar tipos y compilación:
   ```bash
   npm run lint
   npm run build
   ```
3. Si publicas una versión final para jugadores sin panel de desarrollo, cambia `DEV_CONFIG.enabled` a `false` en `src/config/devConfig.js` (el menú `F9` quedará oculto manteniendo los objetos ya guardados en el proyecto).

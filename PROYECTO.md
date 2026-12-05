# PROYECTO.md — Somos Cuencas (`somoscuencas.com`)

## 1. Propósito y ecosistema
Portal ciudadano independiente de cartografía social, pedagogía hidrográfica y veeduría comunitaria del agua en Colombia. Pertenece al ecosistema **Somos Cuencas / Casa el Ocobo / Xéricos** (identidad propia de Somos Cuencas: paleta `#647759`, `#B17F4D`, `#6BA4AC`, `#F8F9F6`, `#1C1E1D`; tipografías `Outfit`, `Inter` e `IBM Plex Mono`).

## 2. Arquitectura y despliegue
* **Repositorio:** `somoscuencass/somos-cuencas-web` (rama `main`).
* **Hosting y CI/CD:** Cloudflare Pages con despliegue automático desde `main`.
* **Arquitectura híbrida actual:**
  * **Portada (`/`):** Aplicación React + TypeScript + Vite (`index.html`, `src/App.tsx`, `src/components/WatershedMap.tsx`, `src/utils/geo.ts`).
  * **Páginas interiores:** HTML estáticos independientes dentro de `public/` (`amenazas-en-cuencas.html`, `participa.html`, `manifiesto.html`, `quienes-somos.html`).
  * **Backend serverless:** Cloudflare Pages Functions en `functions/api/`.

## 3. Servicios externos conectados (sin credenciales)
* **Firebase (`somos-cuencas-mapa`):**
  * **Auth:** Proveedor Google (`ADMIN_EMAIL`: `alejoblancop@gmail.com`).
  * **Firestore:** Colecciones `aportes_cuencas/{id}` (subcolección `reacciones/{uid}`, estados `pendiente` / `aprobado`), `suscriptores_push` e `historial_push`. Reglas en `firestore.rules`.
  * **Cloud Messaging (FCM):** Notificaciones Web Push con Service Worker en `public/sw.js` y manifiesto PWA en `public/manifest.json`.
* **Cloudflare R2 (bucket `somos-cuencas-mapas`):**
  * Binding en Cloudflare Pages: `FOTOS_CUENCAS`.
  * Dominio público: `https://pub-1abdd15afd85479caca305b2856ba585.r2.dev`.
  * Contenido: capas GeoJSON nacionales (`cuencas-colombia`, `rios-principales-colombia`, `quebradas/{cod_szh}.json`, `municipios-colombia`, `salud-cuencas`), imágenes comprimidas (`aportes/YYYY-MM/`) y documentos (`documentos/YYYY-MM/`).
* **Cloudflare Pages Functions (`functions/api/`):**
  * `/api/subir-foto`: Sube/elimina imágenes (máx. 1,5 MB) y documentos PDF/DOCX/XLSX/CSV (máx. 20 MB) en R2 validando token de Firebase Auth.
  * `/api/notificar-moderacion`: Envía alertas de nuevos aportes al administrador vía Telegram y Resend.
  * `/api/enviar-push`: Envía notificaciones push segmentadas por cuenca (`codSzh`).

## 4. Reglas técnicas inviolables
* **No editar HTML de portada en `index.html`:** `index.html` solo monta `<div id="root"></div>`; cualquier cambio visual del Home va en `src/App.tsx` o `src/components/`.
* **Codificación hidrográfica:** Usar siempre `fixMojibake()` al cruzar nombres de ríos y quebradas entre `rios-principales` y `quebradas/{szh}.json` para evitar fragmentación por tildes corrompidas.
* **Renderizado de cauces en MapLibre:** Mantener ríos y quebradas por encima de capas de polígonos (RUNAP/Páramos) y usar `tolerance: 0.05` con `buffer: 256` en fuentes hidrográficas.
* **Caché PWA:** Al modificar `public/participa.html` o activos de la PWA, incrementar la versión de `CACHE_NAME` en `public/sw.js`.
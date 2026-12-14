# Ministerio Ad (antes «Directiva Joven») — notas para continuar el trabajo

App web (PWA) en español para la directiva de jóvenes de una iglesia: jóvenes, asistencia, agenda,
rol de servicio automático, tesorería, actas, tareas e informe mensual. Datos en localStorage del
dispositivo (clave `dj.datos`; movimientos en `D.caja` con `fondo` general|misiones y `reemb` para gastos por reembolsar), respaldo en archivo JSON desde Ajustes.

- Solo en GitHub (no publicar en Netlify).
- `app.js` (vistas en `VIEWS`, rutas con hash), `styles.css`, `index.html`, `sw.js`, `manifest.webmanifest`, iconos.
- Menú inferior con 5 módulos: Programación (`agenda`), Jóvenes, Cultos (`asistencia`), Visitas (`visitas`, datos en `D.visitas`), Finanzas (`caja`). Inicio y «Más» se abren desde la cabecera. Estados de joven: Nuevo/Activo/Inactivo (se migran Visitante/Alejado).
- Al publicar versión nueva: subir `APPV` en app.js, `?v=N` en index.html y sw.js, y caché `dj-vN` en sw.js.
- Pruebas: `python3 -m http.server` + Playwright; botón «Probar con datos de ejemplo» en Inicio.

## Sincronización entre celulares (Firebase)
- `FB_CONFIG` en app.js: configuración web del proyecto de Firebase del dueño (Authentication con correo/contraseña + Firestore). Reglas en `firestore.rules`.
- Cada grupo = cuenta `código@directiva-joven.app` con contraseña compartida; datos en `grupos/{código}/d/{colección~id}` (un documento por registro, gana el último cambio).
- `fb.js` es el SDK de Firebase empaquetado con esbuild (firebase/app, auth, firestore).
- Pruebas con emuladores: `firebase emulators:exec --project demo-dj --only auth,firestore` y `localStorage.dj.emu = '1'` en el navegador.

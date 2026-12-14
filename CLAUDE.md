# Directiva Joven — notas para continuar el trabajo

App web (PWA) en español para la directiva de jóvenes de una iglesia: jóvenes, asistencia, agenda,
rol de servicio automático, tesorería, actas, tareas e informe mensual. Datos en localStorage del
dispositivo (clave `dj.datos`; movimientos en `D.caja` con `fondo` general|misiones y `reemb` para gastos por reembolsar), respaldo en archivo JSON desde Ajustes.

- Solo en GitHub (no publicar en Netlify).
- `app.js` (vistas en `VIEWS`, rutas con hash), `styles.css`, `index.html`, `sw.js`, `manifest.webmanifest`, iconos.
- Al publicar versión nueva: subir `APPV` en app.js, `?v=N` en index.html y sw.js, y caché `dj-vN` en sw.js.
- Pruebas: `python3 -m http.server` + Playwright; botón «Probar con datos de ejemplo» en Inicio.

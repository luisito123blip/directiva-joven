# Administración juvenil (antes «Ministerio Ad» y «Directiva Joven») — notas para continuar el trabajo

App web (PWA) en español para la directiva de jóvenes de una iglesia: jóvenes, asistencia, agenda,
rol de servicio automático, tesorería, actas y tareas (sin informe al pastor, a pedido del usuario). Datos en localStorage del
dispositivo (clave `dj.datos`; movimientos en `D.caja` con `fondo` general|misiones y `reemb` para gastos por reembolsar), respaldo en archivo JSON desde Ajustes.

- Solo en GitHub (no publicar en Netlify). Publicada en GitHub Pages: https://luisito123blip.github.io/directiva-joven/ (rama main, repo público; se despliega sola al hacer push). Esperar el despliegue y revisarla antes de avisar.
- `app.js` (vistas en `VIEWS`, rutas con hash), `styles.css`, `index.html`, `sw.js`, `manifest.webmanifest`, iconos.
- Menú inferior con 5 módulos: Programación (`agenda`), Jóvenes, Cultos (`asistencia`), Visitas (`visitas`, datos en `D.visitas`), Finanzas (`caja`). Inicio y «Más» se abren desde la cabecera. Estados de joven: Nuevo/Activo/Inactivo (se migran Visitante/Alejado).
- Orden de culto por defecto: Dirige, Himno, Especial, Peticiones, Ofrenda, Anuncio, Predica (`cfg.roles`; se migra el orden genérico anterior con `migrarRoles`). Tipo de culto por número de sábado en `cfg.tiposSab` (1.º misionero, 2.º pro-recepción, 3.º evangelístico, 4.º especial, 5.º sin culto). Turnos aceptan texto libre (pastores invitados). Vistas extra: `aseo` (`D.aseo`), `servicio` (registro de quién sirvió), `cumples` (.ics con recordatorios).
- Semana juvenil (`semana`, datos en `D.semanas`): lema, versículo, año, días (por defecto martes, jueves, sábado y domingo), fecha opcional (`lunes` de esa semana). Al poner fecha, `sincSemana` crea/mueve los cultos (`eventos` con `semana` y `dia`).
- v8: menú lateral en computadora (`NAV2`), búsqueda general (`buscar`), accesos rápidos (`QA`), «Primeros pasos» (`pasos`), importar jóvenes desde texto pegado o CSV (`parsearLista`, fechas día/mes/año; cumpleaños sin año se guardan con año 1900) y exportar a CSV/impresión. Se quitó el informe al pastor (no lo quieren). NUNCA subir al repo datos reales de jóvenes.
- v9: Cultos muestra por culto asistencia, ofrenda y ofrenda misionera (`syncOfr` las pasa a caja), totales por mes y año, y el total misionero que va (por mes y acumulado). v10: condición espiritual (bautizado/simpatizante = `bautizado`, lleno o no = `espiritu`) y `servidor` (servidor activo), con filtros; el rol puede usar solo servidores activos.
- v11: eventos especiales del año (salidas, programas…) con «Apuntes», `aviso` (días antes de recordar; por defecto 7, semana juvenil 15, cultos 0) y `sinDia` (solo se sabe el mes; fecha = día 1). Recordatorios: tarjeta «Se acerca» (`recordatorios()`), aviso al abrir la app una vez al día (`avisoEventos`, LS `dj.evav`), texto para WhatsApp (`recTexto`) y .ics con alarmas (`eventosICS`).
- v12: joven con `etapa` (Joven/Adolescente), `civil` y `verificar` (datos por confirmar). El importador entiende el formato de la hoja de Google Sheets del grupo (columnas Día/Mes separadas, «Sin dato», notas con «verificar»).
- v14: la cabecera siempre dice «Administración juvenil»; debajo, grupo · iglesia.
- v15: solo sirven (rol automático, orden de culto, predicador) los bautizados y llenos del Espíritu Santo: `puede(j)`; `sirve(j)` = servidor activo que puede. Simpatizantes, amigos y no llenos no entran; la validación del evento lo impide.
- v16: el aseo (`aseoJ`) lo hacen los bautizados no inactivos, llenos o no; los simpatizantes no.
- v17: ícono nuevo (llama sobre Biblia abierta: icon.svg, icon-maskable.svg y PNG 192/512/maskable/apple-touch 180/favicon 32). Entrada con el nombre (`entrada()`, LS `dj.yo`, el mismo nombre que firma los cambios), saludo «Buenos días, Nombre», «Tu nombre» en Más. Instalar la app: `beforeinstallprompt`, pasos para iPhone/Android (`instalar()`), tarjeta en Inicio ocultable (LS `dj.instOcu`). Las pruebas de Playwright deben poner `dj.yo` con addInitScript para saltar la entrada.
- v18: al entrar, después del nombre se elige el cargo (LS `dj.cargo`; "" = no es de la directiva). Historial compartido en `D.cambios` (colección sincronizada): `save()` llama a `registrar()`, que compara con la foto `LOGSNAP` (`mapaLog`, sin cambios~) y anota «Tesorero(a) Luis modificó el movimiento de caja «…»» (`frase`); junta ediciones del mismo registro en 10 min y guarda 300. Los cambios de otros (otro `dj.dev`) llegan por `aplicar()` y salen como aviso (`avisoCambio`). Vista `cambios`, tarjeta en Inicio y fila en Más. Pruebas: poner también `dj.cargo` en addInitScript.
- v21: el importador lee el CSV que exporta la propia app (comillas, BOM, «;» dentro de un campo con `csvSplit`; columnas En el grupo desde, Puede servir en, Por verificar). El CSV exportado trae la columna «Por verificar».
- v24: el importador acepta PDF (`textoPDF`, pdf.js 4.10 legacy en `pdfjs/`, se carga solo al usarlo): arma renglones por altura y separa columnas con tabulador. PDF escaneado (sin texto) da aviso.
- Al publicar versión nueva: subir `APPV` en app.js, `?v=N` en index.html y sw.js, y caché `dj-vN` en sw.js.
- Pruebas: `python3 -m http.server` + Playwright; botón «Probar con datos de ejemplo» en Inicio.

## Sincronización entre celulares (Firebase)
- `FB_CONFIG` en app.js: proyecto de Firebase `directiva-joven-1667` (v23; Authentication con correo/contraseña + Firestore en southamerica-east1, dominio autorizado luisito123blip.github.io). Reglas en `firestore.rules`.
- Cada grupo = cuenta `código@directiva-joven.app` con contraseña compartida; datos en `grupos/{código}/d/{colección~id}` (un documento por registro, gana el último cambio).
- `fb.js` es el SDK de Firebase empaquetado con esbuild (firebase/app, auth, firestore).
- Pruebas con emuladores: `firebase emulators:exec --project demo-dj --only auth,firestore` y `localStorage.dj.emu = '1'` en el navegador.

========================================================
  GENERADOR DE PDC - GUÍA DE INICIO
========================================================

QUÉ HACE
- Genera Planes de Desarrollo Curricular (PDC) con áreas, contenidos,
  momentos metodológicos, indicadores y criterios de evaluación.
- Permite editar los datos institucionales, el curso, el docente, la gestión
  y el Proyecto Socio-Productivo.
- Permite agregar temas propios por área y marcar la semana en que se verán.
- Importa un plan anual en .docx, .pdf, .txt o .csv y clasifica los temas por área.
- Exporta un .docx real, imprime/guarda PDF y funciona sin conexión después
  de la primera visita.
- Guarda el avance en el navegador y permite exportar/importar un respaldo.

CÓMO INICIAR (RECOMENDADO)
1. Haz doble clic en INICIAR.bat.
2. Se abrirá el navegador en http://localhost:5000/
3. Cuando termines, ejecuta DETENER.bat o cierra la ventana del servidor.

Requisitos: Python 3 instalado y agregado al PATH. La aplicación en sí no
necesita Flask, PyTorch ni ninguna librería de Python: Python solo sirve los
archivos locales.

También puedes abrir index.html directamente, pero algunas funciones
(instalación como aplicación, lector de PDF y modo sin conexión) pueden estar
limitadas por el navegador en archivos locales.

USO BÁSICO
1. Elige el trimestre.
2. Marca los contenidos del PAT y/o agrega temas personalizados por área.
3. Revisa los datos del documento y el Proyecto Socio-Productivo.
4. Pulsa "Generar PDC".
5. Revisa el resultado, imprímelo/guarda PDF o descarga el .docx.

IMPORTAR UN PLAN ANUAL
- En la tarjeta "Importar plan anual", selecciona el archivo y pulsa
  "Analizar y clasificar".
- Revisa el área sugerida de cada tema y corrige si hace falta.
- Pulsa "Agregar temas seleccionados".
- Formatos: .docx, .pdf (con texto seleccionable), .txt, .md y .csv.
- Los PDF escaneados necesitan OCR; el sistema lo avisará.

DATOS Y RESPALDO
- El avance se guarda automáticamente en el navegador.
- Usa "Exportar respaldo (.json)" para llevarlo a otra computadora.
- Usa "Importar respaldo" para recuperar los datos.
- Si borras los datos del sitio o cambias de navegador, necesitas el respaldo.

PRIVACIDAD
- Los archivos y textos se procesan en tu equipo.
- La revisión de ortografía es local; no se envía nada a internet.
- El modo sin conexión usa un service worker; no hay cuentas ni nube.

ESTRUCTURA
- index.html              Interfaz principal
- css/styles.css          Estilos de pantalla e impresión
- js/data.js              Datos del PAT, indicadores y metadata de áreas
- js/classifier.js        Clasificación por área y revisión local
- js/storage.js           Persistencia y respaldos
- js/export.js            Exportación .docx real
- js/importer.js          Lectura de .docx/.pdf/.txt/.csv y revisión
- js/app.js               Generador y lógica de la interfaz
- servidor.py             Servidor estático local (sin dependencias)
- vendor/pdf/             Lector de PDF local (pdf.js)
- sw.js                   Modo sin conexión
- manifest.webmanifest    Instalación como aplicación
- backend/                API opcional (NO necesaria para usar la app)
- tests/                  Pruebas automáticas
- INICIAR.bat / DETENER.bat

PRUEBAS (OPCIONAL, PARA DESARROLLO)
1. Instala Node.js 20 o superior.
2. En esta carpeta ejecuta: npm install
3. Ejecuta: npm test
Las pruebas usan Chrome o Edge instalado y no descargan navegadores.

API OPCIONAL
La app principal no la usa. Si quieres probar los endpoints:
  pip install -r backend/requirements.txt
  python backend/app.py
Queda en http://127.0.0.1:5001/ y no incluye PyTorch.

NOTAS
- El archivo .docx se genera en el navegador. Word de escritorio lo abre y
  convierte el contenido al abrirlo; si usas Word en la web, usa Imprimir/PDF.
- El documento usa Arial 11 pt tanto en la vista previa como en la impresión
  y en el .docx.
========================================================

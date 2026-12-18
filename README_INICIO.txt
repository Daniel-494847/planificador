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
- Importa la plantilla CSV con los datos del documento y los temas repartidos
  por trimestre, área y semana.
- Exporta un .docx real, imprime/guarda PDF y funciona sin conexión después
  de la primera visita.
- Guarda el avance en el navegador y permite exportar/importar un respaldo.

CÓMO INICIAR (RECOMENDADO)
1. Ejecuta: python servidor.py
2. Se abrirá el navegador en http://localhost:5000/
3. Cuando termines, cierra la ventana del servidor o pulsa Ctrl+C.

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

PLANTILLA DE TEMAS POR TRIMESTRE (plantilla-temas.csv)
- Descárgala desde la tarjeta "Importar plan anual" y ábrela con Excel
  o LibreOffice (separador: punto y coma ";").
- Primer bloque: datos del documento (clave;valor): Unidad educativa,
  Distrito educativo, Gestión, Maestro(a), Año de escolaridad / Curso,
  Paralelo y Proyecto Socio-Productivo. Al importar se aplican al
  formulario automáticamente.
- Segundo bloque: el encabezado "Trimestre;Área;Curso;Paralelo;Tema;Semana"
  y, debajo, una fila por tema. El tema entra en el trimestre indicado
  (1, 2 o 3) y en el área indicada (si la dejas vacía, se clasifica solo).
- La columna Semana va de 1 a 4 (vacío = automática).
- Las filas que empiezan con "EJEMPLO" se omiten; reemplázalas con tus
  temas antes de subir el archivo.

DATOS Y RESPALDO
- El avance se guarda automáticamente en el navegador.
- Usa "Exportar respaldo (.json)" para llevarlo a otra computadora.
- Usa "Importar respaldo" para recuperar los datos.
- Si borras los datos del sitio o cambias de navegador, necesitas el respaldo.

PRIVACIDAD
- Los archivos y textos se procesan en tu equipo.
- La revisión de ortografía es local; no se envía nada a internet.
- El modo sin conexión usa un service worker. Las cuentas requieren el
  backend; si no está disponible, puedes continuar sin cuenta en el navegador.

CUENTAS, GOOGLE, GEMINI Y MODO LOCAL
- La aplicación usa cuentas independientes: registro con correo/contraseña o
  acceso con Google mediante Firebase.
- El backend guarda usuarios, sesiones y el estado de cada cuenta en SQLite.
- La clave de Gemini se configura solo en el servidor; no se incluye en el
  navegador ni en los archivos JavaScript.
- Para usar Gemini, define GEMINI_API_KEY antes de iniciar backend/app.py.
  Puedes cambiar el modelo con GEMINI_MODEL (por defecto gemini-2.5-flash).
- Para Firebase, la configuración pública ya está incluida en la aplicación.
  Si usas otro proyecto, define FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN,
  FIREBASE_PROJECT_ID, FIREBASE_STORAGE_BUCKET,
  FIREBASE_MESSAGING_SENDER_ID y FIREBASE_APP_ID.
- Las contraseñas se administran exclusivamente con Firebase Authentication;
  no se guardan en Firestore ni en el perfil SQLite. Los roles y perfiles de
  la aplicación permanecen en SQLite.
- Para HTTPS publicado, define PDC_COOKIE_SECURE=true.
- Para el servidor local, backend/app.py escucha en http://127.0.0.1:5001/.
  La interfaz local puede usar ese servidor para cuentas, estado y Gemini.

ASISTENTE IA (SIN CLAVE NI CONFIGURACIÓN)
- Por defecto la app usa Gemini con tu cuenta de Google: solo inicia sesión
  (Continuar con Google o correo/contraseña) y la tarjeta "Asistente IA"
  muestra "Gemini conectado con tu cuenta". No hay que pegar ninguna clave.
- La petición la hace el servidor con su propia GEMINI_API_KEY; el navegador
  solo envía tu solicitud a backend/app.py.
- Acciones disponibles: preguntar al asistente, mejorar la redacción, redactar
  el objetivo de aprendizaje, proponer indicadores (ser, saber, hacer),
  sugerir temas complementarios y "Sugerir áreas con IA" al importar un plan
  o la plantilla.
- Modo avanzado (dentro de "Configuración de la IA"): puedes elegir cualquier
  proveedor compatible con OpenAI (OpenAI, DeepSeek, Groq, Mistral...),
  Gemini o Anthropic con tu propia clave, o un modelo local (Ollama,
  LM Studio). La clave se guarda solo en este navegador y no viaja en el
  respaldo .json.
- Sin conexión a internet: la IA avisa y siguen funcionando el clasificador
  de áreas y la revisión ortográfica locales.
- Sin sesión: la tarjeta pide iniciar sesión en lugar de pedir una clave.

CUENTAS DE USUARIO Y ADMINISTRADOR
- El backend crea el perfil administrador al iniciar. Define
  PDC_ADMIN_EMAIL con el mismo correo de la cuenta Firebase administradora;
  opcionalmente define PDC_ADMIN_NOMBRE.
- Al iniciar sesión como administrador aparece el botón
  "Administrador" junto a tu nombre. Desde ahí puedes:
  * Autorizar un perfil existente de Firebase o crear una cuenta de
    correo/contraseña en Firebase Authentication.
  * Enviar un enlace de restablecimiento de contraseña.
  * Cambiar el rol de una cuenta (docente o administrador).
  * Eliminar una cuenta (las sesiones abiertas se cierran solas).
- Un administrador no puede eliminarse a sí mismo ni quitarse su rol.
- Las cuentas nuevas de correo/contraseña deben verificar su correo antes
  de iniciar sesión. Las contraseñas no se escriben en Firestore ni SQLite.
- Los hashes de contraseñas antiguas se borran al iniciar esta versión.
  El administrador debe crear el acceso correspondiente en Firebase o
  autorizar una cuenta Firebase existente; el perfil y su rol se conservan.
- El autorregistro está deshabilitado: solo los perfiles creados por un
  administrador pueden acceder a la aplicación.
- Todo esto requiere backend/app.py en marcha.

ESTRUCTURA
- index.html              Interfaz principal
- plantilla-temas.csv     Plantilla de temas por trimestre (para importar)
- css/styles.css          Estilos de pantalla e impresión
- js/data.js              Datos del PAT, indicadores y metadata de áreas
- js/classifier.js        Clasificación por área y revisión local
- js/auth.js              Cuentas, sesión e inicio con Google
- js/admin.js             Panel del administrador (añadir usuarios)
- js/storage.js           Persistencia y respaldos
- js/export.js            Exportación .docx real
- js/importer.js          Lectura de .docx/.pdf/.txt/.csv y revisión
- js/ia.js                Asistente IA (Gemini con cuenta y proveedores propios)
- js/app.js               Generador y lógica de la interfaz
- servidor.py             Servidor estático local (sin dependencias)
- vendor/pdf/             Lector de PDF local (pdf.js)
- sw.js                   Modo sin conexión
- manifest.webmanifest    Instalación como aplicación
- backend/                API opcional (NO necesaria para usar la app)
- tests/                  Pruebas automáticas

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

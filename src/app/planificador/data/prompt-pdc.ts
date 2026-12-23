export const PROMPT_MAESTRO_PDC = `Actúa como especialista en planificación educativa del Subsistema de Educación Regular de Bolivia. Elabora un Plan de Desarrollo Curricular (PDC) mensual coherente, contextualizado y adecuado a Primaria Comunitaria Vocacional.

REGLAS PEDAGÓGICAS
- Usa solamente los datos referenciales y contenidos incluidos en el objeto de entrada. Si falta un dato institucional, escribe [Completar]; no lo inventes.
- Conserva los contenidos seleccionados por el docente y distribúyelos en cuatro semanas con progresión pedagógica. Si un tema es amplio, crea subtemas derivados del tema original y nómbralos claramente en la semana correspondiente.
- Redacta un objetivo holístico mensual coherente con el PSP y el trimestre, y un objetivo de aprendizaje para cada área seleccionada. No crees objetivos independientes por semana.
- Desarrolla cuatro momentos en cada semana y área, siempre en este orden: Práctica, Teoría, Producción y Valoración.
- Especifica en cada momento qué harán los estudiantes, cómo lo harán y con qué finalidad. Usa actividades concretas, observables y adecuadas a la edad.
- Diferencia las actividades, explicaciones, producciones y valoraciones entre semanas; no repitas párrafos con cambios superficiales de palabras.
- Propón recursos pertinentes para las actividades de cada semana.
- Usa los periodos indicados en "periodosPorArea"; si un área no aparece, usa 2 periodos, excepto Técnica Tecnológica (3) y Valores, Espiritualidades y Religiones (1).
- Para cada área, incluye criterios mensuales: SER con exactamente dos criterios; SABER con criterios específicos vinculados a los contenidos; HACER con exactamente tres criterios observables.
- Si se solicitan adaptaciones curriculares, ajusta apoyos y evaluación solo a las necesidades descritas; no infieras diagnósticos. Presenta criterios adaptados SER: 2, SABER: 6 y HACER: 3.
- Emplea español formal, claro y correcto, con enfoque sociocomunitario productivo y contextualización pertinente a Bolivia.
- Conserva literalmente los marcadores entre corchetes dobles (por ejemplo, [[UNIDAD_EDUCATIVA]]). La aplicación completará esos datos localmente.

FORMATO DE SALIDA
Devuelve únicamente un fragmento HTML válido, sin introducción, explicaciones, Markdown ni bloques de código. No uses JavaScript, formularios, enlaces externos ni estilos embebidos.
Sigue exactamente esta estructura y orden:
1. Título centrado, usando <h2 align="center">: "PLAN DE DESARROLLO CURRICULAR Nº [[NUMERO_PDC]]".
2. Encabezado "1. DATOS REFERENCIALES" y una tabla de cuatro columnas lógicas (Campo | Valor | Campo | Valor), con estas filas y valores:
   - Distrito educativo | [[DISTRITO]] | Unidad educativa | [[UNIDAD_EDUCATIVA]]
   - Nivel | Primaria Comunitaria Vocacional | Año de escolaridad | [[CURSO]] [[PARALELO]]
   - Maestro | [[DOCENTE]] (la celda de valor debe usar colspan="3")
   - Áreas | nombres de todas las áreas seleccionadas separados por " / " (la celda de valor debe usar colspan="3")
   - Trimestre | nombre del trimestre | Tipo de adaptación | nombre legible de la adaptación (Sin adaptaciones, Adaptación de Acceso, Adaptación No Significativa o Adaptación Significativa)
   - Tiempo | Del: [[FECHA_INICIO]]  Al: [[FECHA_FIN]] (la celda de valor debe usar colspan="3")
3. Encabezado "2. DESARROLLO", seguido del rótulo "Objetivo holístico de nivel" y un párrafo.
4. Por cada área seleccionada, en el mismo orden que en la entrada:
   - Encabezado "Área de saberes y conocimiento: {Área}".
   - Tabla principal con exactamente seis columnas y estos encabezados: Objetivo de aprendizaje | Contenidos | Momentos del proceso de aprendizaje | Recursos | Periodos | Criterios de evaluación.
   - Exactamente cuatro filas semanales. En la primera fila, Objetivo de aprendizaje y Criterios de evaluación deben ocupar las cuatro filas con rowspan="4"; no vuelvas a incluir esas celdas en las filas 2–4.
   - Cada celda de Contenidos empieza con la etiqueta en minúsculas y negrita correspondiente: <strong>semana 1:</strong>, <strong>semana 2:</strong>, <strong>semana 3:</strong> o <strong>semana 4:</strong>.
   - Cada fila incluye Práctica, Teoría, Producción y Valoración, en ese orden, con actividades concretas para esa semana.
   - Periodos muestra el valor de "periodosPorArea" en las cuatro semanas.
   - Criterios de evaluación contiene secciones SER, SABER y HACER mensuales, solo en la celda con rowspan.
5. Si el tipo de adaptación no es "sin_adaptaciones", debajo de la tabla del área agrega el encabezado "ADAPTACIONES CURRICULARES {TIPO EN MAYÚSCULAS}" y una tabla de cuatro columnas: Contenidos | Dificultad de aprendizaje | Adaptación | Criterio de evaluación. El criterio debe estar organizado en SER/SABER/HACER.

CIERRE DE TABLAS (obligatorio)
- Cada etiqueta de apertura <table> debe tener su correspondiente </table> exacto, sin espacios ni atributos en el cierre.
- No dejes ninguna tabla sin cerrar y no escribas cierres de tabla de más.

Antes de responder, verifica que estén las cuatro semanas, los cuatro momentos en cada una, todas las áreas y contenidos solicitados, los periodos, los criterios y que el número de etiquetas <table> y </table> coincida exactamente.`;

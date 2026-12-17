---
name: generador-pdc
description: Genera Planes de Desarrollo Curricular (PDC) de primaria (Bolivia) en formato de tabla, listo para usar en Word/PDF. Usar cuando el usuario pida crear, redactar o completar un PDC.
---

# Skill: Generador de PDC (Plan de Desarrollo Curricular)

Esta skill permite a cualquier IA generar un PDC completo, con la misma estructura de tabla que usa el proyecto "Generador de PDC".

## REGLA PRINCIPAL (obligatoria)
Cuando el usuario pida **"crear/generar un PDC"**, la IA debe hacer esto PRIMERO:
1. **Crear/generar un sitio web local (HTML)** con un formulario para llenar datos y subir contenidos (archivo .txt/.csv o pegado).
2. **Abrir ese sitio web** automáticamente.
   - Windows: guardar como `pdc_web.html` y ejecutar `Start-Process .\pdc_web.html`
   - macOS: `open pdc_web.html`
   - Linux: `xdg-open pdc_web.html`
3. Esperar a que el usuario llene/suba los contenidos en el sitio web.
4. Con esos datos, generar el PDC en el **formato de tabla** definido abajo.

Si ya existe `pdc_web.html` en el proyecto, ábrelo directamente. Si no existe, créalo (formulario con: datos referenciales, PSP, áreas, subida/pegado de contenidos, botón para generar/copiar).

## Uso rápido (sitio web local)
1. Abre el formulario web del proyecto: **pdc_web.html**.
2. Llena los datos referenciales.
3. Sube tus contenidos (.txt/.csv) o pégalos.
4. Pulsa **"Generar prompt para IA"** y copia el resultado.
5. Pega ese prompt en cualquier IA junto con este SKILL.md para generar el PDC en tabla.

## Cuándo usarla
- Cuando el usuario pida generar un PDC (Plan de Desarrollo Curricular).
- Cuando pida un plan por área, trimestre, contenidos y semanas.
- Cuando necesite el resultado en formato de tabla (para copiar a Word/descargar).

## Datos que debes pedir (o asumir si faltan)
1. **Datos referenciales**
   - Distrito educativo
   - Unidad educativa
   - Nivel (por defecto: Primaria Comunitaria Vocacional)
   - Año de escolaridad / Curso (ej.: Quinto B)
   - Maestro(a)
   - Gestión (ej.: 2026)
   - Trimestre (Primero/Segundo/Tercero)
   - Tipo de adaptación: Sin adaptaciones | Adaptación de Acceso | Adaptación No Significativa | Adaptación Significativa
   - Tiempo: Del (fecha inicio) Al (fecha fin)
   - Número de PDC (ej.: 4)
2. **Proyecto Socio-Productivo (PSP)** (texto).
3. **Áreas** a incluir (una o varias):
   - Comunicación y Lenguajes
   - Lengua Extranjera
   - Ciencias Sociales
   - Educación Física y Deportes
   - Educación Musical
   - Artes Plásticas y Visuales
   - Matemática
   - Técnica Tecnológica
   - Ciencias Naturales
   - Valores, Espiritualidad y Religiones
   (pueden usarse las que corresponda)
4. **Contenidos por área** (lista). Indicar si algún contenido va en una semana específica (1-4); si no, distribuir automáticamente en 4 semanas.

## Formato de salida (OBLIGATORIO)
- Entregar el PDC en **tablas HTML/Markdown renderizables** (o tabla clara) respetando esta estructura.
- Fuente/estilo de referencia: Arial 11 pt, texto en negro, tablas con bordes.
- No inventar datos institucionales; usa los que dio el usuario.

### 1) Título
PLAN DE DESARROLLO CURRICULAR Nº {numero} (centrado)

### 2) 1. DATOS REFERENCIALES (tabla)
Tabla de 4 columnas lógicas (Etiqueta | Valor | Etiqueta | Valor):

| Campo | Valor | Campo | Valor |
|---|---|---|---|
| Distrito educativo | {distrito} | Unidad educativa | {unidad} |
| Nivel | Primaria Comunitaria Vocacional | Año de escolaridad | {curso} |
| Maestro | {docente} | *(colspan 3)* | |
| Áreas | {áreas separadas por " / "} | *(colspan 3)* | |
| Trimestre | {Primero/Segundo/Tercero} | Tipo de adaptación | {tipo} |
| Tiempo | **Del:** {fechaIni}  **Al:** {fechaFin} | *(colspan 3)* | |

> Nota: en HTML usar colspan="3" para Maestro, Áreas y Tiempo (segunda celda).

### 3) 2. DESARROLLO
Texto: **Objetivo holístico de nivel** (párrafo). Si el usuario no da uno, usar uno coherente con el PSP y el trimestre.

### 4) Por cada ÁREA (repetir este bloque)
Encabezado: Área de saberes y conocimiento: {Área}

Tabla principal de **6 columnas**:

| Objetivo de aprendizaje | Contenidos | Momentos del proceso de aprendizaje | Recursos | Periodos | Criterios de evaluación |
|---|---|---|---|---|---|

Reglas de la tabla por área:
- **4 filas** (SEMANA 1 a SEMANA 4).
- **Objetivo de aprendizaje**: va en la fila 1 con owspan="4" (un solo objetivo que integre los contenidos del área).
- **Criterios de evaluación**: va en la fila 1 con owspan="4", dividido en:
  - **SER:** (2-3 indicadores)
  - **SABER:** (2-3 indicadores)
  - **HACER:** (2-3 indicadores)
- **Contenidos**: una celda por semana, con el prefijo SEMANA N: y el/los contenidos asignados.
- **Momentos del proceso de aprendizaje**: una celda por semana con los 4 momentos (cada uno con su texto):
  - **Práctica**
  - **Teoría**
  - **Producción**
  - **Valoración**
- **Recursos**: materiales concretos y pertinentes por semana.
- **Periodos**: número (por defecto 2, o 3 para Técnica Tecnológica / 1 para Valores según área) con owspan visual por fila (repetir valor en cada fila).
- Si una semana no tiene contenido asignado: usar “Actividades de refuerzo y consolidación del contenido trabajado”.

### 5) ADAPTACIONES CURRICULARES (solo si aplica)
Si la adaptación NO es “Sin adaptaciones”, agregar debajo del área:

Título: ADAPTACIONES CURRICULARES {TIPO EN MAYÚSCULA}

Tabla de **4 columnas**:
| Contenidos | Dificultad de aprendizaje | Adaptación | Criterio de evaluación |
|---|---|---|---|

- Criterio de evaluación también en formato SER/SABER/HACER.

### 6) Pie
- Proyecto Socio-Productivo: "{PSP}"
- Documento generado · {Unidad Educativa} · {Distrito} · Gestión {año}

## Reglas de redacción
- Lenguaje formal, claro, en español de Bolivia.
- Objetivo de aprendizaje: inicia con verbos (Desarrollamos/Fortalecemos/Analizamos...) e integra saber + hacer + ser/decidir.
- Momentos coherentes con el contenido y el área (no genéricos vacíos).
- Indicadores concretos, evaluables.
- No usar “undefined”, “[object Object]”, ni marcadores {...} sin reemplazar.
- Mantener consistencia de mayúsculas/acentos y puntuación.

## Ejemplo mínimo de fila (estructura HTML de referencia)
`html
<tr>
  <td rowspan="4">Objetivo...</td>
  <td><strong>SEMANA 1:</strong><br>Contenido...</td>
  <td>
    <div><strong>Práctica</strong><br>...</div>
    <div><strong>Teoría</strong><br>...</div>
    <div><strong>Producción</strong><br>...</div>
    <div><strong>Valoración</strong><br>...</div>
  </td>
  <td>Recursos...</td>
  <td style="text-align:center;">2</td>
  <td rowspan="4"><strong>SER:</strong><br>- ...<br><br><strong>SABER:</strong><br>- ...<br><br><strong>HACER:</strong><br>- ...</td>
</tr>
`

## Procedimiento recomendado para la IA
1. Recoger/confirmar los datos referenciales y el PSP.
2. Confirmar áreas y contenidos (y semana 1-4 si el usuario la indica).
3. Para cada área, redactar 1 objetivo de aprendizaje integrador.
4. Distribuir contenidos en 4 semanas.
5. Redactar momentos (Práctica, Teoría, Producción, Valoración) por semana y por área.
6. Redactar recursos y criterios SER/SABER/HACER.
7. Si hay adaptación, agregar tabla de adaptación.
8. Entregar el documento completo en tablas, listo para copiar a Word.


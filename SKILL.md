---
name: generador-pdc
description: Genera Planes de Desarrollo Curricular (PDC) de primaria (Bolivia) en formato de tabla, listo para usar en Word/PDF. Usar cuando el usuario pida crear, redactar o completar un PDC.
---

# Skill: Generador de PDC (Plan de Desarrollo Curricular)

Esta skill permite generar un PDC completo, alineado al proyecto Angular "Planificador PDC" (generaci?n local en el navegador, sin IA y sin servidor).

## Cu?ndo usarla
- Cuando el usuario pida generar, redactar o completar un PDC (Plan de Desarrollo Curricular).
- Cuando pida un plan por ?rea, trimestre, contenidos y semanas.
- Cuando necesite el resultado en formato de tabla (para copiar a Word/descargar).

## Flujo actual del proyecto (actualizado)
1. Abrir la app web: https://daniel-494847.github.io/planificador/
2. Iniciar sesi?n (Firebase Auth: correo/contrase?a o Google).
3. Completar **Datos referenciales** y **Configuraci?n del PDC**.
4. Seleccionar ?reas/contenidos del trimestre (o agregar temas personalizados).
5. Pulsar **Generar PDC**.
6. Revisar/editar el resultado y **Descargar .docx** o **Imprimir / PDF**.

> Nota: el proyecto ya no usa `pdc_web.html` ni servidor Python. La generaci?n es 100% local (Angular) y el guardado se sincroniza en Firebase (por usuario) con respaldo local.

## Datos que debes pedir (o asumir si faltan)
1. **Datos referenciales**
   - Distrito educativo
   - Unidad educativa
   - Nivel (por defecto: Primaria Comunitaria Vocacional)
   - A?o de escolaridad / Curso (ej.: Quinto B)
   - Maestro(a)
   - Gesti?n (ej.: 2026)
2. **Proyecto Socioproductivo (PSP)**
3. **Adaptaci?n curricular** (sin adaptaciones / curriculares / metodol?gicas / acceso)
4. **Per?odo**
   - Trimestre (1ro/2do/3ro)
   - Fechas (inicio y fin)
   - Mes
5. **PDC n?mero** (1 a 5)
6. **Contenidos por ?rea** (m?ximo 4 semanas / 4 contenidos por PDC)

## Reglas de estructura (deben cumplirse)
- 1 PDC = **1 sola ?rea**.
- 1 PDC cubre **m?ximo 4 semanas** (4 contenidos). No unir todo el trimestre en un solo PDC.
- Tabla de **7 columnas**: Contenido; Actividades (Pr?ctica/Teor?a/Valoraci?n/Producci?n); Producto; Materiales y/o recursos; Criterios de evaluaci?n (SER/SABER/HACER); Autoevaluaci?n; Responsable.
- **Pr?ctica** inicia con un conector (En primer lugar, Para comenzar, Inicialmente, etc.).
- **Teor?a** usa conectores de secuencia/adici?n (Luego, Despu?s, Adem?s, Posteriormente, etc.).
- **Valoraci?n** incluye reflexi?n sobre el aprendizaje y su aplicaci?n.
- **Producci?n** describe el producto/evidencia concreta.
- **Criterios de evaluaci?n** separados en **SER / SABER / HACER**.
- **Autoevaluaci?n** en formato de preguntas/reflexi?n del estudiante.
- Lenguaje claro, pedag?gico y contextualizado a Bolivia.

## Plantilla de salida (formato tabla)

### Encabezado
- **DISTRITO EDUCATIVO:** (dato)
- **UNIDAD EDUCATIVA:** (dato)
- **PLAN DE DESARROLLO CURRICULAR N?:** (dato)
- **TRIMESTRE:** (dato)
- **GESTI?N:** (dato)

**Proyecto Socioproductivo:** (texto)

**Tem?tica orientadora / Ejes articuladores / Adaptaciones curriculares:** (breve, seg?n el trimestre)

**Campos de saberes y conocimientos / Contenido y ejes articuladores:** (?rea y contenidos)

**Objetivo hol?stico:** (1 p?rrafo: SABER + HACER + SER + DECIDIR)

### Tabla del PDC (7 columnas)
| Contenido (1 por semana) | Actividades (Pr?ctica, Teor?a, Valoraci?n, Producci?n) | Producto | Materiales y/o recursos | Criterios de evaluaci?n (SER, SABER, HACER) | Autoevaluaci?n | Responsable |
|---|---|---|---|---|---|---|
| Semana 1: (contenido) | **Pr?ctica:** ...<br>**Teor?a:** ...<br>**Valoraci?n:** ...<br>**Producci?n:** ... | ... | ... | **SER:** ...<br>**SABER:** ...<br>**HACER:** ... | ... | Maestro(a), Estudiantes |
| Semana 2: (contenido) | ... | ... | ... | ... | ... | ... |
| Semana 3: (contenido) | ... | ... | ... | ... | ... | ... |
| Semana 4: (contenido) | ... | ... | ... | ... | ... | ... |

### Bibliograf?a / Fuentes
- Curr?culo Base del Sistema Educativo Plurinacional (Ministerio de Educaci?n, Bolivia).
- Texto de apoyo del ?rea (seg?n curso).

## Gu?a r?pida de redacci?n por momento
- **Pr?ctica:** experiencia concreta, observaci?n, di?logo, juego, exploraci?n del contexto.
- **Teor?a:** explicaci?n del contenido, conceptos, an?lisis, organizaci?n de ideas.
- **Valoraci?n:** reflexi?n sobre la importancia del contenido, valores, aplicaci?n en la vida.
- **Producci?n:** elaboraci?n de un producto/evidencia (texto, maqueta, dibujo, esquema, etc.).

## Ejemplo de inicio (Pr?ctica)
"En primer lugar, mediante una lluvia de ideas y di?logo guiado, las y los estudiantes observan ejemplos de su entorno relacionados con (contenido), para activar conocimientos previos."

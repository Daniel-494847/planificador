---
name: generador-pdc
description: Guía actual del generador Angular de Planes de Desarrollo Curricular de Primaria en Bolivia, sus PAT por curso, importación CSV y despliegue en GitHub Pages.
---

# Generador de PDC

## Estado actual

- Aplicación Angular standalone con interfaz Bootstrap.
- Los cursos disponibles son Primero a Sexto de Primaria. Inicial y Secundaria aún no están implementados.
- El selector de curso está al inicio del formulario, antes del trimestre; el paralelo se captura por separado.
- Los contenidos PAT y las selecciones se guardan por curso y trimestre en el almacenamiento local. Firestore se carga de forma diferida para sincronización.
- Quinto conserva contenidos PAT precargados. Los otros cursos tienen módulos propios y pueden recibir su PAT mediante CSV; no inventar contenidos curriculares que no se hayan proporcionado.
- La sección visual de aprendizaje continuo está oculta. La configuración Gemini es opcional; las reglas de memoria que ya existan pueden seguir aplicándose al prompt.

## Módulos de datos por curso

- `src/app/planificador/data/cursos/index.ts` registra los PAT por curso.
- `primero.ts`, `segundo.ts`, `tercero.ts`, `cuarto.ts`, `quinto.ts` y `sexto.ts` mantienen separados los datos de cada curso.
- `quinto.ts` contiene los datos curriculares precargados actuales; los demás módulos están vacíos hasta que se incorporen sus PAT.
- `src/app/planificador/data/pat.types.ts` define el tipo compartido por trimestre. `pat.data.ts` conserva indicadores y metadatos comunes.
- Los PAT cargados desde la interfaz se guardan en el navegador; para compartirlos entre dispositivos, usar el respaldo del proyecto o la sincronización disponible.

## Flujo de uso

1. Abrir https://daniel-494847.github.io/planificador/ e iniciar sesión.
2. Elegir el curso, el paralelo y luego el trimestre.
3. Si no aparecen contenidos, cargar el PAT del curso con **Cargar PAT (CSV)**.
4. Usar las columnas `Trimestre;Área;Curso;Paralelo;Tema;Semana`. Se puede cargar un archivo con uno o varios trimestres; el curso del archivo debe corresponder al seleccionado.
5. Marcar los temas deseados o agregar temas personalizados. La selección se conserva al cambiar de curso o trimestre.
6. Generar el PDC y revisar el resultado. Gemini puede mejorar el contenido si está configurado.
7. Descargar el PDC como Word o imprimirlo como PDF. **Descargar PAT (CSV)** exporta los contenidos del curso seleccionado para sus trimestres.

El importador de plan anual existente también acepta `.docx`, `.pdf`, `.txt`, `.md` y `.csv`; sus temas se agregan como contenidos personalizados.

## Generación del PDC

- El alcance actual de generación es Primaria Comunitaria Vocacional.
- Mantener los datos del curso y los temas elegidos. No completar contenidos PAT ausentes con información inventada.
- La salida se puede revisar en pantalla, descargar como `.docx` o imprimir/guardar como PDF.

## Desarrollo y publicación

- Ejecutar `npm ci` para instalar dependencias y `npm run build` para validar la compilación de producción.
- `main` contiene el código fuente Angular. GitHub Pages publica archivos estáticos desde la rama `gh-pages`.
- Para compilar la publicación del proyecto, usar `npm run build -- --base-href ./`; luego publicar el contenido de `dist/planificador/browser` en la raíz de `gh-pages`, incluida la copia `404.html` usada para rutas de la SPA.
- No publicar el código fuente sin compilar en `gh-pages`. El despliegue de Pages se activa al actualizar esa rama.

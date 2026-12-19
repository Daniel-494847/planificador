# Mejoras y estado actual del Generador de PDC

## Resumen

El proyecto actual es una aplicación web Angular standalone para elaborar Planes de Desarrollo Curricular de Primaria en Bolivia. Usa Bootstrap 5 para la interfaz y se publica como sitio estático en GitHub Pages. No tiene backend Flask.

## Mejoras implementadas

### Rendimiento

- Las páginas de inicio de sesión y planificación se cargan bajo demanda mediante rutas diferidas.
- La API de Firestore se importa dinámicamente cuando se usa, en lugar de incluirse completa en la carga inicial.
- Se retiró el JavaScript global de Bootstrap; se mantiene su CSS.
- La última compilación de producción reportó **607,23 kB sin comprimir y 127,46 kB estimados de transferencia inicial**. Los módulos de páginas y funcionalidades diferidas se cargan aparte.

### Cursos y contenidos PAT

- El formulario ofrece Primero a Sexto de Primaria, con campo de paralelo separado. El curso se selecciona antes del trimestre.
- Los datos curriculares están separados en `src/app/planificador/data/cursos/`, con un módulo por grado y un índice común.
- Quinto conserva los temas PAT precargados. Los módulos de Primero, Segundo, Tercero, Cuarto y Sexto están preparados, pero aún no contienen PAT oficial.
- Los controles específicos para cargar y descargar PAT en CSV fueron retirados. Los contenidos curriculares se mantienen en módulos separados por curso; los PAT guardados anteriormente pueden seguir en el almacenamiento local por compatibilidad.
- Los temas personalizados y las selecciones se conservan por curso y trimestre.
- La generación organiza el contenido seleccionado en cuatro semanas.

### Guardado, importación y exportación

- El estado del formulario, los PAT y las selecciones se guardan en `localStorage`; también se puede exportar e importar un respaldo JSON del proyecto.
- El importador de planes anuales admite `.docx`, `.pdf`, `.txt`, `.md` y `.csv`; muestra los temas agrupados por trimestre y área, e ignora los datos referenciales.
- El PDC generado se puede exportar a Word (`.docx`) o imprimir/guardar como PDF desde el navegador.
- El botón principal genera el PDC directamente con Gemini o Firebase AI; no muestra primero un borrador local ni sustituye un error de IA por una salida local. Los datos personales e institucionales se completan localmente.
- Se ocultó el bloque visual de aprendizaje continuo, pero las reglas guardadas pueden seguir usándose internamente.
- Se creó `doc/SKILL.md` como configuración portable del sistema para crear o revisar PDC con distintas IA.

## Límites actuales y trabajo pendiente

1. **Completar los PAT:** incorporar los contenidos oficiales de cada curso y trimestre en sus módulos. No completar contenidos curriculares con datos inventados.
2. **Alcance educativo:** Inicial y Secundaria no están implementados; el alcance actual es Primaria de Primero a Sexto.
3. **Sincronización en la nube:** la persistencia local es la que se carga al iniciar. El servicio de Firestore permite guardar al generar un PDC, pero la lectura desde la nube existe sin estar conectada al flujo inicial; no asumir sincronización automática entre dispositivos.
4. **Configuración de producción:** `src/app/app.config.ts` aún configura App Check con token de depuración y una clave reCAPTCHA de ejemplo. Revisar esta configuración antes de depender de App Check en producción.
5. **Pruebas automatizadas:** `package.json` no define un script de pruebas. La compilación de producción es la validación automatizada disponible.
6. **Periodos por semana:** el skill portable usa cinco como valor predeterminado, mientras el generador web toma la cantidad de metadatos por área. Alinear ambos criterios si se requiere que produzcan documentos idénticos.

## Próximos pasos recomendados

- Cargar y revisar los PAT oficiales de los cursos pendientes.
- Conectar y probar explícitamente la lectura de Firestore, y definir cómo resolver diferencias entre el estado local y el de la nube.
- Añadir pruebas focalizadas para la importación CSV, la persistencia por curso/trimestre y la compatibilidad con respaldos anteriores.
- Sustituir la configuración de App Check de desarrollo por la configuración real de producción.

## Desarrollo y publicación

- Compilar: `npm run build`.
- Para GitHub Pages, compilar con `npm run build -- --base-href ./` y publicar el contenido de `dist/planificador/browser` en la rama `gh-pages`.
- Sitio publicado: https://daniel-494847.github.io/planificador/

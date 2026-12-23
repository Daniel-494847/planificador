# Skill portable: Planificador de PDC

Este paquete contiene instrucciones y una ficha reutilizable para crear, adaptar
o revisar Planes de Desarrollo Curricular (PDC) para Bolivia. No requiere
Angular, Gemini, conexión a una aplicación específica ni dependencias externas.
No incluye PAT, contenidos curriculares, programas oficiales ni bancos de temas:
el usuario debe proporcionar los contenidos para cada planificación.

## Archivos

- `SKILL.md`: instrucciones completas para la IA, incluida la regla de etiquetas
  **semana 1**, **semana 2**, **semana 3** y **semana 4** en minúsculas y negrita.
- `PLANTILLA_SOLICITUD.md`: ficha que el docente puede completar para solicitar
  un PDC.

## Uso con otras IAs

1. Si la IA admite skills o instrucciones por carpeta, importa esta carpeta y
   selecciona `SKILL.md` como archivo de instrucciones.
2. Si no admite ese formato, copia el contenido de `SKILL.md` en sus
   instrucciones personalizadas o de sistema.
3. Completa `PLANTILLA_SOLICITUD.md` y pega los contenidos por área o adjunta un
   PAT, programa o plantilla legible que los contenga.

Si no proporcionas contenidos para un área, la IA debe detenerse y pedirlos; no
debe completar el PDC con contenidos inventados, típicos o recordados por el
modelo. La IA debe tratar los documentos proporcionados por el docente como
fuente curricular prioritaria y señalar los datos que no pueda verificar.
Si adjuntas una plantilla o PDC de ejemplo, su estructura y formato prevalecen
y deben conservarse.

# Skill: Planificador de PDC

La versión portable e independiente para usar con otras IAs está en
[skills/planificador-pdc/](../skills/planificador-pdc/README.md).

- [Instrucciones completas (SKILL.md)](../skills/planificador-pdc/SKILL.md)
- [Ficha reutilizable para solicitar un PDC](../skills/planificador-pdc/PLANTILLA_SOLICITUD.md)

## Notas de la aplicación de este proyecto

- La aplicación genera PDC para Primaria Comunitaria Vocacional, con cursos de
  Primero a Sexto. Inicial y Secundaria aún no están implementados en la app.
- Quinto tiene contenidos PAT precargados; los demás cursos requieren incorporar
  sus contenidos oficiales en los módulos de datos correspondientes.
- La app genera cuatro semanas, exporta a `.docx` e imprime/guarda como PDF.
- Los PAT importados con versiones anteriores pueden seguir presentes en el
  almacenamiento local por compatibilidad.
- El importador admite `.docx`, `.pdf`, `.txt`, `.md` y `.csv`.
- El contenido curricular proporcionado por el docente prevalece. No se deben
  inventar los PAT que no estén cargados.
- Los periodos de la app se toman de metadatos por área y pueden diferir del
  valor predeterminado del skill portable. Sigue la plantilla oficial o la
  instrucción explícita del usuario.

# Mejora y Simplificación del Generador de PDC

## Análisis Actual

El proyecto es un generador de Planes de Desarrollo Curricular para educación primaria en Bolivia con:
- 7 archivos JavaScript + backend Flask opcional
- 12 áreas curriculares con clasificación léxica
- Asistente IA opcional con múltiples proveedores
- Exportación personalizada a .docx (ZIP+OOXML)
- Importación de planes anuales (.docx, .pdf, .txt, .md, .csv)
- Persistencia en localStorage con versionado
- Autenticación Google/Firebase

## Oportunidades de Simplificación

### 1. Consolidar JS (7 archivos → 3 archivos)
- Consolidar lógica en `app.min.js`, `data.min.js`, `ui.min.js`
- Reducir peticiones HTTP y código duplicado

### 2. Simplificar sistema IA
- Mantener solo un proveedor (Google Gemini ya está integrado)
- Opcionalmente eliminar el asistente IA para versión más simple
- Reducir ~10KB de código y configuración compleja

### 3. Simplificar exportación .docx
- Opción A: Usar librería CDN (sheetjs)
- Opción B: Generar HTML simple, sugerir "Guard como HTML"
- Opción C: Mantener actual pero en función más simple
- Beneficio: Código mucho más simple, cero dependencias (Opción B)

### 4. Consolidar definiciones de áreas
- Definir áreas en un solo lugar (data.js cliente)
- Eliminar duplicados: `AREAS_KEYWORDS` en backend, `AREAS_META` en cliente
- Mantener consistencia sin tocar backend al actualizar áreas

### 5. Simplificar importación
- Solo .csv y .txt simples (eliminar .docx, .pdf parsing complejo)
- Plantilla CSV descargable en lugar de documentos Word
- Beneficio: ~30% menos código, menos errores de parsing

### 6. Simplificar persistencia localStorage
- Funciones básicas guardar/cargar solo
- Eliminar sincronización con API remota (backend opcional)
- Guardado automático cada 300ms en lugar de diferido complejo
- Beneficio: Código más limpio, menos probabilidades de pérdida de datos

### 7. Simplificar autenticación
- Modo "invitado" por defecto (la app ya funciona sin cuenta)
- Autenticación opcional o proveedor único
- Beneficio: "Funciona de inmediato", menor configuración

## Plan de Implementación

### Fase 1 (1-2 días): Versión Simplificada Rápida
- Consolidar JS a 3 archivos
- Eliminar/simplificar asistente IA
- Simplificar exportación a HTML
- Solo .csv y .txt para importación
- Unificar definiciones de áreas

### Fase 2 (3-4 días): Versión Minimalista
- Modo invitado por defecto
- Reducir áreas de 12 a 6 principales
- Persistencia simple en localStorage
- UI más directa

### Fase 3 (1 semana): Versión Core
- Funcionalidades esenciales solo
- Configurar PDC, seleccionar áreas, generar, exportar simple, importar CSV
- Guardado automático

## Beneficios Esperados

| | Actual | Simplificado | Mejora |
|---|---|---|---|
| Archivos JS | 7 + auth | 3 | -57% |
| Código JS | ~221KB | ~80KB | -64% |
| Formatos importación | 5 | 2 | -60% |
| Endpoints backend | 15+ | 3-4 | -75% |
| Configuración IA | Compleja | Opcional/simple | -80% |
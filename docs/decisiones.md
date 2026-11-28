# Análisis y decisiones

## Análisis del HTML original (`legacy/evaluacion_usabilidad_mercado_libre.html`)

**Funcionalidades conservadas:** indicadores generales, protocolo (objetivo, perfil,
tareas, reglas de medición, guion del moderador), registro de intentos con los cuatro
resultados, tabla y gráficas de resultados, control de participantes U01–U05,
exportación a PDF (impresión), JSON y CSV, y persistencia en `localStorage`.

**Problemas corregidos en la nueva versión:**

1. Duplicados participante + tarea solo advertidos con `confirm()`; se podían superar 25 intentos.
2. Sin edición de intentos (solo borrado).
3. Exportación JSON sin importación; además con BOM, que puede impedir volver a leerla.
4. Sin validación de coherencia (éxito sin ayuda con ayudas registradas, tiempo > límite).
5. Tiempo promedio mezclaba éxitos con fallos/abandonos.
6. Gráficas dibujadas solo al abrir la pestaña (vacías al imprimir) y no adaptables.
7. Entrevista final con 3 preguntas y sin guardar respuestas.
8. Participantes sin perfil, experiencia, fecha ni observaciones.
9. Sin informe final estructurado.

## Decisiones del responsable del proyecto (27/11/2026)

| Tema | Decisión |
|---|---|
| T1 – Devolver | Maqueta local de "Mis compras", visualmente similar a Mercado Libre, con compras ficticias. Permite identificar el botón Devolver pero **no** inicia devoluciones reales. |
| T4 – Legibilidad | El participante consulta la información con el navegador al **100 % de zoom**; no debe necesitar agrandar el texto. Se evalúa si la interfaz permite leer fácilmente vendedor, envío y condiciones de devolución. |
| Dependencias | Autorizado `npm install` de React, Tailwind CSS, Recharts y dependencias necesarias, sin modificar configuraciones ajenas al proyecto. |

## Decisiones de la Fase 4 (27/11/2026)

**Del responsable:** todas las tareas se realizan en **maquetas locales** con diseño inspirado en
Mercado Libre, interactivas, iguales para los cinco participantes, conectadas al registro y sin
cuentas ni operaciones reales. Se conservan las cinco mejoras del documento
*“5 Mejoras de Mercado Libre”* (auditoría heurística del 06/11/2026):

| Tarea | Mejora | Hallazgo | Cómo se implementó en la maqueta |
|---|---|---|---|
| T1 | 1. Botón “Devolver” visible en Mis compras | H-02 | Botón junto a cada compra con el plazo y “quedan N días”; desactivado y explicado si venció. Devolución en 1 clic; la pantalla de motivo no permite continuar. |
| T2 | 2. Precio total como dato principal | H-05 | Recuadro “Total: $439 (envío incluido)”; precio anterior, % OFF y mensualidades en nivel secundario; costo real si el envío no es gratis; pantalla de pago simulada con el mismo total. |
| T3 | 3. Distinguir resultados patrocinados | H-01 | Fondo y borde morado + etiqueta “Patrocinado” grande (blanco sobre #6B2FBF, 9:1) arriba de la tarjeta; mismo tratamiento en cuadrícula y lista. |
| T4 | 4. Legibilidad del texto secundario | H-04 | Texto secundario #595959 (7:1), ningún texto < 14 px en la ficha y bloque “Información de compra” (vendedor, envío, devolución). |
| T5 | 5. Avisos que no bloquean | H-03 | Un aviso a la vez (cookies → ubicación); ubicación desde espacio fijo del encabezado; “No volver a mostrar”; promoción en espacio fijo. Los avisos ocupan su propio espacio: nunca cubren filtros ni resultados. |

**Ajustes respecto a las capturas del documento** (para que la maqueta sea coherente y medible):

- **Fecha simulada fija: 24/11/2026.** En las capturas, “quedan 7 días” y “quedan 3 días” no coincidían
  con las fechas de recepción. Con una fecha fija, todos los participantes ven los mismos plazos.
  El plazo del Redmi Watch 5 pasó del 24 al 26 de nov. para que siga siendo devolvible (quedan 2 días).
- **T3 tiene 4 patrocinados**: los 3 de la captura más uno en la 7.ª posición. Así se comprueba que
  el tratamiento se reconoce también dentro del listado y no solo en la primera fila.
- **Mejora 4, verificación estricta (7:1 en toda la ficha):** el azul de los botones de la ficha se
  oscureció a #1A4FA0 y los verdes de texto a #005C33, porque el azul (#3483FA) y el verde (#00A650)
  originales con texto blanco no llegan a 7:1. El fondo del botón secundario se aclaró a #F0F5FE
  (con #E3EDFE medía 6.67:1). Verificado con pruebas automáticas.
- **Instrucciones sin pistas:** la de T2 evita la palabra “total” y la de T3 dice “anuncios pagados”
  en lugar de “patrocinados”, para no repetir las etiquetas de la interfaz.

**Medición:** la maqueta se abre en otra pestaña para el participante. El tiempo se mide en esa
pestaña, desde “Comenzar” hasta “Terminé”, “No puedo continuar” o la detención por el moderador.
La maqueta registra cada clic y sugiere errores (por ejemplo, devolver otra compra o hacer clic en
la promoción) y el objetivo cuando es detectable (T1 y T5). En T4 registra los cambios de zoom.
El participante escribe su respuesta y su satisfacción. **El moderador decide siempre el resultado
final**; la aplicación solo sugiere.

## Decisiones de la Fase 5 (27/11/2026)

- **Un intento por participante y tarea** (25 como máximo). Un duplicado nuevo se rechaza; los
  heredados de datos migrados o importados se señalan para que el moderador conserve uno.
- **Errores y advertencias.** Los errores bloquean el guardado: falta un dato, número negativo o
  con decimales, satisfacción fuera de 1–5, fecha inválida o duplicado. Las advertencias se muestran
  pero permiten guardar, porque el moderador puede tener contexto: “Éxito sin ayuda” con ayudas,
  “Éxito con asistencia” sin ayudas, éxito que superó el límite, tiempo 0 o desmedido, fecha futura,
  participante sin consentimiento. “Sin satisfacción” se avisa, pero no cuenta como inconsistencia,
  porque el participante puede no responder.
- **Origen y evidencia.** Cada intento guarda su origen (sesión, captura manual o HTML original).
  Los de sesión guardan además la respuesta escrita y los eventos de la maqueta. Editar solo cambia
  los campos del formulario: la evidencia nunca se modifica.
- **Eliminar** pide confirmación y ofrece “Deshacer”, que restaura el registro idéntico.
- **Métricas** (`src/lib/metrics.ts`): tasa de éxito = (sin ayuda + con asistencia) / intentos;
  también se muestra la tasa sin ayuda. Tiempo promedio de todos los intentos y de los éxitos.
  La satisfacción promedio solo considera respuestas registradas. Si no hay datos se muestra “—”,
  nunca 0. Todo se calcula en vivo, así que el panel siempre coincide con el registro.
- **CSV** con BOM para Excel y protección contra fórmulas (`=`, `+`, `-`, `@`); **JSON** sin BOM y con
  un resumen. Al leer de nuevo los intentos exportados no se pierde ningún dato (verificado).

## Decisiones de la Fase 6 (27/11/2026)

**Del responsable:** “Sin satisfacción registrada” es un aviso informativo, no una inconsistencia.
La satisfacción no es obligatoria, para respetar la decisión del participante de no responder.
No se asignan valores automáticos ni predeterminados, las respuestas faltantes se excluyen del
promedio, y se muestran las respuestas recibidas y las que quedaron sin responder (en el panel,
en las estadísticas por tarea y por participante, y en el informe final de la fase 8).

**Orden de fases:** a petición del responsable, las Estadísticas (módulo 6) se hicieron antes que
la Entrevista final (módulo 5), que pasa a la fase 7.

**Gráficas:**
- Hechas en HTML/CSS con React, sin Recharts, para controlar las marcas, el teclado y las pruebas.
  Recharts se desinstaló en la fase 7 (no tenía importaciones; el tamaño del paquete no cambió).
- Formas elegidas: barra segmentada para la distribución de resultados (parte de un todo),
  barras horizontales para tiempos (con marcas de objetivo y límite), barras agrupadas para
  errores y ayudas (misma escala), puntos en escala 1–5 para la satisfacción, y matriz
  participante × tarea para comparar. Sin pasteles ni gráficas de doble eje.
- Cada gráfica tiene una vista de tabla equivalente, leyenda cuando hay dos o más series y
  descripción de cada marca al pasar el cursor o con el teclado (Tab).
- **Paleta de resultados validada** (`validate_palette.js --mode light --surface #ffffff`):
  azul #2a78d6 sin ayuda, aqua #1baf7a con asistencia, rojo #e34948 fallo, amarillo #eda100
  abandono. Pasa luminosidad, croma y visión normal (ΔE ≥ 20.8). Aqua↔rojo da 6.9 para
  daltonismo (franja de advertencia), así que se compensa con separación de 2 px, número dentro de
  cada bloque, leyenda y tabla. Se descartaron azul claro (croma insuficiente) y rojo junto a
  naranja (ΔE 5.6).
- Con menos de 25 intentos se muestra el aviso “Datos parciales”. Sin intentos no se dibuja nada.

## Decisiones de la Fase 7 (27/11/2026)

- **Temas recurrentes por codificación del evaluador, no por palabras clave.** Detectar temas
  automáticamente en el texto interpretaría mal frases como “no me costó nada” y atribuiría al
  participante opiniones que no dio. El evaluador etiqueta cada comentario con un tema del catálogo
  (las 5 mejoras más navegación, búsqueda, diseño, confianza y “Otro”), lo marca como positivo o
  problema y puede copiar la cita. La aplicación solo agrupa: un tema es **recurrente** si lo
  mencionan 2 o más participantes. Las entrevistas sin codificar se señalan en el resumen.
- **Una entrevista por participante.** Para corregirla se edita. El participante no cambia al editar.
- **Satisfacción de la entrevista** con la misma política que la de las tareas: “Sin responder” por
  defecto, sin valores asignados y excluida del promedio. Se muestra junto al promedio en tareas
  para compararlas.
- **Una entrevista debe tener al menos una respuesta** (o la satisfacción). Se avisa, sin bloquear,
  si el participante no tiene consentimiento o no ha terminado sus tareas.

## Decisiones de la Fase 8 (27/11/2026)

- **Qué escribe la app y qué escribe el equipo.** La app genera a partir de los datos registrados:
  cifras, tablas, gráficas, perfiles, tareas, citas y “hallazgos basados en los datos” (afirmaciones
  verificables, como la tarea con menor tasa de éxito). También genera el texto descriptivo del
  protocolo (introducción, objetivos, metodología), que no contiene resultados. Las
  **conclusiones, recomendaciones y la valoración de cada mejora** las redacta el equipo; si faltan,
  el informe muestra “Pendiente de redactar” en lugar de inventarlas.
- **Preliminar o definitiva.** Es definitiva solo con 25 intentos, 5 entrevistas, autores,
  conclusiones, recomendaciones y las 5 valoraciones. Si no, la portada dice “Versión preliminar:
  resultados parciales” y enumera lo pendiente. Las inconsistencias, las entrevistas sin codificar y
  la satisfacción no disponible se mencionan como avisos.
- **Datos no disponibles.** La satisfacción faltante aparece como “N/D” con el conteo de respondidas
  y no disponibles en cada tabla. En el JSON es `null`. Las respuestas vacías de la entrevista
  aparecen como “No disponible”.
- **Análisis de mejoras.** Cada mejora muestra el problema, la propuesta y el criterio de
  verificación del documento de mejoras, los resultados de su tarea, los temas de entrevista
  vinculados y la valoración del equipo.
- **PDF con el motor de impresión del navegador** (`window.print()` → “Guardar como PDF”). Así el
  texto se puede seleccionar y buscar, y las gráficas salen vectoriales. Las librerías que
  convierten la página en imagen dan PDF borrosos e inaccesibles. Hay estilos de impresión A4 con
  números de página, colores exactos, tablas y figuras que no se cortan y encabezados repetidos.
- **Verificación con `pdfjs-dist`** (dependencia solo de desarrollo, con `scripts/pdf-pages.mjs`)
  para dibujar cada página como imagen y extraer su texto, porque el sistema no tiene `pdftoppm`.

## Decisiones de la Fase 9 (27/11/2026)

- **Respaldo = estudio completo** en un archivo JSON con tipo, versión y resumen. Restaurar
  **reemplaza** los datos; no se mezclan, porque una mezcla podría crear duplicados o
  combinaciones inconsistentes. Siempre hay vista previa, confirmación, copia de seguridad
  automática y “Deshacer”.
- **Formatos aceptados al restaurar:** respaldo de la app, estudio interno y exportación JSON del
  HTML original. Las exportaciones parciales (resultados, entrevistas, informe) se rechazan
  explicando por qué.
- **Borrar todo** para empezar las pruebas reales después de practicar: exige escribir BORRAR y
  descarga un respaldo antes.
- **Accesibilidad sobre fidelidad de color.** El azul de marca `#3483FA` no cumple WCAG AA con
  texto blanco (3.6:1). Se usa `#2968C8` (el azul de *hover* de Mercado Libre, 5.4:1) en toda la
  aplicación y en los botones de las maquetas. Es un cambio de tono que no altera ninguna de las
  cinco mejoras evaluadas, y se hizo antes de cualquier sesión real, así que todos los
  participantes ven la misma interfaz.
- **Herramientas de verificación** como dependencias de desarrollo (no llegan a la app compilada):
  `puppeteer-core` (E2E con el Chrome instalado), `pdfjs-dist` (inspección del PDF) y `axe-core`
  (auditoría WCAG).

## Decisiones técnicas

- **Vite + React 18 + TypeScript + Tailwind 3**; gráficas propias en HTML/CSS; pruebas con Vitest +
  Testing Library y prueba E2E con puppeteer-core. (Recharts se instaló al inicio y se retiró en la
  fase 7 por no usarse.)
- **HashRouter** y `base: './'` para funcionar desde cualquier subcarpeta de Laragon sin configurar Apache.
- **Un solo objeto `Study` versionado** (`schemaVersion`) en `localStorage`.
- **Regla de unicidad** participante + tarea aplicada en el reducer (no solo en la interfaz).
- **El título interno de cada tarea puede revelar la solución**; la vista del participante solo
  muestra escenario e instrucción neutra.
- **T5** requiere ventana de incógnito o navegador limpio por participante (los avisos solo aparecen en la primera visita).
- **T2**: el moderador anota el total mostrado ese día, porque el precio real cambia.

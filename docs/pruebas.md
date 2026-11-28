# Registro de pruebas por fase

Todas las pruebas automatizadas usan **datos ficticios** definidos en `tests/` y un
almacenamiento en memoria; nunca escriben en los datos reales del navegador.

Reproducir: `npm test` y `npm run build`. Prueba en Chrome real: `npm run preview` y, en otra
terminal, `npm run e2e` (usa un perfil temporal de Chrome que se borra al terminar).

## Resumen final (27/11/2026)

| Verificación | Resultado |
|---|---|
| `npm run typecheck` | Sin errores |
| `npm test` | **193/193** pruebas superadas (16 archivos) |
| `npm run e2e` (Chrome real) | **104/104** verificaciones superadas |
| `npm run a11y` (axe-core, WCAG 2.1 A/AA) | **0 infracciones** en 15 pantallas y 3 estados con diálogo |
| PDF del informe | 20 páginas A4, sin tablas ni figuras cortadas |
| Publicación en subcarpeta (como Laragon) | Funciona desde `/Proyecto_Usabilidad/dist/` sin errores de consola ni 404 |

## Fase 9 – Respaldo, restauración y revisión final (27/11/2026) ✅

**Respaldo** (`tests/backup.test.tsx`, 18 pruebas, y E2E con archivos reales):

| Comprobación | Resultado |
|---|---|
| Respaldo → restaurar | Datos idénticos, comprobados en Chrome comparando el `localStorage` antes y después |
| Exportación JSON del HTML original (con BOM) | Se importa; los intentos no válidos se omiten y se informan |
| Exportaciones de resultados, entrevistas o informe | Rechazadas con mensaje claro (no son respaldos completos) |
| JSON inválido, otra versión de formato, archivo > 5 MB | Rechazados sin cambiar los datos |
| Vista previa antes de restaurar | Compara datos actuales y del respaldo; exige confirmación |
| Copia de seguridad y “Deshacer” | Al restaurar y al borrar |
| Borrar todo | Exige escribir BORRAR y descarga antes un respaldo |
| Aviso de respaldo | “Aún no has descargado…”, “Al día” o “Hay cambios posteriores…” |
| Copias de datos dañados (fase 3) | Se listan y se pueden descargar |

**Revisión final:**

- **Auditoría de accesibilidad (axe-core).** La primera ejecución encontró problemas de contraste en
  todas las pantallas:
  - azul de marca `#3483FA` con texto blanco (3.6:1);
  - gris `#737373` sobre el fondo gris de la página (4.0:1);
  - números blancos sobre los bloques aqua y rojo de las gráficas;
  - además, 7 imágenes SVG decorativas sin texto alternativo.

  Se corrigieron así: azul `#2968C8` (5.4:1), gris `#595959` (6.0:1), texto casi negro sobre aqua,
  rojo y amarillo (azul de “sin ayuda” `#256abf`, 5.4:1, con la paleta revalidada) y SVG
  decorativos ocultos a lectores de pantalla. Resultado: 0 infracciones.
- **Nombres de archivo de respaldo con segundos.** El respaldo manual y el automático de antes de
  borrar tenían el mismo nombre dentro del mismo minuto y el segundo sobrescribía al primero; lo
  detectó la prueba E2E.
- **Mensaje con errata** (“exportación de de…”) en la detección de archivos que no son respaldos.
- **Ícono de la aplicación.** Su ausencia provocaba un 404 de `favicon.ico` al servir la app desde
  la subcarpeta.
- Se eliminó la página provisional `Placeholder`, que ya no se usaba.
- Pantallas revisadas a 390 px sin desbordamiento horizontal: las 9 del moderador, el índice de
  maquetas y las 5 maquetas.

## Fase 8 – Informe final (27/11/2026) ✅

| Verificación | Resultado |
|---|---|
| `tsc -b` | Sin errores |
| `vitest run` | 175/175 pruebas superadas (15 archivos; 14 nuevas en `tests/report.test.tsx`) |
| `npm run e2e` (Chrome real) | 88/88 verificaciones superadas (15 nuevas del informe y el PDF) |
| PDF definitivo (25 intentos y 5 entrevistas ficticios, contexto aislado) | 20 páginas A4, revisadas página por página como imagen |
| PDF preliminar (datos parciales de la prueba) | 19 páginas, portada “Versión preliminar” revisada |

**Verificación del PDF** (`scripts/pdf-pages.mjs`, con pdf.js dentro de Chrome): número de páginas;
“Página N de M” en todas salvo la portada; portada con proyecto, materia, fecha y estado; las 14
secciones presentes; **ninguna tabla ni figura cortada** (la última fila de cada tabla y figura está
en la misma página que su título); sin formulario, botones ni menú de la aplicación.

**Errores encontrados y corregidos:**

- La Tabla 9 de la entrevista se cortaba entre dos páginas. Ahora cada tabla se mantiene entera;
  la verificación automática lo detectó en la versión anterior y pasa en la nueva.
- “100 %” se partía en dos líneas en columnas estrechas: las cifras ya no se ajustan de línea.
- El informe decía que cada figura incluía su tabla de datos, pero las Figuras 3, 4 y 6 no la
  tenían. Ahora sí, con una prueba que lo exige.
- La primera columna de las tablas de la entrevista cambiaba de ancho: ahora es fija.
- Los párrafos de las conclusiones salían sin separación.
- En la prueba E2E, emular la vista de pantalla antes de `page.pdf()` imprimía la interfaz. Era un
  error de la prueba; ahora se verifica además que el PDF nunca incluya la interfaz.

## Fase 7 – Limpieza de Recharts y Entrevista final (27/11/2026) ✅

**Limpieza de Recharts:** no había importaciones en `src`, `tests` ni `scripts` (solo en
`package.json`, `package-lock.json` y la documentación). `npm uninstall recharts` quitó 35 paquetes.
Después pasaron 135/135 pruebas y 59/59 verificaciones E2E, incluidas las 7 de gráficas. El
tamaño del paquete compilado no cambió (330 kB), lo que confirma que nunca se usaba.

| Verificación | Resultado |
|---|---|
| `tsc -b` | Sin errores |
| `vitest run` | 161/161 pruebas superadas (14 archivos; 26 nuevas) |
| `npm run e2e` (Chrome real) | 73/73 verificaciones superadas (14 nuevas de entrevista) |
| Capturas (formulario, resumen, móvil 390 px) | Revisadas |

**Requisitos y dónde se verifican** (`tests/interviews.test.ts`, `tests/interviewsPage.test.tsx`, E2E):

| Requisito | Verificación |
|---|---|
| Respuestas individuales U01–U05, relacionadas con su participante | Una entrevista por participante; al editar no se puede cambiar el participante |
| Las 5 preguntas | Formulario y exportación JSON (`preguntas`) |
| Guardar, editar, eliminar | Edición conserva respuestas, temas y fecha de creación; eliminación con confirmación y “Deshacer” idéntico |
| Respuestas individuales y resumen general | Pestañas “Respuestas por participante” y “Resumen general” (temas, satisfacción, respuestas por pregunta) |
| Problemas recurrentes y comentarios positivos | Recurrente = 2 o más participantes; un participante cuenta una vez por tema; “Otro” se agrupa por nombre; citas como evidencia |
| No inventar ni completar | Vacías → “Sin respuesta”; satisfacción sin preseleccionar; faltantes fuera del promedio; entrevista vacía bloqueada |
| Exportar JSON y CSV | Archivos reales descargados en Chrome y leídos de vuelta |
| Persistencia | Recarga en Chrome y lectura de vuelta (`normalizeStudy`) sin pérdidas |
| Diseño y accesibilidad | Mismos componentes; pestañas ARIA; etiquetas únicas; formulario cabe a 390 px |

**Errores encontrados y corregidos:** el elemento de la lista y su selector compartían la
etiqueta accesible “Tema 1”, que era ambigua para lectores de pantalla. En la prueba E2E, `trim()`
borraba el BOM antes de comprobarlo; era un error de la prueba, no de la aplicación.

## Fase 6 – Estadísticas y gráficas (27/11/2026) ✅

| Verificación | Resultado |
|---|---|
| `tsc -b` | Sin errores |
| `vitest run` | 135/135 pruebas superadas (12 archivos) |
| `npm run e2e` (Chrome real) | 59/59 verificaciones superadas (7 nuevas de esta fase) |
| Paleta de resultados | Validada con `validate_palette.js` (ver docs/decisiones.md) |
| Capturas con 25 intentos ficticios (contexto aislado del navegador) | Revisadas en 1366 px y 390 px |

**Pruebas** (`tests/statistics.test.tsx`, con valores esperados calculados a mano):
sin intentos no hay gráficas ni cifras; indicadores generales; aviso de datos parciales; promedio
de satisfacción sin las respuestas faltantes y conteo de respondidas / sin responder; bloques
proporcionales con descripción accesible; barras de tiempo en la misma escala con marcas de
objetivo y límite; vista de tabla equivalente; matriz de participantes; las estadísticas cambian al
editar y eliminar en el registro; escala de ejes (`niceScale`).

**Errores encontrados y corregidos:**

- Las marcas de objetivo y límite no se veían: el componente `Mark` añadía `relative`, que en
  Tailwind anula a `absolute`. Hay una prueba de regresión.
- En móvil, la matriz de participantes (tabla de 760 px) ensanchaba la cuadrícula y tres
  tarjetas salían de la columna. Se añadió `min-w-0` y una verificación E2E que mide el ancho de
  cada tarjeta. Se comprobó que esa verificación fallaba con la compilación anterior.
- Una expectativa de prueba estaba mal calculada a mano (errores de T1). Se corrigió la prueba;
  la aplicación estaba bien.

## Fase 5 – Registro de resultados (27/11/2026) ✅

| Verificación | Resultado |
|---|---|
| `tsc -b` | Sin errores |
| `vitest run` | 122/122 pruebas superadas (11 archivos) |
| `npm run e2e` (Chrome real) | 52/52 verificaciones superadas (17 nuevas de esta fase) |
| Capturas del registro y de la captura manual | Revisadas |

**Comprobaciones pedidas:**

| Requisito | Dónde se verifica |
|---|---|
| Registro automático desde la sesión (con origen y evidencia) | `session.test.tsx`, `results.test.tsx`, E2E “Registro: el intento de la sesión aparece…” |
| Captura manual (papel), incl. celda pendiente precargada | `results.test.tsx`, E2E “Captura manual…” |
| Datos incompletos bloquean el guardado | `validation.test.ts` (20 casos), `results.test.tsx`, E2E |
| Inconsistencias: éxito sin ayuda con ayudas, tiempo negativo/vacío/decimal, satisfacción fuera de 1–5, duplicados (nuevos y heredados), fecha futura o inválida, éxito que supera el límite, sin consentimiento | `validation.test.ts`, `results.test.tsx` |
| Edición sin perder comentarios, origen ni evidencia | `results.test.tsx`, E2E “Edición…” |
| Eliminación con confirmación + deshacer idéntico | `results.test.tsx`, E2E “Eliminación…” |
| Pendientes claramente visibles (matriz 5×5, tabla de 25 filas, filtro) | `results.test.tsx` |
| Filtros por participante, tarea y resultado | `results.test.tsx` |
| Exportación CSV y JSON (archivos reales descargados) | `export.test.ts`, E2E “Exportación…” |
| Estadísticas sincronizadas (panel tras capturar, editar y eliminar) | `results.test.tsx`, E2E “Panel sincronizado…” |
| Persistencia al recargar | `results.test.tsx`, E2E “Tras recargar…” |

**Errores encontrados y corregidos en esta fase:**

- La fecha predeterminada de la consola usaba la hora UTC: en México, después de las 18:00 proponía
  la fecha del día siguiente. Ahora usa la fecha local (`todayIso`).
- La consola de sesión tenía su propia validación, más débil. Ahora usa la misma que la captura
  manual y muestra las mismas advertencias antes de guardar.

## Fase 4 – Participantes, tareas, maquetas y consola de sesión (27/11/2026) ✅

| Verificación | Resultado |
|---|---|
| `tsc -b` | Sin errores |
| `vitest run` | 79/79 pruebas superadas (7 archivos) |
| `npm run e2e` (Chrome real, dos pestañas) | 35/35 verificaciones superadas |
| Capturas en escritorio (1366 px) y móvil (390 px) | Revisadas: T1, T2, T3, T5, Tareas, Sesión, Participantes |

**Pruebas automatizadas por tarea** (`tests/mockups.test.tsx`):

- **T1:** “Devolver” visible y activo en 3 compras, con plazo y “quedan 6 días”; desactivado y
  explicado en la compra vencida; objetivo detectado con 1 clic; error al devolver otra compra o
  al usar “Volver a comprar”; no permite continuar una devolución real.
- **T2:** “Total: $439 (envío incluido)” como dato principal; $799 y mensualidades en segundo nivel;
  el total coincide con la pantalla de pago simulada (métodos de pago desactivados); costo real
  ($638 = $549 + $89) cuando el envío no es gratis.
- **T3:** 12 resultados, exactamente 4 patrocinados con fondo, borde y etiqueta arriba; los demás sin
  etiqueta; filtros funcionales; abrir un producto y regresar.
- **T4:** bloque “Información de compra” con los tres datos; ningún elemento de la ficha usa menos
  de 14 px; todos los colores de texto de la ficha miden 7:1 o más (`tests/contrast.test.ts`).
- **T5:** cookies primero y ubicación después (un aviso a la vez); los avisos no se superponen;
  validación del CP; objetivo detectado una sola vez; clic en la promoción como error; cada
  montaje inicia en primera visita.
- **Tareas:** lo que ve el participante no contiene palabras que revelen la ubicación o la etiqueta
  de la interfaz (`tests/tasks.test.ts`).

**Sesión (`tests/session.test.tsx` y `scripts/e2e-session.mjs`):** flujo completo en dos pestañas
(inicio, eventos en vivo, “Terminé”, respuesta y satisfacción del participante, guardado del
intento con los datos medidos); detener desde la consola; cancelar sin registrar; “No puedo
continuar” con confirmación; sin consentimiento no se puede iniciar; no se duplican intentos;
sugerencia de la siguiente tarea pendiente; persistencia tras recargar; T5 sin superposición en
escritorio y móvil; sin desbordamiento horizontal a 390 px en 8 pantallas; detección del zoom en T4
(Ctrl + = y Ctrl + rueda).

**Limitaciones conocidas:**

- La emulación de escala de Chrome sin ventana no emite eventos en la página, así que la detección
  de zoom por cambio de escala (además de atajos y rueda) solo puede comprobarse a mano: en la
  maqueta T4 de práctica, presiona Ctrl + + desde el menú del navegador y revisa “Eventos”.
- La extensión de Chrome para revisión interactiva no estaba conectada. La revisión visual se hizo
  con capturas de Chrome sin ventana.

## Fase 3 – Base del proyecto (27/11/2026) ✅

| Verificación | Resultado |
|---|---|
| `tsc -b` (tipos estrictos) | Sin errores |
| `vitest run` | 23/23 pruebas superadas |
| `vite build` | Correcto (JS 186 kB, 61 kB gzip) |
| `vite preview` responde HTTP 200 con página y bundle | Correcto |
| Revisión visual en navegador | Pendiente: la extensión de Chrome no estaba conectada |

Cobertura de las pruebas:

- **Almacenamiento:** estudio vacío, guardado/recuperación sin pérdidas, migración del HTML
  original (mapeo de campos, descarte de registros inválidos, originales intactos),
  prioridad de datos nuevos sobre los antiguos, datos dañados apartados en copia,
  bloqueo del autoguardado si no se puede apartar la copia, fallo de escritura.
- **Validación de importación:** rechazo de objetos ajenos, omisión de intentos inválidos.
- **Reducer:** alta, bloqueo de duplicados (alta y edición), edición, borrado,
  participantes, entrevistas, reinicio.
- **Interfaz:** menú con los 8 módulos, navegación, menú móvil, persistencia tras "recarga",
  aviso de migración, alerta cuando el navegador no permite guardar.

# Arquitectura

Aplicación de una sola página (SPA) en **React 18 + TypeScript + Tailwind CSS**, compilada con
**Vite**. No tiene servidor ni base de datos: todo funciona en el navegador y los datos se guardan en
`localStorage`. La compilación (`dist/`) usa rutas relativas y `HashRouter`, por lo que funciona desde
cualquier carpeta, por ejemplo `http://localhost/Proyecto_Usabilidad/dist/` en Laragon.

## Flujo de datos

```
 Pestaña del participante                  Pestaña del moderador
 ┌────────────────────────┐   localStorage  ┌──────────────────────────────┐
 │ Maqueta (src/mockups)  │ ── telemetría ─▶│ Conducir sesión (pages)      │
 │  tiempo, clics, zoom,  │◀── config ───── │  ayudas, detener, resultado  │
 │  respuesta, satisfac.  │  (runChannel)   └──────────────┬───────────────┘
 └────────────────────────┘                                │ addAttempt
                                                          ▼
                     ┌─────────────────────────────────────────────────────┐
                     │ StudyContext + reducer (src/store)                  │
                     │  Study = participantes, intentos, entrevistas,      │
                     │          redacción del informe                      │
                     │  → guardado automático en localStorage (mlux_study_v1)
                     └──────────────┬──────────────────────────────────────┘
                                    │ cálculo en vivo (funciones puras)
        ┌──────────────┬────────────┼──────────────┬───────────────┬──────────────┐
        ▼              ▼            ▼              ▼               ▼              ▼
   Panel       Registro de    Estadísticas    Entrevista      Informe final   Respaldo
  principal    resultados      (gráficas)       final         (PDF / JSON)    (JSON)
```

Cada vista se calcula a partir del `Study` cada vez que se dibuja, por lo que las estadísticas, el
panel y el informe siempre coinciden con el registro. Ninguna vista guarda copias propias.

## Carpetas

| Carpeta | Contenido |
|---|---|
| `src/types.ts` | Modelo de datos (`Study`, `Attempt`, `InterviewAnswers`, `ReportNotes`…) |
| `src/data/` | Tareas y mejoras (`tasks.ts`), preguntas y temas de la entrevista (`interview.ts`), datos ficticios de las maquetas (`mockData.ts`) |
| `src/lib/` | Lógica pura y probada: `storage` (carga, guardado, migración, validación de importaciones), `validation`, `metrics`, `export`, `interviews`, `report`, `backup`, `runChannel`, `contrast` |
| `src/store/` | `reducer.ts` (todas las modificaciones) y `StudyContext.tsx` (estado + guardado automático) |
| `src/pages/` | Una página por módulo |
| `src/components/` | Diseño general, diálogos, gráficas (`charts.tsx`) y documento del informe |
| `src/mockups/` | Las cinco maquetas y su contenedor (modo práctica y modo sesión) |
| `tests/` | Pruebas con Vitest y Testing Library (solo datos ficticios) |
| `scripts/` | Prueba E2E en Chrome, auditoría de accesibilidad e inspección de PDF |
| `legacy/` | Instrumento HTML original, sin modificar |

## Principios

- **No se inventan datos.** Las cifras salen solo de los intentos y entrevistas registrados. Lo
  faltante se muestra como “—”, “N/D” o “No disponible”, y en el JSON es `null`.
- **Integridad.** Hay un intento por participante y tarea, garantizado en el reducer. Los datos
  importados o dañados se validan (`normalizeStudy`) y nunca se sobrescriben sin dejar copia.
- **Mismas condiciones.** Las maquetas usan datos fijos y empiezan siempre en el mismo estado.
- **Accesibilidad.** Se cumple WCAG 2.1 AA: lo verifican `npm run a11y` y las pruebas de contraste.
  Las gráficas tienen descripción por marca y una tabla equivalente.

## Formato de almacenamiento

| Clave de `localStorage` | Contenido |
|---|---|
| `mlux_study_v1` | Estudio completo (`schemaVersion: 1`) |
| `mlux_run_v1:<id>:config` / `:telemetry` | Sesión en curso (se borra al guardar o cancelar) |
| `mlux_last_backup_v1` | Fecha del último respaldo descargado |
| `mlux_study_v1_antes_de_reemplazar` | Copia automática antes de restaurar o borrar |
| `mlux_study_v1_danado_<ms>` | Datos que no se pudieron leer, apartados sin borrar |
| `mlux_attempts`, `mlux_participants` | Datos del HTML original (solo lectura, para migrar) |

Si cambia el modelo, hay que incrementar `STUDY_SCHEMA_VERSION` y añadir la conversión en
`src/lib/storage.ts`.

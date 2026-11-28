# Evaluación de usabilidad de Mercado Libre

Sistema web para organizar, ejecutar, registrar y analizar una prueba de usabilidad moderada de
**cinco mejoras UX/UI** de Mercado Libre, con 5 participantes y 5 tareas (25 intentos). Proyecto
académico de la materia **Ingeniería de Usabilidad**.

**Ver en línea:** https://austingb.github.io/Mercado_libre/

> Los resultados provienen exclusivamente de las sesiones reales. La aplicación no genera ni
> inventa datos. Las tareas se realizan en maquetas locales con datos ficticios: no usa cuentas
> reales ni realiza compras.

## Módulos

| Módulo | Qué hace |
|---|---|
| Panel principal | Indicadores generales en vivo y siguiente paso |
| Participantes | Perfil, experiencia, consentimiento, fecha y observaciones de U01–U05 |
| Tareas de evaluación | Protocolo, las 5 tareas (vista del moderador y del participante) y maquetas de práctica |
| Conducir sesión | Abre la maqueta en otra pestaña, mide tiempo y clics, y registra el resultado |
| Registro de resultados | Los 25 intentos, captura manual, edición, eliminación, inconsistencias y exportación CSV/JSON |
| Entrevista final | 5 preguntas por participante, temas positivos y problemas, resumen y exportación CSV/JSON |
| Estadísticas | Gráficas y tablas por tarea y por participante |
| Informe final | Informe académico de 14 secciones, en vivo, descargable en PDF y JSON |
| Respaldo de datos | Respaldo completo, restauración con vista previa, borrado seguro |

## Requisitos e instalación

- Node.js 22 (incluido en Laragon: `C:\laragon\bin\nodejs\node-v22`). Si `node` no se reconoce en
  PowerShell:
  ```powershell
  $env:Path = "C:\laragon\bin\nodejs\node-v22;$env:Path"
  ```
- `npm install` para instalar las dependencias.

## Comandos

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo (http://localhost:5173) |
| `npm run build` | Compila a `dist/` |
| `npm run preview` | Sirve la compilación (http://localhost:4173) |
| `npm test` | Pruebas automatizadas (Vitest) |
| `npm run typecheck` | Verificación de tipos |
| `npm run e2e` | Prueba de punta a punta en Chrome real (requiere `npm run preview`) |
| `npm run a11y` | Auditoría de accesibilidad WCAG 2.1 AA con axe-core (requiere `npm run preview`) |
| `npm run pdf:inspect -- <archivo.pdf> [carpeta]` | Páginas y texto de un PDF; opcionalmente las guarda como PNG |

**Con Laragon:** con Apache activo, la compilación se abre en
`http://localhost/Proyecto_Usabilidad/dist/` (verificado en la prueba E2E). Después de cambiar el
código, ejecuta `npm run build`.

## Cómo conducir la evaluación

1. **Participantes:** registra el perfil y el consentimiento de cada participante.
2. **Conducir sesión:** elige participante y tarea (se sugiere la siguiente pendiente) y presiona
   *Iniciar y abrir maqueta*. Se abre una pestaña nueva para el participante, con zoom al 100 %.
3. El participante lee el escenario, presiona **Comenzar**, realiza la tarea y presiona **Terminé**
   (o *No puedo continuar*). Después escribe su respuesta y su satisfacción (1–5, opcional).
4. En la consola ves el tiempo, los clics, el objetivo y los errores sugeridos en vivo. Registra
   con **+** cada solicitud de ayuda.
5. Elige el resultado (la app solo sugiere) y presiona **Guardar intento**.
6. En **Registro de resultados** revisa los 25 intentos, corrige, resuelve las inconsistencias ⚠ y
   captura las pruebas hechas en papel.
7. Al terminar las 5 tareas, registra la **Entrevista final**. Escribe las respuestas tal como se
   dieron y codifica los temas (positivo / problema).
8. **Estadísticas** muestra las gráficas y tablas calculadas.
9. En **Informe final** completa autores, conclusiones, recomendaciones y la valoración de cada
   mejora. Luego **Descargar PDF** (elige “Guardar como PDF”) o **Exportar JSON**.
10. Descarga un **respaldo** al final de cada sesión, desde *Respaldo de datos*.

Para practicar sin registrar nada: *Maquetas de práctica* en el menú.

## Datos y respaldo

- Todo se guarda automáticamente en el navegador (`localStorage`). Borrar los datos de navegación
  o cambiar de navegador o equipo los haría inaccesibles: **descarga respaldos con regularidad.**
- *Respaldo de datos* permite descargar el estudio completo, restaurarlo (con vista previa,
  confirmación y deshacer) y borrar todo (descarga antes un respaldo automático).
- La restauración también acepta la exportación JSON del instrumento HTML original (`legacy/`).
  Al abrir la app por primera vez se importan los datos que ese HTML guardó en el mismo navegador.

## Documentación

- [docs/arquitectura.md](docs/arquitectura.md): estructura, flujo de datos y almacenamiento.
- [docs/decisiones.md](docs/decisiones.md): análisis del HTML original y decisiones por fase.
- [docs/pruebas.md](docs/pruebas.md): registro de verificaciones por fase.

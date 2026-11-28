/**
 * Prueba de punta a punta en Chrome real (dos pestañas): consola del moderador ↔ maqueta.
 * Verifica lo que jsdom no puede: comunicación entre pestañas por el evento `storage`,
 * diseño real (avisos que no tapan contenido) y ausencia de desbordamiento en móvil.
 *
 * Uso:  npm run build && npm run preview   (en otra terminal)
 *       npm run e2e
 * Variables opcionales: E2E_URL, CHROME_PATH, E2E_SHOTS (carpeta para capturas).
 *
 * Usa un perfil temporal de Chrome que se borra al terminar: no toca los datos reales.
 * Todos los datos que captura son FICTICIOS.
 */
import puppeteer from 'puppeteer-core';
import { inspectPdf } from './pdf-pages.mjs';
import { mkdtempSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.E2E_URL ?? 'http://localhost:4173/';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = process.env.E2E_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? '✔' : '✖'} ${msg}`);
  if (!cond) failures++;
};
const shot = async (page, name) => {
  if (!SHOTS) return;
  await page.bringToFront(); // las pestañas en segundo plano no generan capturas
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
};
const step = (s) => process.env.E2E_DEBUG && console.log(`   · ${s}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clickText = (page, selector, text) =>
  page.evaluate(
    (sel, t) => {
      const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.replace(/\s+/g, ' ').trim().includes(t));
      if (!el) throw new Error(`No se encontró ${sel} con “${t}”`);
      el.click();
    },
    selector,
    text,
  );
const waitText = (page, text, timeout = 5000) =>
  page.waitForFunction((t) => document.body.textContent.includes(t), { timeout, polling: 200 }, text);
const hash = (page, h) => page.evaluate((x) => { location.hash = x; }, h);

const profile = mkdtempSync(join(tmpdir(), 'mlux-e2e-'));
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  userDataDir: profile,
  defaultViewport: { width: 1366, height: 900 },
  // Simula dos pestañas visibles a la vez (moderador y participante en pantallas distintas).
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});

try {
  /* ---------------- 1. Preparación: consentimiento de U01 ---------------- */
  const mod = await browser.newPage();
  await mod.goto(`${BASE}#/participantes`, { waitUntil: 'networkidle0' });
  await mod.bringToFront();
  await mod.type('#U01-profile', 'Perfil ficticio de prueba E2E');
  // Casillas por tarjeta: [consentimiento, sesión realizada]. U01 = 0, U02 = 2.
  await mod.evaluate(() => document.querySelectorAll('input[type=checkbox]')[0].click());
  await mod.evaluate(() => document.querySelectorAll('input[type=checkbox]')[2].click());
  check(await mod.evaluate(() => document.body.innerText.includes('2 de 5 con consentimiento')), 'Consentimiento de U01 y U02 registrado');

  /* ---------------- 2. Sesión T1 completa en dos pestañas ---------------- */
  await hash(mod, '#/sesion');
  await waitText(mod, 'Elige participante y tarea');
  const tabPromise = browser.waitForTarget((t) => t.url().includes('#/maqueta/sesion/'));
  await clickText(mod, 'button', 'Iniciar y abrir maqueta');
  const part = await (await tabPromise).page();
  await part.setViewport({ width: 1366, height: 900 });
  await waitText(part, 'Lee con calma antes de comenzar');
  check(!(await part.evaluate(() => document.body.innerText.includes('Encontrar el botón Devolver'))), 'El participante no ve el título interno de la tarea');
  await waitText(mod, 'Esperando a que el participante');
  check(true, 'La consola espera a que el participante comience');

  await clickText(part, 'button', 'Comenzar');
  await waitText(mod, 'En curso');
  check(true, 'La consola detecta el inicio (evento storage entre pestañas)');
  await sleep(1200);
  await part.$eval('button[aria-label="Devolver Audífonos JBL Wave Buds"]', (e) => e.click());
  await clickText(part, 'button', 'Volver a Mis compras');
  await part.$eval('button[aria-label="Devolver Audífonos JBL Tune 520BT"]', (e) => e.click());
  await mod
    .waitForFunction(() => document.querySelector('[data-testid=events]')?.textContent.includes('520BT ✔'), { timeout: 5000, polling: 200 })
    .catch(async (e) => {
      console.log('   consola:', await mod.$eval('[data-testid=events]', (x) => x.textContent));
      console.log('   participante:', (await part.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n/g, ' | '));
      throw e;
    });
  check(true, 'La consola recibe en vivo el clic objetivo y el error');
  step('sumar ayuda');
  await mod.$eval('button[aria-label="Sumar: Solicitudes de ayuda"]', (e) => e.click());
  step('captura consola');
  await shot(mod, 'e2e-1-consola-en-curso');

  step('Terminé');
  await clickText(part, 'button', 'Terminé');
  step('respuesta');
  await part.bringToFront();
  await part.type('textarea', '30 de noviembre');
  step('satisfacción');
  await part.evaluate(() => [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === '4Satisfecho').click());
  step('captura participante');
  await shot(part, 'e2e-2-participante-cuestionario');
  step('Enviar');
  await clickText(part, 'button', 'Enviar');
  await waitText(part, '¡Gracias!');

  await mod.waitForFunction(() => document.querySelector('#r-sat')?.value === '4', { timeout: 5000, polling: 200 });
  check(true, 'La satisfacción del participante llega al formulario del moderador');
  const timer = await mod.$eval('[data-testid=timer]', (e) => e.textContent);
  const secs = Number(timer.match(/\d+/)[0]);
  check(secs >= 1 && secs < 30, `Tiempo medido en la maqueta: ${timer}`);
  const suggestion = await mod.$eval('[data-testid=suggestion]', (e) => e.textContent);
  check(suggestion.includes('Éxito con asistencia'), `Sugerencia coherente con la ayuda registrada: “${suggestion.slice(0, 60)}…”`);
  await mod.$eval('input[name=outcome][value=exito_con_asistencia]', (e) => e.click());
  await shot(mod, 'e2e-3-consola-resultado');
  await clickText(mod, 'button', 'Guardar intento');
  await waitText(mod, 'Intento de U01 en T1 guardado');

  const attempts = await mod.evaluate(() => JSON.parse(localStorage.getItem('mlux_study_v1')).attempts);
  check(attempts.length === 1, 'Se guardó exactamente un intento');
  const a = attempts[0];
  check(
    a.participant === 'U01' && a.task === 1 && a.outcome === 'exito_con_asistencia' && a.errors === 1 && a.helpRequests === 1 && a.satisfaction === 4 && a.seconds === secs,
    `Intento guardado con los datos medidos (${a.seconds} s, ${a.errors} error, ${a.helpRequests} ayuda, satisfacción ${a.satisfaction})`,
  );
  check(a.comments.includes('30 de noviembre'), 'La respuesta escrita queda en los comentarios');
  await sleep(1200);
  check(await part.evaluate(() => document.body.innerText.includes('¡Gracias!')), 'La pestaña del participante permanece en “¡Gracias!” tras guardar');
  check(await mod.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mlux_run_v1:')).length === 0), 'Los datos temporales de la sesión se eliminaron');
  await part.close();

  /* ---------------- 3. Detener desde la consola y cancelar ---------------- */
  check((await mod.$eval('#s-task', (e) => e.value)) === '2', 'La consola sugiere la siguiente tarea pendiente (T2)');
  const tab2Promise = browser.waitForTarget((t) => t.url().includes('#/maqueta/sesion/'));
  await clickText(mod, 'button', 'Iniciar y abrir maqueta');
  const part2 = await (await tab2Promise).page();
  await waitText(part2, 'Comenzar');
  await clickText(part2, 'button', 'Comenzar');
  await waitText(mod, 'En curso');
  await clickText(mod, 'button', 'Detener tarea');
  await waitText(part2, 'Tiempo detenido', 4000);
  check(true, 'El moderador detiene la tarea y la maqueta lo refleja');
  await waitText(mod, 'Registrar el resultado');
  await clickText(mod, 'button', 'Cancelar sesión');
  await clickText(mod, 'button', 'Sí, cancelar sin guardar');
  await waitText(part2, 'Sesión no disponible', 4000);
  check(true, 'Cancelar la sesión cierra la maqueta del participante');
  const count = await mod.evaluate(() => JSON.parse(localStorage.getItem('mlux_study_v1')).attempts.length);
  check(count === 1, 'Cancelar no registra intentos');
  await part2.close();

  /* ---------------- 4. Persistencia al recargar ---------------- */
  await mod.goto(`${BASE}#/`, { waitUntil: 'networkidle0' });
  await mod.reload({ waitUntil: 'networkidle0' });
  check(await mod.evaluate(() => document.body.innerText.includes('1 / 25')), 'Tras recargar, el panel muestra 1 / 25 intentos');

  /* ---------------- 4b. Registro de resultados (Fase 5) ---------------- */
  const stored = () => mod.evaluate(() => JSON.parse(localStorage.getItem('mlux_study_v1')).attempts);
  await mod.bringToFront();
  await hash(mod, '#/registro');
  await waitText(mod, 'Avance por participante y tarea');
  const row = await mod.$eval('[data-testid="row-U01-T1"]', (e) => e.textContent);
  check(row.includes('Sesión con maqueta') && row.includes('Éxito con asistencia'), 'Registro: el intento de la sesión aparece automáticamente');
  await mod.$eval('button[aria-label="Detalle U01 T1"]', (e) => e.click());
  await waitText(mod, 'Respuesta escrita: “30 de noviembre”');
  check(await mod.evaluate(() => document.body.innerText.includes('Clic en “Devolver” de Audífonos JBL Tune 520BT ✔')), 'Registro: se conservan la respuesta y los eventos de la sesión');

  // Captura manual: primero vacía (validación), luego completa.
  await clickText(mod, 'button', '+ Captura manual');
  await mod.waitForSelector('[role=dialog]');
  await clickText(mod, '[role=dialog] button', 'Registrar intento');
  check(await mod.evaluate(() => document.body.innerText.includes('Corrige los 4 datos marcados')), 'Captura manual: bloquea datos incompletos');
  await mod.keyboard.press('Escape');
  await mod.$eval('[data-testid="cell-U02-T1"]', (e) => e.click());
  await mod.waitForSelector('#ad-seconds');
  check((await mod.$eval('#ad-participant', (e) => e.value)) === 'U02' && (await mod.$eval('#ad-task', (e) => e.value)) === '1', 'Captura manual: la celda pendiente precarga participante y tarea');
  await mod.$eval('input[name=ad-outcome][value=exito_sin_ayuda]', (e) => e.click());
  await mod.type('#ad-seconds', '85');
  await mod.click('#ad-helpRequests', { clickCount: 3 });
  await mod.type('#ad-helpRequests', '1');
  await mod.select('#ad-satisfaction', '2');
  await mod.type('#ad-comments', 'Prueba en papel (dato ficticio de verificación).');
  check(await mod.evaluate(() => document.body.innerText.includes('“Éxito sin ayuda” con 1 solicitud')), 'Captura manual: advierte “Éxito sin ayuda” con ayudas');
  await shot(mod, 'e2e-5-captura-manual');
  await clickText(mod, '[role=dialog] button', 'Registrar intento');
  await waitText(mod, 'Intento U02 · T1 registrado (captura manual).');
  let list = await stored();
  const manual = list.find((a) => a.participant === 'U02');
  check(list.length === 2 && manual.source === 'manual' && manual.seconds === 85 && manual.helpRequests === 1, 'Captura manual: guardada con origen “manual”');
  check(await mod.$eval('[data-testid="cell-U02-T1"]', (e) => e.textContent.includes('⚠')), 'Registro: la inconsistencia queda marcada con ⚠');

  // Edición: corregir la inconsistencia.
  await mod.$eval('[data-testid="cell-U02-T1"]', (e) => e.click());
  await mod.waitForSelector('#ad-seconds');
  await mod.$eval('input[name=ad-outcome][value=exito_con_asistencia]', (e) => e.click());
  await clickText(mod, '[role=dialog] button', 'Guardar cambios');
  await waitText(mod, 'Intento U02 · T1 actualizado.');
  list = await stored();
  const edited = list.find((a) => a.participant === 'U02');
  check(edited.outcome === 'exito_con_asistencia' && edited.comments.includes('Prueba en papel') && edited.id === manual.id, 'Edición: resultado corregido sin perder comentarios');
  check(!(await mod.$eval('[data-testid="cell-U02-T1"]', (e) => e.textContent.includes('⚠'))), 'Edición: la inconsistencia desaparece al corregirla');

  // Eliminación con confirmación y deshacer.
  await mod.$eval('button[aria-label="Eliminar U02 T1"]', (e) => e.click());
  await mod.waitForSelector('[role=alertdialog]');
  await clickText(mod, '[role=alertdialog] button', 'Cancelar');
  check((await stored()).length === 2, 'Eliminación: cancelar no borra');
  await mod.$eval('button[aria-label="Eliminar U02 T1"]', (e) => e.click());
  await mod.waitForSelector('[role=alertdialog]');
  await clickText(mod, '[role=alertdialog] button', 'Sí, eliminar');
  check((await stored()).length === 1, 'Eliminación: confirmada, el registro se borra');
  await clickText(mod, 'button', 'Deshacer');
  list = await stored();
  check(list.length === 2 && JSON.stringify(list.find((a) => a.participant === 'U02')) === JSON.stringify(edited), 'Eliminación: “Deshacer” restaura el registro idéntico');

  // Estadísticas sincronizadas.
  await hash(mod, '#/');
  await waitText(mod, 'Tasa de éxito');
  const ind = await mod.$eval('[data-testid=indicadores]', (e) => e.innerText.replace(/\s+/g, ' '));
  check(ind.includes('2 / 25') && ind.includes('100 %') && ind.includes('Sin ayuda: 0 %'), `Panel sincronizado con el registro: “${ind.slice(0, 90)}…”`);

  // Exportación real a archivos.
  const dl = mkdtempSync(join(tmpdir(), 'mlux-dl-'));
  const cdp = await mod.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
  await hash(mod, '#/registro');
  await waitText(mod, 'Avance por participante y tarea');
  await clickText(mod, 'button', 'Exportar CSV');
  await clickText(mod, 'button', 'Exportar JSON');
  const files = async () => readdirSync(dl).filter((f) => !f.endsWith('.crdownload'));
  for (let i = 0; i < 40 && (await files()).length < 2; i++) await sleep(100);
  const csvName = (await files()).find((f) => f.endsWith('.csv'));
  const jsonName = (await files()).find((f) => f.endsWith('.json'));
  const csvText = csvName ? readFileSync(join(dl, csvName), 'utf8') : '';
  check(csvText.startsWith('﻿participante,tarea') && csvText.trim().split('\r\n').length === 3, `Exportación CSV: ${csvName} con 2 intentos`);
  const jsonData = jsonName ? JSON.parse(readFileSync(join(dl, jsonName), 'utf8')) : null;
  check(jsonData?.intentos?.length === 2 && jsonData.resumen.intentosCompletados === 2, `Exportación JSON: ${jsonName} legible con 2 intentos`);
  rmSync(dl, { recursive: true, force: true });

  // Persistencia al recargar.
  await mod.reload({ waitUntil: 'networkidle0' });
  await waitText(mod, 'Avance por participante y tarea');
  check(await mod.$eval('[data-testid="cell-U02-T1"]', (e) => e.textContent.includes('Con asistencia')), 'Tras recargar, el registro conserva la corrección');
  await shot(mod, 'e2e-6-registro');

  /* ---------------- 4c. Estadísticas sincronizadas (Fase 6) ---------------- */
  // Datos en este punto: U01·T1 con asistencia (satisf. 4) y U02·T1 con asistencia 85 s (satisf. 2).
  await hash(mod, '#/estadisticas');
  await waitText(mod, 'Resultado por tarea');
  const kpis = await mod.$eval('[data-testid=kpis]', (e) => e.textContent);
  check(kpis.includes('100 %2 de 2 intentos') && kpis.includes('0 %0 de 2 intentos'), 'Estadísticas: tasas de éxito coinciden con el registro');
  check(kpis.includes('3.0 / 5') && kpis.includes('2 respondida(s) · 0 sin responder'), 'Estadísticas: satisfacción con respuestas recibidas y faltantes');
  const t1Seg = await mod.$$eval('[data-testid=seg-T1] [role=img]', (els) => els.map((e) => e.getAttribute('aria-label')));
  check(t1Seg.length === 1 && t1Seg[0] === 'T1 · Éxito con asistencia: 2 de 2 (100 %)', 'Estadísticas: gráfica de resultados de T1 correcta');
  // Un cambio en el registro se refleja en la gráfica.
  await hash(mod, '#/registro');
  await waitText(mod, 'Avance por participante y tarea');
  await mod.$eval('[data-testid="cell-U02-T1"]', (e) => e.click());
  await mod.waitForSelector('#ad-seconds');
  await mod.$eval('input[name=ad-outcome][value=fallo]', (e) => e.click());
  await clickText(mod, '[role=dialog] button', 'Guardar cambios');
  await waitText(mod, 'Intento U02 · T1 actualizado.');
  await hash(mod, '#/estadisticas');
  await waitText(mod, 'Resultado por tarea');
  const kpis2 = await mod.$eval('[data-testid=kpis]', (e) => e.textContent);
  check(kpis2.includes('50 %1 de 2 intentos'), 'Estadísticas: se actualizan tras editar en el registro');

  /* ---------------- 4e. Entrevista final (Fase 7) ---------------- */
  {
    const interviews = () => mod.evaluate(() => JSON.parse(localStorage.getItem('mlux_study_v1')).interviews);
    const fillInterview = async (p, answers, sat, codes) => {
      await mod.$eval(`button[aria-label="Registrar entrevista de ${p}"]`, (e) => e.click());
      await mod.waitForSelector('#iv-general');
      for (const [id, text] of Object.entries(answers)) await mod.type(`#iv-${id}`, text);
      if (sat) await mod.$eval(`input[name=iv-satisfaction][value="${sat}"]`, (e) => e.click());
      for (const [i, c] of codes.entries()) {
        await clickText(mod, '[role=dialog] button', '+ Agregar tema');
        await mod.select(`select[aria-label="Tema ${i + 1}"]`, c.theme);
        await mod.evaluate((n, label) => {
          const li = document.querySelector(`[aria-label="Tema codificado ${n}"]`);
          [...li.querySelectorAll('label')].find((l) => l.textContent.includes(label)).click();
        }, i + 1, c.kind === 'positivo' ? 'Positivo' : 'Problema');
        if (c.quote) await mod.type(`input[aria-label="Cita del participante (tema ${i + 1})"]`, c.quote);
      }
    };
    await hash(mod, '#/entrevista');
    await waitText(mod, 'Respuestas por participante');
    // Datos FICTICIOS de verificación.
    await fillInterview('U01', { general: 'Se entiende rápido.', difficulties: 'El aviso de cookies distrae.' }, '4', [{ theme: 'avisos', kind: 'problema', quote: 'distrae' }]);
    await shot(mod, 'e2e-9-entrevista-dialogo');
    await clickText(mod, '[role=dialog] button', 'Guardar entrevista');
    await waitText(mod, 'Entrevista de U01 registrada.');
    await fillInterview('U02', { worked: 'El total con envío.' }, null, [
      { theme: 'avisos', kind: 'problema', quote: 'muchos avisos' },
      { theme: 'precio', kind: 'positivo', quote: 'total claro' },
    ]);
    check(await mod.evaluate(() => document.body.textContent.includes('3 pregunta(s) quedarán como “Sin respuesta”.')), 'Entrevista: avisa preguntas sin responder');
    await clickText(mod, '[role=dialog] button', 'Guardar entrevista');
    await waitText(mod, 'Entrevista de U02 registrada.');
    let ivs = await interviews();
    check(ivs.U01?.satisfaction === 4 && ivs.U02?.satisfaction === null && ivs.U02.general === '' && ivs.U02.worked === 'El total con envío.',
      'Entrevista: guardadas por participante, sin completar respuestas faltantes');
    const k = await mod.$eval('[data-testid=iv-kpis]', (e) => e.textContent);
    check(k.includes('2 / 5') && k.includes('4.0 / 5') && k.includes('1 respondida(s) · 1 sin responder'), 'Entrevista: indicadores (2/5, satisfacción 4.0, 1 sin responder)');
    check(await mod.$eval('[data-testid=iv-U02]', (e) => e.textContent.includes('Sin respuesta')), 'Entrevista: las respuestas vacías se muestran como “Sin respuesta”');

    await clickText(mod, '[role=tab]', 'Resumen general');
    await waitText(mod, 'Problemas mencionados');
    const probs = await mod.$eval('[data-testid=iv-problems]', (e) => e.textContent);
    check(probs.includes('Avisos de cookies y ubicación2 de 5 participantesU01, U02') && probs.includes('«distrae» — U01'), 'Entrevista: problema recurrente identificado con sus citas');
    check(await mod.$eval('[data-testid=iv-positives]', (e) => e.textContent.includes('Precio total y costo de envío1 de 5')), 'Entrevista: comentario positivo identificado');
    await shot(mod, 'e2e-10-entrevista-resumen');

    // Edición
    await clickText(mod, '[role=tab]', 'Respuestas por participante');
    await mod.$eval('button[aria-label="Editar entrevista de U02"]', (e) => e.click());
    await mod.waitForSelector('#iv-changes');
    await mod.type('#iv-changes', 'Menos avisos al entrar.');
    await clickText(mod, '[role=dialog] button', 'Guardar cambios');
    await waitText(mod, 'Entrevista de U02 actualizada.');
    ivs = await interviews();
    check(ivs.U02.changes === 'Menos avisos al entrar.' && ivs.U02.worked === 'El total con envío.' && ivs.U02.codes.length === 2, 'Entrevista: edición conserva respuestas y temas');

    // Eliminación + deshacer
    const beforeDelete = JSON.stringify(ivs.U01);
    await mod.$eval('button[aria-label="Eliminar entrevista de U01"]', (e) => e.click());
    await mod.waitForSelector('[role=alertdialog]');
    await clickText(mod, '[role=alertdialog] button', 'Sí, eliminar');
    check(!(await interviews()).U01, 'Entrevista: eliminación con confirmación');
    await clickText(mod, 'button', 'Deshacer');
    check(JSON.stringify((await interviews()).U01) === beforeDelete, 'Entrevista: “Deshacer” restaura la entrevista idéntica');

    // Exportación real
    const dl2 = mkdtempSync(join(tmpdir(), 'mlux-dl-'));
    const cdp2 = await mod.createCDPSession();
    await cdp2.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl2 });
    await clickText(mod, 'button', 'Exportar CSV');
    await clickText(mod, 'button', 'Exportar JSON');
    const files2 = () => readdirSync(dl2).filter((f) => !f.endsWith('.crdownload'));
    for (let i = 0; i < 40 && files2().length < 2; i++) await sleep(100);
    const csv2 = files2().find((f) => f.endsWith('.csv'));
    const json2 = files2().find((f) => f.endsWith('.json'));
    // Ojo: String.trim() también elimina el BOM, por eso se comprueba antes de recortar.
    const csvRaw = csv2 ? readFileSync(join(dl2, csv2), 'utf8') : '';
    const csvRows = csvRaw.trim().split('\r\n');
    const csvOk = csvRaw.startsWith('﻿participante,fecha,opinion_general') && csvRows.length === 3;
    if (!csvOk) step(`CSV recibido: ${JSON.stringify(csvRows)}`);
    check(csvOk, `Entrevista: CSV exportado (${csv2})`);
    const j2 = json2 ? JSON.parse(readFileSync(join(dl2, json2), 'utf8')) : null;
    check(j2?.entrevistas?.length === 2 && j2.resumen.problemas[0].recurrente === true, `Entrevista: JSON exportado con resumen (${json2})`);
    rmSync(dl2, { recursive: true, force: true });

    // Persistencia
    await mod.reload({ waitUntil: 'networkidle0' });
    await waitText(mod, 'Respuestas por participante');
    check(await mod.$eval('[data-testid=iv-U02]', (e) => e.textContent.includes('Menos avisos al entrar.')), 'Entrevista: se conserva al recargar');

    // Móvil
    await mod.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await sleep(200);
    const ivOver = await mod.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(ivOver <= 0, `Entrevista (390px): sin desbordamiento horizontal${ivOver > 0 ? ` (+${ivOver}px)` : ''}`);
    await mod.$eval('button[aria-label="Editar entrevista de U01"]', (e) => e.click());
    await mod.waitForSelector('#iv-general');
    const dlgFits = await mod.evaluate(() => {
      const r = document.querySelector('[role=dialog]').getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth + 0.5 && document.documentElement.scrollWidth <= window.innerWidth;
    });
    check(dlgFits, 'Entrevista (390px): el formulario cabe en la pantalla');
    await shot(mod, 'e2e-11-entrevista-movil');
    await mod.keyboard.press('Escape');
    await mod.setViewport({ width: 1366, height: 900 });
  }

  /* ---------------- 4f. Informe final (Fase 8) con los datos parciales de esta prueba ---------------- */
  {
    await hash(mod, '#/informe');
    await waitText(mod, 'Datos y redacción del equipo');
    const estado = await mod.$eval('[data-testid=estado-informe]', (e) => e.textContent);
    check(estado.includes('Versión preliminar') && estado.includes('23 de 25 intentos sin registrar') && estado.includes('3 de 5 entrevistas sin registrar'),
      'Informe: con datos parciales se declara versión preliminar y lista lo pendiente');
    const probs = await mod.$eval('[data-testid=informe-problemas]', (e) => e.textContent);
    check(probs.includes('Avisos de cookies y ubicación') && probs.includes('«distrae» — U01'), 'Informe: incluye problemas recurrentes con citas reales de las entrevistas');
    check(await mod.$eval('[data-testid=conclusiones]', (e) => e.textContent.includes('Pendiente de redactar')), 'Informe: sin conclusiones redactadas muestra “Pendiente”, no texto inventado');
    // Redacción del equipo → se refleja de inmediato en el informe.
    await mod.type('#rp-conclusions', 'Conclusión de verificación E2E (texto ficticio).');
    check(await mod.$eval('[data-testid=conclusiones]', (e) => e.textContent.includes('Conclusión de verificación E2E')), 'Informe: el texto del equipo se actualiza en vivo');
    // “Descargar PDF” abre la impresión con el nombre de archivo sugerido.
    await mod.evaluate(() => {
      window.__printTitle = null;
      window.print = () => { window.__printTitle = document.title; };
    });
    await clickText(mod, 'button', 'Descargar PDF');
    const printTitle = await mod.evaluate(() => window.__printTitle);
    check(/^Informe_usabilidad_MercadoLibre_\d{8}-\d{4}$/.test(printTitle ?? ''), `Informe: “Descargar PDF” abre la impresión con nombre sugerido (${printTitle})`);
    // JSON de respaldo
    const dl3 = mkdtempSync(join(tmpdir(), 'mlux-dl-'));
    const cdp3 = await mod.createCDPSession();
    await cdp3.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl3 });
    await clickText(mod, 'button', 'Exportar JSON');
    let jf;
    for (let i = 0; i < 40 && !jf; i++) { await sleep(100); jf = readdirSync(dl3).find((f) => f.endsWith('.json')); }
    const rj = jf ? JSON.parse(readFileSync(join(dl3, jf), 'utf8')) : null;
    check(rj?.estado?.version === 'preliminar' && rj.resultadosCuantitativos.intentosRegistrados === 2 && rj.conclusiones?.includes('verificación E2E'),
      `Informe: JSON de respaldo descargado (${jf})`);
    rmSync(dl3, { recursive: true, force: true });
    // PDF con los datos parciales
    await mod.emulateMediaType('print');
    const hiddenInPrint = await mod.evaluate(() => ['aside', 'header.sticky', '#rp-conclusions'].every((s) => {
      const el = document.querySelector(s);
      return !el || getComputedStyle(el.closest('.print\\:hidden') ?? el).display === 'none' || el.offsetParent === null;
    }));
    check(hiddenInPrint, 'Informe (impresión): se ocultan el menú, el encabezado y el formulario del equipo');
    // Quitar la emulación: con 'screen' explícito, page.pdf() imprimiría la vista de pantalla.
    await mod.emulateMediaType(null);
    const partialPdf = await mod.pdf({ preferCSSPageSize: true, printBackground: true });
    if (SHOTS) writeFileSync(join(SHOTS, 'informe-preliminar.pdf'), partialPdf);
    const pinfo = await inspectPdf(browser, partialPdf, SHOTS ? { pngDir: join(SHOTS, 'pdf-preliminar') } : {});
    check(pinfo.text[0].includes('Versión preliminar: resultados parciales') && pinfo.text[0].includes('23 de 25 intentos sin registrar'),
      `Informe: PDF preliminar (${pinfo.pages} págs.) con la portada que declara resultados parciales`);
    const leaked = pinfo.text.some((t) => /Datos y redacción del equipo|Descargar PDF|Exportar JSON|Panel principal/.test(t));
    check(!leaked, 'PDF: no incluye el formulario, los botones ni el menú de la aplicación');
  }

  /* ---------------- 4h. Respaldo y restauración con archivos reales (Fase 9) ---------------- */
  {
    const studyNow = () => mod.evaluate(() => localStorage.getItem('mlux_study_v1'));
    const original = await studyNow();
    const dl4 = mkdtempSync(join(tmpdir(), 'mlux-dl-'));
    const cdp4 = await mod.createCDPSession();
    await cdp4.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl4 });
    const waitFiles = async (n) => {
      for (let i = 0; i < 50; i++) {
        const f = readdirSync(dl4).filter((x) => x.endsWith('.json'));
        if (f.length >= n) return f.sort();
        await sleep(100);
      }
      return readdirSync(dl4).filter((x) => x.endsWith('.json')).sort();
    };
    await hash(mod, '#/respaldo');
    await waitText(mod, 'Descargar respaldo');
    check(await mod.$eval('[data-testid=estado-respaldo]', (e) => e.textContent.includes('Aún no has descargado')), 'Respaldo: avisa que no hay respaldo descargado');
    await clickText(mod, 'button', 'Descargar respaldo (JSON)');
    const [backupFile] = await waitFiles(1);
    const backupText = backupFile ? readFileSync(join(dl4, backupFile), 'utf8') : '';
    const backupData = backupText ? JSON.parse(backupText) : null;
    check(backupData?.tipo === 'respaldo-evaluacion-usabilidad-mercado-libre' && JSON.stringify(backupData.estudio) === original,
      `Respaldo: archivo descargado (${backupFile}) con el estudio completo e idéntico`);
    check(await mod.$eval('[data-testid=estado-respaldo]', (e) => e.textContent.includes('Al día')), 'Respaldo: estado “Al día” tras descargar');

    // Borrar todo (descarga automática de un respaldo previo).
    await mod.type('#reset-confirm', 'BORRAR');
    await clickText(mod, 'button', 'Borrar todos los datos');
    await waitText(mod, 'Se descargó un respaldo y se borraron todos los datos.');
    const afterReset = JSON.parse(await studyNow());
    check(afterReset.attempts.length === 0 && Object.keys(afterReset.interviews).length === 0, 'Borrar: los datos quedan vacíos');
    const files = await waitFiles(2);
    check(files.length === 2, 'Borrar: se descargó un respaldo automático antes de borrar');

    // Restaurar desde el archivo descargado.
    const input = await mod.$('#backup-file');
    await input.uploadFile(join(dl4, backupFile));
    await mod.waitForSelector('[data-testid=vista-previa]');
    const preview = await mod.$eval('[data-testid=vista-previa]', (e) => e.textContent);
    check(preview.includes('Respaldo de esta aplicación') && preview.includes('Intentos02'), 'Restaurar: vista previa compara actual (0) con respaldo (2)');
    check(await mod.$eval('button', () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Restaurar respaldo').disabled), 'Restaurar: requiere confirmación');
    await mod.evaluate(() => [...document.querySelectorAll('label')].find((l) => l.textContent.includes('Entiendo que se reemplazarán')).click());
    await clickText(mod, 'button', 'Restaurar respaldo');
    await waitText(mod, 'Datos restaurados desde');
    check((await studyNow()) === original, 'Restaurar: los datos quedan idénticos a los originales');
    await mod.reload({ waitUntil: 'networkidle0' });
    await hash(mod, '#/registro');
    await waitText(mod, 'Avance por participante y tarea');
    check(await mod.$eval('[data-testid="cell-U01-T1"]', (e) => !e.textContent.includes('Pendiente')), 'Restaurar: tras recargar, el registro muestra los datos restaurados');
    rmSync(dl4, { recursive: true, force: true });
  }

  /* ---------------- 4g. Informe definitivo con datos FICTICIOS completos (contexto aislado) ---------------- */
  {
    const ctx = await browser.createBrowserContext();
    const p = await ctx.newPage();
    await p.goto(`${BASE}#/`, { waitUntil: 'networkidle0' });
    await p.evaluate(() => {
      // Estudio FICTICIO completo, solo para verificar la presentación del PDF. El contexto se descarta.
      const outcomes = ['exito_sin_ayuda', 'exito_con_asistencia', 'fallo', 'abandono'];
      const study = { schemaVersion: 1, participants: {}, attempts: [], interviews: {}, report: {} };
      const profiles = ['21–25 años, estudiante', '26–30 años, diseñadora', '31–40 años, contador', '18–20 años, estudiante', '41–50 años, docente'];
      let k = 0;
      ['U01', 'U02', 'U03', 'U04', 'U05'].forEach((code, pi) => {
        study.participants[code] = { consent: true, sessionDone: true, profile: profiles[pi], experience: ['media', 'alta', 'baja', 'media', 'nula'][pi], evaluationDate: '2026-11-27' };
        for (const t of [1, 2, 3, 4, 5]) {
          k++;
          const outcome = outcomes[(k * 7 + t) % 9 < 5 ? 0 : (k * 7 + t) % 9 < 7 ? 1 : (k * 7 + t) % 9 < 8 ? 2 : 3];
          study.attempts.push({ id: `demo-${k}`, participant: code, task: t, outcome, seconds: 20 + ((k * 37) % 100), errors: (k * 5) % 4,
            helpRequests: outcome === 'exito_con_asistencia' ? 1 : 0, satisfaction: k % 6 === 0 ? null : 1 + ((k * 3) % 5), date: '2026-11-27',
            comments: '', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z', source: 'manual' });
        }
        study.interviews[code] = {
          participant: code, general: `Opinión general ficticia del participante ${code}.`, worked: pi % 2 ? 'Ver el total con envío.' : '',
          difficulties: 'Respuesta ficticia sobre dificultades con los avisos y los anuncios.', changes: pi === 4 ? '' : 'Respuesta ficticia de cambio.',
          satisfaction: pi === 2 ? null : 3 + (pi % 3), updatedAt: '2026-11-27T12:00:00Z', date: '2026-11-27',
          codes: [
            { id: `a${pi}`, theme: 'avisos', kind: 'problema', quote: `cita ficticia ${code} sobre avisos` },
            { id: `b${pi}`, theme: pi < 3 ? 'precio' : 'patrocinados', kind: pi < 3 ? 'positivo' : 'problema', quote: `cita ficticia ${code}` },
          ],
        };
      });
      study.report = {
        authors: 'Autor ficticio A\nAutor ficticio B', course: 'Ingeniería de Usabilidad', institution: 'Institución ficticia', professor: 'Profesor ficticio',
        problems: [], qualitativeSummary: 'Síntesis ficticia.', conclusions: 'Conclusión ficticia 1.\n\nConclusión ficticia 2.', recommendations: 'Recomendación ficticia.',
        improvementNotes: { 1: 'Valoración ficticia 1.', 2: 'Valoración ficticia 2.', 3: 'Valoración ficticia 3.', 4: 'Valoración ficticia 4.', 5: 'Valoración ficticia 5.' },
      };
      localStorage.setItem('mlux_study_v1', JSON.stringify(study));
    });
    await p.goto(`${BASE}#/informe`, { waitUntil: 'networkidle0' });
    await p.reload({ waitUntil: 'networkidle0' });
    await waitText(p, 'Versión definitiva');
    check(true, 'Informe (25 intentos y 5 entrevistas ficticios): se declara versión definitiva');
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    if (SHOTS) writeFileSync(join(SHOTS, 'informe-definitivo.pdf'), pdf);
    const info = await inspectPdf(browser, pdf, SHOTS ? { pngDir: join(SHOTS, 'pdf-definitivo') } : {});
    check(info.pages >= 8 && info.pages <= 30, `Informe definitivo: PDF de ${info.pages} páginas (${Math.round(pdf.length / 1024)} KB)`);
    check(info.text.slice(1).every((t, i) => t.includes(`Página ${i + 2} de ${info.pages}`)) && !info.text[0].includes('Página 1'),
      'PDF: numeración “Página N de M” en todas las páginas salvo la portada');
    check(info.text[0].includes('Versión definitiva') && info.text[0].includes('Ingeniería de Usabilidad'), 'PDF: portada con proyecto, materia, fecha y estado');
    const sectionsInPdf = ['Introducción', 'Objetivos', 'Mercado Libre y sistema evaluado', 'Perfil de los participantes', 'Metodología',
      'Descripción de las tareas', 'Resultados cuantitativos', 'Gráficas por tarea y por participante', 'Resultados cualitativos',
      'Problemas recurrentes y comentarios positivos', 'Análisis de las cinco mejoras UX/UI', 'Conclusiones', 'Recomendaciones', 'Limitaciones de la evaluación'];
    const all = info.text.slice(2).join(' ').replace(/\s+/g, ' ');
    const missingSections = sectionsInPdf.filter((s, i) => !all.includes(`${i + 1} . ${s}`));
    check(missingSections.length === 0, `PDF: contiene las 14 secciones del informe${missingSections.length ? ` (faltan: ${missingSections.join(', ')})` : ''}`);
    // Ninguna tabla ni figura cortada: su última fila debe estar en la misma página que su título.
    const lastRow = { 1: 'T5', 2: 'U05', 3: 'Satisfacción promedio', 4: 'T5', 5: 'U05', 6: 'U05', 7: 'U05', 8: 'U05', 9: 'U05', 10: 'U05' };
    const cut = [];
    for (const [n, last] of Object.entries(lastRow)) {
      const pi = info.text.findIndex((t) => t.includes(`Tabla ${n}.`));
      if (pi < 0 || !info.text[pi].split(`Tabla ${n}.`)[1].includes(last)) cut.push(`Tabla ${n}`);
    }
    for (let n = 1; n <= 6; n++) {
      const pi = info.text.findIndex((t) => t.includes(`Figura ${n} .`));
      const after = pi < 0 ? '' : info.text[pi].split(`Figura ${n} .`)[1];
      if (!after.includes(`Datos de la figura ${n}`) || !after.split(`Datos de la figura ${n}`)[1].includes(n >= 5 ? 'U05' : 'T5')) cut.push(`Figura ${n}`);
    }
    check(cut.length === 0, `PDF: ninguna tabla ni figura se corta entre páginas${cut.length ? ` (cortadas: ${cut.join(', ')})` : ''}`);
    await ctx.close();
  }

  /* ---------------- 4d. Vista de estadísticas con 25 intentos ficticios (contexto aislado) ---------------- */
  {
    const ctx = await browser.createBrowserContext();
    const demo = await ctx.newPage();
    await demo.goto(`${BASE}#/`, { waitUntil: 'networkidle0' });
    await demo.evaluate(() => {
      // 25 intentos FICTICIOS deterministas, solo para revisar la vista. Este contexto se descarta al cerrar.
      const outcomes = ['exito_sin_ayuda', 'exito_con_asistencia', 'fallo', 'abandono'];
      // Estudio mínimo: la app completa los campos faltantes al cargarlo (normalizeStudy).
      const study = { schemaVersion: 1, participants: {}, attempts: [] };
      let k = 0;
      for (const p of ['U01', 'U02', 'U03', 'U04', 'U05']) {
        study.participants[p] = { consent: true };
        for (const t of [1, 2, 3, 4, 5]) {
          k++;
          const outcome = outcomes[(k * 7 + t) % 9 < 5 ? 0 : (k * 7 + t) % 9 < 7 ? 1 : (k * 7 + t) % 9 < 8 ? 2 : 3];
          study.attempts.push({
            id: `demo-${k}`, participant: p, task: t, outcome, seconds: 20 + ((k * 37) % 100), errors: (k * 5) % 4,
            helpRequests: outcome === 'exito_con_asistencia' ? 1 + (k % 2) : 0, satisfaction: k % 6 === 0 ? null : 1 + ((k * 3) % 5),
            date: '2026-11-27', comments: '', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z', source: 'manual',
          });
        }
      }
      localStorage.setItem('mlux_study_v1', JSON.stringify(study));
    });
    await demo.goto(`${BASE}#/estadisticas`, { waitUntil: 'networkidle0' });
    await demo.reload({ waitUntil: 'networkidle0' });
    check(!(await demo.evaluate(() => document.body.textContent.includes('Datos parciales'))), 'Estadísticas (25 ficticios): sin aviso de datos parciales');
    await demo.setViewport({ width: 1366, height: 2600 });
    await shot(demo, 'e2e-7-estadisticas-escritorio');
    await demo.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await sleep(200);
    const over = await demo.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(over <= 0, `Estadísticas (390px): sin desbordamiento horizontal${over > 0 ? ` (+${over}px)` : ''}`);
    // Ninguna tarjeta puede ser más ancha que la columna de contenido (la tabla ancha se desplaza dentro de su tarjeta).
    const wide = await demo.evaluate(() => {
      const main = document.querySelector('#contenido > div').getBoundingClientRect();
      return [...document.querySelectorAll('section')].filter((s) => s.getBoundingClientRect().right > main.right + 1).map((s) => s.getAttribute('aria-label'));
    });
    check(wide.length === 0, `Estadísticas (390px): todas las tarjetas caben en la columna${wide.length ? ` (exceden: ${wide.join(', ')})` : ''}`);
    await demo.setViewport({ width: 390, height: 2400, isMobile: true, hasTouch: true });
    await shot(demo, 'e2e-8-estadisticas-movil');
    await ctx.close();
  }

  /* ---------------- 5. T5: los avisos no tapan filtros ni resultados ---------------- */
  for (const vp of [{ width: 1366, height: 900 }, { width: 390, height: 844, isMobile: true, hasTouch: true }]) {
    const p = await browser.newPage();
    await p.setViewport(vp);
    await p.goto(`${BASE}#/maqueta/practica/5`, { waitUntil: 'networkidle0' });
    const r = await p.evaluate(() => {
      const cookie = document.querySelector('[aria-label="Aviso de cookies"]').getBoundingClientRect();
      const scroll = document.querySelector('[data-testid=results-scroll]').getBoundingClientRect();
      const box = [...document.querySelectorAll('input[type=checkbox]')].find((i) => i.parentElement.textContent.includes('Envío gratis'));
      const cb = box.getBoundingClientRect();
      const visible = box.offsetParent !== null && cb.width > 0;
      const top = visible ? document.elementFromPoint(cb.x + cb.width / 2, cb.y + cb.height / 2) : null;
      return {
        overlap: cookie.top < scroll.bottom - 0.5,
        filterClickable: !visible || top === box || box.parentElement.contains(top),
        overflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    check(!r.overlap, `T5 (${vp.width}px): el aviso de cookies no se superpone al área de resultados`);
    check(r.filterClickable, `T5 (${vp.width}px): el filtro “Envío gratis” no está tapado`);
    check(!r.overflow, `T5 (${vp.width}px): sin desbordamiento horizontal`);
    await shot(p, `e2e-4-t5-${vp.width}`);
    await p.close();
  }

  /* ---------------- 5b. Publicación en subcarpeta, como en Laragon (/Proyecto_Usabilidad/dist/) ---------------- */
  {
    const www = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'); // carpeta que sirve Laragon (C:\laragon\www)
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
    const server = createServer((req, res) => {
      const path = normalize(join(www, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
      const file = path.endsWith('\\') || path.endsWith('/') ? join(path, 'index.html') : path;
      if (!file.startsWith(www) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    }).listen(0);
    const port = server.address().port;
    const sub = await browser.newPage();
    const errors = [];
    sub.on('pageerror', (e) => errors.push(e.message));
    sub.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await sub.goto(`http://localhost:${port}/Proyecto_Usabilidad/dist/#/estadisticas`, { waitUntil: 'networkidle0' });
    const okSub = await sub.evaluate(() => document.body.textContent.includes('Estadísticas y gráficas'));
    await sub.evaluate(() => { location.hash = '#/maqueta/practica/3'; });
    await sub.waitForFunction(() => document.body.textContent.includes('MODO PRÁCTICA'), { timeout: 5000, polling: 200 });
    check(okSub && errors.length === 0, `Laragon: la app compilada funciona desde /Proyecto_Usabilidad/dist/${errors.length ? ` (${errors.join('; ')})` : ''}`);
    await sub.close();
    server.close();
  }

  /* ---------------- 6. Móvil: sin desbordamiento horizontal ---------------- */
  const m = await browser.newPage();
  await m.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  for (const route of ['', 'participantes', 'tareas', 'sesion', 'registro', 'entrevista', 'estadisticas', 'informe', 'respaldo', 'maqueta',
    'maqueta/practica/1', 'maqueta/practica/2', 'maqueta/practica/3', 'maqueta/practica/4', 'maqueta/practica/5']) {
    await m.goto(`${BASE}#/${route}`, { waitUntil: 'networkidle0' });
    const over = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(over <= 0, `390px /#/${route}: sin desbordamiento horizontal${over > 0 ? ` (+${over}px)` : ''}`);
  }
  await m.close();

  /* ---------------- 7. T4: detección de cambio de zoom ---------------- */
  const z = await browser.newPage();
  await z.goto(`${BASE}#/maqueta/practica/4`, { waitUntil: 'networkidle0' });
  // Nota: la emulación de escala (deviceScaleFactor) de Chrome sin ventana no emite eventos en la
  // página; el zoom real (Ctrl + / -) sí cambia el viewport y emite `resize`. Aquí se prueban los
  // gestos del participante: atajo de teclado y Ctrl + rueda.
  const events = () => z.evaluate(() => Number(document.body.innerText.match(/Eventos \((\d+)\)/)?.[1] ?? 0));
  await z.keyboard.down('Control');
  await z.keyboard.press('Equal');
  await z.keyboard.up('Control');
  check((await events()) === 1, 'T4: el atajo Ctrl + = (acercar) se registra');
  await z.mouse.move(600, 400);
  await z.keyboard.down('Control');
  await z.mouse.wheel({ deltaY: -100 });
  await z.keyboard.up('Control');
  await sleep(300);
  check((await events()) === 2, 'T4: Ctrl + rueda del ratón se registra');
  await z.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.startsWith('Eventos')).click());
  const log = await z.$eval('[aria-label="Eventos registrados"]', (e) => e.textContent);
  check(/Atajo de zoom.*✖ error/.test(log), 'T4: el zoom se marca como error sugerido (incumple la condición de 100 %)');
  await z.close();
} catch (err) {
  failures++;
  console.error('✖ Error inesperado:', err.message);
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} verificación(es) fallaron.` : '\nTodas las verificaciones E2E pasaron.');
process.exit(failures ? 1 : 0);

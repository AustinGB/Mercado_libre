/**
 * Auditoría de accesibilidad automática (axe-core, reglas WCAG 2.0/2.1 A y AA) de todas las pantallas.
 * Se ejecuta en un contexto aislado de Chrome con un estudio FICTICIO completo, para que cada pantalla
 * tenga contenido; no toca los datos reales.
 *
 * Uso: npm run preview (en otra terminal) y luego  npm run a11y
 * Sale con código 1 si hay infracciones graves o críticas.
 */
import puppeteer from 'puppeteer-core';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL ?? 'http://localhost:4173/';
const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const AXE = join(root, 'node_modules/axe-core/axe.min.js');

const ROUTES = [
  ['Panel principal', '#/'],
  ['Participantes', '#/participantes'],
  ['Tareas', '#/tareas'],
  ['Conducir sesión', '#/sesion'],
  ['Registro de resultados', '#/registro'],
  ['Entrevista final', '#/entrevista'],
  ['Estadísticas', '#/estadisticas'],
  ['Informe final', '#/informe'],
  ['Respaldo de datos', '#/respaldo'],
  ['Maquetas (índice)', '#/maqueta'],
  ['Maqueta T1', '#/maqueta/practica/1'],
  ['Maqueta T2', '#/maqueta/practica/2'],
  ['Maqueta T3', '#/maqueta/practica/3'],
  ['Maqueta T4', '#/maqueta/practica/4'],
  ['Maqueta T5', '#/maqueta/practica/5'],
];

/** Acciones para auditar también estados con diálogos abiertos. */
const STATES = [
  ['Registro: diálogo de captura', '#/registro', (p) => p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Captura manual')).click())],
  ['Entrevista: diálogo de edición', '#/entrevista', (p) => p.evaluate(() => document.querySelector('button[aria-label="Editar entrevista de U01"]').click())],
  ['Entrevista: resumen', '#/entrevista', (p) => p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((b) => b.textContent.includes('Resumen')).click())],
];

function seed() {
  // Estudio FICTICIO completo (mismo generador que la prueba E2E).
  const outcomes = ['exito_sin_ayuda', 'exito_con_asistencia', 'fallo', 'abandono'];
  const study = { schemaVersion: 1, participants: {}, attempts: [], interviews: {}, report: { conclusions: 'Ficticio.', recommendations: 'Ficticio.', authors: 'Ficticio' } };
  let k = 0;
  ['U01', 'U02', 'U03', 'U04', 'U05'].forEach((code, pi) => {
    study.participants[code] = { consent: true, profile: 'Perfil ficticio', experience: 'media', evaluationDate: '2026-11-27' };
    for (const t of [1, 2, 3, 4, 5]) {
      k++;
      const outcome = outcomes[(k * 7 + t) % 9 < 5 ? 0 : (k * 7 + t) % 9 < 7 ? 1 : (k * 7 + t) % 9 < 8 ? 2 : 3];
      study.attempts.push({ id: `d${k}`, participant: code, task: t, outcome, seconds: 20 + ((k * 37) % 100), errors: k % 3, helpRequests: outcome === 'exito_con_asistencia' ? 1 : 0,
        satisfaction: k % 6 === 0 ? null : 1 + ((k * 3) % 5), date: '2026-11-27', comments: 'Comentario ficticio.', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z', source: 'manual' });
    }
    study.interviews[code] = { participant: code, general: 'Ficticio.', worked: '', difficulties: 'Ficticio.', changes: 'Ficticio.', satisfaction: pi === 2 ? null : 4,
      updatedAt: '2026-11-27T12:00:00Z', codes: [{ id: `c${pi}`, theme: 'avisos', kind: 'problema', quote: 'cita ficticia' }] };
  });
  localStorage.setItem('mlux_study_v1', JSON.stringify(study));
}

async function audit(page) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')), count: v.nodes.length }));
  });
}

const profile = mkdtempSync(join(tmpdir(), 'mlux-a11y-'));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile, defaultViewport: { width: 1366, height: 900 } });
let serious = 0;
try {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE}#/`, { waitUntil: 'networkidle0' });
  await page.evaluate(seed);
  const targets = [...ROUTES.map(([n, h]) => [n, h, null]), ...STATES];
  for (const [name, hash, action] of targets) {
    await page.goto(`${BASE}${hash}`, { waitUntil: 'networkidle0' });
    await page.reload({ waitUntil: 'networkidle0' });
    if (action) {
      await action(page);
      await new Promise((r) => setTimeout(r, 300));
    }
    const v = await audit(page);
    const bad = v.filter((x) => x.impact === 'serious' || x.impact === 'critical');
    serious += bad.length;
    console.log(`${bad.length ? '✖' : '✔'} ${name}: ${v.length ? v.map((x) => `${x.id} (${x.impact}, ${x.count})`).join('; ') : 'sin infracciones'}`);
    for (const x of v) console.log(`     · ${x.help} → ${x.nodes.join(' | ')}`);
  }
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
console.log(serious ? `\n${serious} infracción(es) graves o críticas.` : '\nSin infracciones graves ni críticas.');
process.exit(serious ? 1 : 0);

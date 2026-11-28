/**
 * Utilidad de verificación: abre un PDF con pdf.js dentro de Chrome (puppeteer) para
 *  - contar sus páginas,
 *  - extraer el texto de cada página,
 *  - y, opcionalmente, guardar cada página como PNG para revisarla visualmente.
 *
 * Uso como script:  node scripts/pdf-pages.mjs <archivo.pdf> [carpeta-png]
 * Uso como módulo:  import { inspectPdf } from './pdf-pages.mjs'
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PDFJS = join(root, 'node_modules/pdfjs-dist/build/pdf.min.js');
const WORKER = join(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.js');

/**
 * @param {import('puppeteer-core').Browser} browser
 * @param {Uint8Array} pdfBytes
 * @param {{ pngDir?: string, scale?: number }} [opts]
 * @returns {Promise<{ pages: number, text: string[] }>}
 */
export async function inspectPdf(browser, pdfBytes, opts = {}) {
  const page = await browser.newPage();
  try {
    await page.setContent('<!doctype html><html><body style="margin:0;background:#888"></body></html>');
    await page.addScriptTag({ path: PDFJS });
    const workerCode = readFileSync(WORKER, 'utf8');
    const result = await page.evaluate(
      async (b64, worker, scale) => {
        const pdfjsLib = window['pdfjs-dist/build/pdf'];
        pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([worker], { type: 'text/javascript' }));
        const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const doc = await pdfjsLib.getDocument({ data }).promise;
        const text = [];
        const images = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const p = await doc.getPage(i);
          const content = await p.getTextContent();
          text.push(content.items.map((it) => it.str).join(' ').replace(/\s+/g, ' '));
          if (scale) {
            const vp = p.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = vp.width;
            canvas.height = vp.height;
            await p.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
            images.push(canvas.toDataURL('image/png'));
          }
        }
        return { pages: doc.numPages, text, images };
      },
      Buffer.from(pdfBytes).toString('base64'), // page.pdf() devuelve Uint8Array en puppeteer ≥ 22
      workerCode,
      opts.pngDir ? opts.scale ?? 1.2 : 0,
    );
    if (opts.pngDir) {
      mkdirSync(opts.pngDir, { recursive: true });
      result.images.forEach((src, i) => writeFileSync(join(opts.pngDir, `pagina-${String(i + 1).padStart(2, '0')}.png`), Buffer.from(src.split(',')[1], 'base64')));
    }
    return { pages: result.pages, text: result.text };
  } finally {
    await page.close();
  }
}

// Ejecución directa
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, pngDir] = process.argv.slice(2);
  if (!file) {
    console.error('Uso: node scripts/pdf-pages.mjs <archivo.pdf> [carpeta-png]');
    process.exit(1);
  }
  const { default: puppeteer } = await import('puppeteer-core');
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const r = await inspectPdf(browser, readFileSync(file), { pngDir });
    console.log(`${r.pages} páginas`);
    r.text.forEach((t, i) => console.log(`--- página ${i + 1}: ${t.slice(0, 160)}…`));
  } finally {
    await browser.close();
  }
}

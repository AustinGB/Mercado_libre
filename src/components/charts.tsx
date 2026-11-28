/**
 * Gráficas en HTML/CSS (sin librerías), siguiendo la guía de visualización:
 *  - barras ≤ 24 px, extremo de datos redondeado 4 px y base recta; separación de 2 px;
 *  - rejilla y ejes en líneas finas continuas y discretas; una sola escala por gráfica;
 *  - leyenda cuando hay ≥ 2 series; etiquetas selectivas; el texto nunca usa el color de la serie;
 *  - cada marca es enfocable con teclado y muestra su descripción al pasar el cursor o enfocarla;
 *  - cada gráfica tiene una vista de tabla equivalente (ChartCard).
 * Paleta de resultados validada con el script de la guía (src/components/chartTheme.ts).
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { cx } from './ui';
import { CHART } from './chartTheme';

/* ---------------- contenedor con vista de tabla ---------------- */

export function ChartCard({ title, subtitle, legend, chart, table, note, testId }: {
  title: string;
  subtitle?: ReactNode;
  legend?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
  note?: ReactNode;
  testId?: string;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <section className="min-w-0 rounded-xl bg-white p-5 shadow-card sm:p-6" aria-label={title} data-testid={testId}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ml-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-ml-muted">{subtitle}</p>}
        </div>
        <div className="flex rounded-lg bg-[#F0F0F0] p-0.5 text-xs font-semibold print:hidden" role="group" aria-label={`Vista de ${title}`}>
          {(['chart', 'table'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cx('rounded-md px-3 py-1.5', view === v ? 'bg-white text-ml-ink shadow-sm' : 'text-ml-muted')}
            >
              {v === 'chart' ? 'Gráfica' : 'Tabla'}
            </button>
          ))}
        </div>
      </header>
      {view === 'chart' ? (
        <>
          {legend && <div className="mb-3">{legend}</div>}
          {chart}
        </>
      ) : (
        <div className="overflow-x-auto">{table}</div>
      )}
      {note && <p className="mt-3 text-xs text-ml-muted">{note}</p>}
    </section>
  );
}

/* ---------------- leyenda ---------------- */

export function Legend({ items }: { items: { label: string; swatch: ReactNode }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#52514e]" aria-label="Leyenda">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.swatch}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export const Swatch = ({ color }: { color: string }) => (
  <span className="inline-block h-3 w-3 rounded-[3px]" style={{ background: color }} aria-hidden />
);
export const RuleSwatch = ({ color }: { color: string }) => (
  <span className="inline-block h-3 w-[2px]" style={{ background: color }} aria-hidden />
);

/* ---------------- descripción al pasar el cursor / enfocar ---------------- */

export function Mark({ label, className, style, children }: { label: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div
      tabIndex={0}
      role="img"
      aria-label={label}
      // `relative` solo si la marca no viene ya posicionada: en Tailwind `relative` gana a `absolute`.
      className={cx('group outline-none focus-visible:ring-2 focus-visible:ring-ml-blue focus-visible:ring-offset-1', !/\babsolute\b/.test(className ?? '') && 'relative', className)}
      style={style}
    >
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[#1F2937] px-2 py-1 text-xs font-normal text-white shadow-lg group-hover:block group-focus-visible:block"
      >
        {label}
      </span>
    </div>
  );
}

/* ---------------- escala ---------------- */

/** Máximo “redondo” y marcas del eje (1, 2, 5 × 10^k). */
export function niceScale(max: number, target = 4): { max: number; ticks: number[] } {
  if (!(max > 0)) return { max: 1, ticks: [0, 1] };
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return { max: top, ticks };
}

/** Rejilla vertical + eje inferior compartidos por las gráficas de barras horizontales. */
function Grid({ ticks, max }: { ticks: number[]; max: number }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {ticks.map((t) => (
        <span key={t} className="absolute inset-y-0 w-px" style={{ left: `${(t / max) * 100}%`, background: t === 0 ? CHART.baseline : CHART.grid }} />
      ))}
    </div>
  );
}

function Axis({ ticks, max, unit }: { ticks: number[]; max: number; unit?: string }) {
  return (
    <div className="relative h-5 text-[11px] tabular-nums" style={{ color: CHART.muted }} aria-hidden>
      {ticks.map((t, i) => (
        <span
          key={t}
          className="absolute top-1 whitespace-nowrap"
          style={{ left: `${(t / max) * 100}%`, transform: i === 0 ? 'none' : i === ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}
        >
          {t}
          {unit && i === ticks.length - 1 ? ` ${unit}` : ''}
        </span>
      ))}
    </div>
  );
}

/** Fila con etiqueta a la izquierda (arriba en móvil), área de datos y texto final. */
function RowShell({ label, children, trailing }: { label: ReactNode; children: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[11rem_minmax(0,1fr)_5.5rem]">
      <div className="col-span-2 truncate text-sm text-ml-ink sm:col-span-1">{label}</div>
      <div className="relative min-w-0">{children}</div>
      <div className="text-right text-sm tabular-nums text-ml-ink">{trailing}</div>
    </div>
  );
}

/* ---------------- barra segmentada (parte de un todo) ---------------- */

export interface Segment {
  key: string;
  value: number;
  color: string;
  /** Color del número dentro del bloque (blanco o casi negro según el relleno). */
  ink: string;
  name: string;
}

export function SegmentedRows({ rows }: {
  rows: { key: string; label: ReactNode; ariaLabel: string; total: number; expected: number; segments: Segment[]; trailing: ReactNode }[];
}) {
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <RowShell key={r.key} label={r.label} trailing={r.trailing}>
          {r.total === 0 ? (
            <div className="flex h-7 items-center rounded-[4px] border border-dashed px-2 text-xs" style={{ borderColor: CHART.baseline, color: CHART.muted }}>
              Sin intentos registrados
            </div>
          ) : (
            <div className="flex h-7 gap-[2px]" data-testid={`seg-${r.key}`}>
              {r.segments.filter((s) => s.value > 0).map((s) => {
                const share = s.value / r.total;
                return (
                  <Mark
                    key={s.key}
                    label={`${r.ariaLabel} · ${s.name}: ${s.value} de ${r.total} (${Math.round(share * 100)} %)`}
                    className="flex h-full items-center rounded-[4px] px-1.5 text-xs font-semibold"
                    style={{ flexGrow: s.value, flexBasis: 0, background: s.color, color: s.ink }}
                  >
                    {share >= 0.15 && <span aria-hidden>{s.value}</span>}
                  </Mark>
                );
              })}
            </div>
          )}
          {r.total > 0 && r.total < r.expected && (
            <p className="mt-0.5 text-[11px]" style={{ color: CHART.muted }}>{r.total} de {r.expected} intentos registrados</p>
          )}
        </RowShell>
      ))}
    </div>
  );
}

/* ---------------- barras horizontales (una serie, con marcas de referencia) ---------------- */

export interface Reference {
  value: number;
  color: string;
  name: string;
}

export function HBarChart({ rows, color, unit }: {
  rows: { key: string; label: ReactNode; value: number | null; display: string; ariaLabel: string; references?: Reference[] }[];
  color: string;
  unit?: string;
}) {
  const max = Math.max(0, ...rows.flatMap((r) => [r.value ?? 0, ...(r.references ?? []).map((x) => x.value)]));
  const scale = niceScale(max);
  return (
    <div>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <RowShell key={r.key} label={r.label} trailing={r.value === null ? <span style={{ color: CHART.muted }}>—</span> : r.display}>
            <div className="relative h-6">
              <Grid ticks={scale.ticks} max={scale.max} />
              {r.value === null ? (
                <span className="absolute left-2 top-1 text-xs" style={{ color: CHART.muted }}>Sin datos</span>
              ) : (
                <Mark
                  label={r.ariaLabel}
                  className="absolute left-0 top-1 h-4 rounded-r-[4px]"
                  style={{ width: `${Math.max((r.value / scale.max) * 100, r.value > 0 ? 0.8 : 0)}%`, background: color }}
                />
              )}
              {(r.references ?? []).map((ref) => (
                <Mark
                  key={ref.name}
                  label={`${ref.name}: ${ref.value}${unit ? ` ${unit}` : ''}`}
                  className="absolute inset-y-0 w-[2px] -translate-x-1/2"
                  style={{ left: `${(ref.value / scale.max) * 100}%`, background: ref.color }}
                />
              ))}
            </div>
          </RowShell>
        ))}
      </div>
      <RowShell label={<span className="sr-only">Eje</span>}>
        <Axis ticks={scale.ticks} max={scale.max} unit={unit} />
      </RowShell>
    </div>
  );
}

/* ---------------- barras agrupadas (dos series en la misma escala) ---------------- */

export function GroupedHBarChart({ rows, series }: {
  rows: { key: string; label: ReactNode; values: number[]; ariaLabel: string }[];
  series: { name: string; color: string }[];
}) {
  const scale = niceScale(Math.max(0, ...rows.flatMap((r) => r.values)));
  return (
    <div>
      <div className="space-y-3">
        {rows.map((r) => (
          <RowShell key={r.key} label={r.label}>
            <div className="relative space-y-[2px] py-0.5">
              <Grid ticks={scale.ticks} max={scale.max} />
              {series.map((s, i) => (
                <div key={s.name} className="relative flex h-3.5 items-center">
                  <Mark
                    label={`${r.ariaLabel} · ${s.name}: ${r.values[i]}`}
                    className="h-full rounded-r-[4px]"
                    style={{ width: `${(r.values[i] / scale.max) * 100}%`, minWidth: r.values[i] > 0 ? 3 : 0, background: s.color }}
                  />
                  <span className="ml-1.5 text-[11px] tabular-nums text-[#52514e]">{r.values[i]}</span>
                </div>
              ))}
            </div>
          </RowShell>
        ))}
      </div>
      <RowShell label={<span className="sr-only">Eje</span>}>
        <Axis ticks={scale.ticks} max={scale.max} />
      </RowShell>
    </div>
  );
}

/* ---------------- escala de puntos 1–5 ---------------- */

export function DotScaleChart({ rows, color, min = 1, max = 5 }: {
  rows: { key: string; label: ReactNode; value: number | null; ariaLabel: string; trailing: ReactNode }[];
  color: string;
  min?: number;
  max?: number;
}) {
  const ticks = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const pos = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <div>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <RowShell key={r.key} label={r.label} trailing={r.trailing}>
            <div className="relative mx-2 h-6">
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                <span className="absolute inset-x-0 top-1/2 h-px" style={{ background: CHART.baseline }} />
                {ticks.map((t) => <span key={t} className="absolute top-1/2 h-2 w-px -translate-y-1/2" style={{ left: `${pos(t)}%`, background: CHART.baseline }} />)}
              </div>
              {r.value === null ? (
                <span className="absolute left-0 top-0.5 bg-white pr-1 text-xs" style={{ color: CHART.muted }}>Sin respuestas</span>
              ) : (
                <Mark
                  label={r.ariaLabel}
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ left: `${pos(r.value)}%`, background: color, boxShadow: `0 0 0 2px ${CHART.surface}` }}
                />
              )}
            </div>
          </RowShell>
        ))}
      </div>
      <RowShell label={<span className="sr-only">Eje</span>}>
        <div className="relative mx-2 h-5 text-[11px] tabular-nums" style={{ color: CHART.muted }} aria-hidden>
          {ticks.map((t) => <span key={t} className="absolute top-1 -translate-x-1/2" style={{ left: `${pos(t)}%` }}>{t}</span>)}
        </div>
      </RowShell>
    </div>
  );
}

/* ---------------- tabla de datos ---------------- */

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full min-w-[520px] text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-ml-line text-xs text-ml-muted">
        <tr>{head.map((h, i) => <th key={h} scope="col" className={cx('py-2 pr-3 font-semibold', i > 0 && 'text-right')}>{h}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-ml-line">
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((c, i) => (i === 0
              ? <th key={i} scope="row" className="py-2 pr-3 font-semibold">{c}</th>
              : <td key={i} className="py-2 pr-3 text-right tabular-nums">{c}</td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

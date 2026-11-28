import { useEffect, useState } from 'react';
import { ReportDocument } from '../components/ReportDocument';
import { Button, Card, Field, Notice, PageHeader, inputCls } from '../components/ui';
import { TASKS } from '../data/tasks';
import { downloadFile, exportStamp } from '../lib/export';
import { reportStatus, reportToJson } from '../lib/report';
import { useStudy } from '../store/StudyContext';
import type { ReportNotes } from '../types';

/** Nombre sugerido del PDF: Chrome usa el título del documento al “Guardar como PDF”. */
export const pdfTitle = (d = new Date()) => `Informe_usabilidad_MercadoLibre_${exportStamp(d)}`;

export function printReport() {
  const previous = document.title;
  document.title = pdfTitle();
  const restore = () => {
    document.title = previous;
    window.removeEventListener('afterprint', restore);
  };
  window.addEventListener('afterprint', restore);
  window.print();
}

/** Módulo 7. Informe final: se genera en vivo con los datos registrados. */
export function Report() {
  const { study } = useStudy();
  const status = reportStatus(study);
  // Fecha y hora de generación: se renueva cada vez que cambian los datos.
  const [generatedAt, setGeneratedAt] = useState(() => new Date());
  useEffect(() => setGeneratedAt(new Date()), [study]);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Informe final"
          subtitle="Se genera automáticamente con el registro de resultados y las entrevistas, y se actualiza con cada cambio. Las secciones de análisis las redacta el equipo."
          actions={
            <>
              <Button onClick={printReport}>Descargar PDF</Button>
              <Button variant="secondary" onClick={() => downloadFile(`informe_usabilidad_${exportStamp()}.json`, reportToJson(study), 'application/json')}>
                Exportar JSON
              </Button>
            </>
          }
        />
        <div className="mb-6 space-y-3">
          {status.final ? (
            <Notice tone="blue">Versión definitiva: los 25 intentos, las 5 entrevistas y las secciones del equipo están completos.</Notice>
          ) : (
            <Notice>
              <b>Versión preliminar.</b> El informe se puede descargar, pero indicará que los resultados son parciales. Pendiente:
              <ul className="mt-1 list-disc pl-5">{status.missing.map((m) => <li key={m}>{m}</li>)}</ul>
            </Notice>
          )}
          <p className="text-xs text-ml-muted">
            “Descargar PDF” abre el diálogo de impresión: elige <b>Guardar como PDF</b> como destino. El texto queda seleccionable y las
            gráficas se imprimen con sus colores y su tabla de datos.
          </p>
        </div>
        <ReportEditor />
      </div>
      <ReportDocument study={study} generatedAt={generatedAt} />
    </>
  );
}

function ReportEditor() {
  const { study, dispatch } = useStudy();
  const r = study.report;
  const set = (patch: Partial<ReportNotes>) => dispatch({ type: 'updateReport', patch });
  const setNote = (n: number, v: string) => set({ improvementNotes: { ...r.improvementNotes, [String(n)]: v } });
  const text = (id: keyof ReportNotes, label: string, hint?: string, rows = 5) => (
    <Field label={label} htmlFor={`rp-${id}`} hint={hint}>
      <textarea id={`rp-${id}`} rows={rows} className={inputCls} value={(r[id] as string | undefined) ?? ''} onChange={(e) => set({ [id]: e.target.value })} />
    </Field>
  );

  return (
    <Card title="Datos y redacción del equipo" className="mb-8">
      <details open className="group">
        <summary className="mb-4 cursor-pointer text-sm font-semibold text-ml-blue">Mostrar u ocultar el formulario</summary>
        <p className="mb-4 text-sm text-ml-muted">
          Se guarda automáticamente. Redacta a partir de los resultados y las entrevistas registrados; deja en blanco lo que aún no
          tengas: el informe lo mostrará como pendiente. Separa los párrafos con una línea en blanco.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Materia" htmlFor="rp-course"><input id="rp-course" className={inputCls} value={r.course} onChange={(e) => set({ course: e.target.value })} /></Field>
          <Field label="Institución" htmlFor="rp-institution"><input id="rp-institution" className={inputCls} value={r.institution} onChange={(e) => set({ institution: e.target.value })} /></Field>
          <Field label="Profesor(a)" htmlFor="rp-professor"><input id="rp-professor" className={inputCls} value={r.professor} onChange={(e) => set({ professor: e.target.value })} /></Field>
          <Field label="Fecha del informe" htmlFor="rp-date" hint="Si se deja vacía se usa la fecha de hoy.">
            <input id="rp-date" type="date" className={inputCls} value={r.reportDate ?? ''} onChange={(e) => set({ reportDate: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">{text('authors', 'Autores', 'Un nombre por línea.', 2)}</div>
        </div>
        <h3 className="mb-2 mt-6 text-sm font-semibold">Valoración de cada mejora</h3>
        <div className="grid gap-4 lg:grid-cols-2">
          {TASKS.map((t) => (
            <Field key={t.id} label={`Mejora ${t.improvement.number}. ${t.improvement.title}`} htmlFor={`rp-mejora-${t.id}`} hint={`Criterio: ${t.improvement.verification}`}>
              <textarea id={`rp-mejora-${t.id}`} rows={3} className={inputCls} value={r.improvementNotes?.[String(t.id) as '1'] ?? ''} onChange={(e) => setNote(t.id, e.target.value)} />
            </Field>
          ))}
        </div>
        <div className="mt-6 grid gap-4">
          {text('qualitativeSummary', 'Síntesis cualitativa (opcional)', 'Se incluye en los resultados cualitativos si la escribes.')}
          {text('conclusions', 'Conclusiones')}
          {text('recommendations', 'Recomendaciones')}
          {text('extraLimitations', 'Limitaciones adicionales (opcional)', 'Una por línea. Se agregan a las limitaciones generadas automáticamente.', 3)}
        </div>
      </details>
    </Card>
  );
}

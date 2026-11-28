import { useState, type ChangeEvent } from 'react';
import { Badge, Button, Card, Field, Notice, PageHeader, inputCls } from '../components/ui';
import {
  createBackup, isEmptyStudy, listDamagedCopies, parseBackup, readFileText, readLastBackup, summarizeStudy, writeLastBackup,
  SAFETY_KEY, type BackupSummary, type ParsedBackup,
} from '../lib/backup';
import { downloadFile, exportStamp } from '../lib/export';
import { useStudy } from '../store/StudyContext';
import { STUDY_SCHEMA_VERSION, type Study } from '../types';

const fmtWhen = (iso: string | undefined) => {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
};

const FORMAT_LABELS = { respaldo: 'Respaldo de esta aplicación', estudio: 'Datos del estudio (formato interno)', 'html-original': 'Exportación JSON del instrumento HTML original' } as const;

/** Módulo 8. Respaldo, restauración y borrado de datos. */
export function Backup() {
  const { study, dispatch, storage } = useStudy();
  const [last, setLast] = useState(() => readLastBackup(storage));
  const [message, setMessage] = useState<{ text: string; tone?: 'blue' | 'red'; undo?: Study } | null>(null);
  const [parsed, setParsed] = useState<(ParsedBackup & { fileName: string }) | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [resetText, setResetText] = useState('');
  const current = summarizeStudy(study);
  const empty = isEmptyStudy(study);
  const damaged = listDamagedCopies(storage);
  const sizeKb = new Blob([JSON.stringify(study)]).size / 1024;

  /** Con segundos, para que dos respaldos del mismo minuto no se sobrescriban. */
  const stamp = () => {
    const d = new Date();
    return `${exportStamp(d)}${String(d.getSeconds()).padStart(2, '0')}`;
  };
  const downloadBackup = (s: Study = study, prefix = 'respaldo_usabilidad') => {
    downloadFile(`${prefix}_${stamp()}.json`, createBackup(s), 'application/json');
    writeLastBackup(storage, s);
    setLast(readLastBackup(storage));
  };

  /** Copia automática de los datos actuales antes de reemplazarlos (además del botón Deshacer). */
  const keepSafetyCopy = () => {
    try {
      storage.setItem(SAFETY_KEY, JSON.stringify(study));
    } catch {
      /* si no hay espacio, el botón Deshacer sigue disponible durante la sesión */
    }
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setConfirmRestore(false);
    setMessage(null);
    if (!file) return;
    try {
      setParsed({ ...parseBackup(await readFileText(file)), fileName: file.name });
    } catch {
      setParsed({ ok: false, error: 'No se pudo leer el archivo.', fileName: file.name });
    }
  };

  const restore = () => {
    if (!parsed?.ok) return;
    const previous = study;
    keepSafetyCopy();
    dispatch({ type: 'replaceStudy', study: parsed.study });
    setMessage({ text: `Datos restaurados desde “${parsed.fileName}”.`, undo: previous });
    setParsed(null);
    setConfirmRestore(false);
  };

  const reset = () => {
    const previous = study;
    if (!empty) downloadBackup(study, 'respaldo_antes_de_borrar');
    keepSafetyCopy();
    dispatch({ type: 'resetStudy' });
    setResetText('');
    setMessage({ text: empty ? 'Datos borrados.' : 'Se descargó un respaldo y se borraron todos los datos.', undo: previous });
  };

  const changedSinceBackup = last && study.updatedAt > last.studyUpdatedAt;

  return (
    <>
      <PageHeader
        title="Respaldo de datos"
        subtitle="Los datos se guardan automáticamente en este navegador. Descarga respaldos con regularidad para no perderlos si se borra el navegador o cambias de equipo."
      />

      {message && (
        <div className="mb-4">
          <Notice tone={message.tone ?? 'blue'} onClose={() => setMessage(null)}>
            <span className="flex flex-wrap items-center gap-3">
              {message.text}
              {message.undo && (
                <button type="button" className="font-semibold underline" onClick={() => {
                  dispatch({ type: 'replaceStudy', study: message.undo! });
                  setMessage({ text: 'Se restauraron los datos que había antes.' });
                }}>
                  Deshacer
                </button>
              )}
            </span>
          </Notice>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="1. Descargar respaldo">
          <SummaryList summary={current} />
          <div className="mt-4" data-testid="estado-respaldo">
            {empty ? (
              <p className="text-sm text-ml-muted">Todavía no hay datos que respaldar.</p>
            ) : !last ? (
              <Notice>Aún no has descargado ningún respaldo de estos datos.</Notice>
            ) : changedSinceBackup ? (
              <Notice>Hay cambios posteriores al último respaldo ({fmtWhen(last.at)}). Descarga uno nuevo.</Notice>
            ) : (
              <p className="text-sm"><Badge tone="green">Al día</Badge> Último respaldo: {fmtWhen(last.at)}.</p>
            )}
          </div>
          <Button className="mt-4" onClick={() => downloadBackup()} disabled={empty}>Descargar respaldo (JSON)</Button>
          <p className="mt-2 text-xs text-ml-muted">
            Incluye participantes, intentos (con la evidencia de las sesiones), entrevistas y la redacción del informe. Guárdalo en
            un lugar seguro: contiene las respuestas de los participantes.
          </p>
        </Card>

        <Card title="2. Restaurar un respaldo">
          <Field label="Archivo de respaldo (.json)" htmlFor="backup-file" hint="También acepta la exportación JSON del instrumento HTML original.">
            <input id="backup-file" type="file" accept="application/json,.json" onChange={onFile} className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-ml-blue-soft file:px-4 file:py-2 file:font-semibold file:text-ml-blue" />
          </Field>
          {parsed && !parsed.ok && (
            <div className="mt-4"><Notice tone="red"><b>{parsed.fileName}:</b> {parsed.error}</Notice></div>
          )}
          {parsed?.ok && (
            <div className="mt-4 space-y-3" data-testid="vista-previa">
              <p className="text-sm">
                <b>{parsed.fileName}</b> · {FORMAT_LABELS[parsed.format]}
                {parsed.exportedAt && <> · exportado el {fmtWhen(parsed.exportedAt)}</>}
              </p>
              <CompareTable current={current} incoming={summarizeStudy(parsed.study)} />
              {parsed.problems.length > 0 && (
                <Notice>
                  Se omitirán registros no válidos:
                  <ul className="mt-1 list-disc pl-5">{parsed.problems.map((p) => <li key={p}>{p}</li>)}</ul>
                </Notice>
              )}
              <Notice tone="red">Restaurar <b>reemplaza todos los datos actuales</b>. Se guardará una copia de seguridad y podrás deshacerlo.</Notice>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4" checked={confirmRestore} onChange={(e) => setConfirmRestore(e.target.checked)} />
                Entiendo que se reemplazarán los datos actuales.
              </label>
              <div className="flex flex-wrap gap-2">
                <Button onClick={restore} disabled={!confirmRestore}>Restaurar respaldo</Button>
                <Button variant="ghost" onClick={() => { setParsed(null); setConfirmRestore(false); }}>Cancelar</Button>
              </div>
            </div>
          )}
        </Card>

        <Card title="3. Borrar todos los datos">
          <p className="text-sm text-[#444]">
            Úsalo, por ejemplo, para empezar las pruebas reales después de practicar. Antes de borrar se descarga un respaldo
            automáticamente y podrás deshacerlo.
          </p>
          <Field label='Escribe BORRAR para confirmar' htmlFor="reset-confirm" className="mt-4">
            <input id="reset-confirm" className={inputCls} value={resetText} onChange={(e) => setResetText(e.target.value)} autoComplete="off" />
          </Field>
          <Button variant="danger" className="mt-3" disabled={resetText.trim() !== 'BORRAR'} onClick={reset}>
            Borrar todos los datos
          </Button>
        </Card>

        <Card title="4. Almacenamiento">
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-sm">
            <dt>Lugar</dt><dd className="text-right">Este navegador (localStorage)</dd>
            <dt>Tamaño de los datos</dt><dd className="text-right tabular-nums">{sizeKb.toFixed(1)} KB</dd>
            <dt>Versión del formato</dt><dd className="text-right">{STUDY_SCHEMA_VERSION}</dd>
            <dt>Creado</dt><dd className="text-right">{fmtWhen(study.createdAt)}</dd>
            <dt>Última modificación</dt><dd className="text-right">{fmtWhen(study.updatedAt)}</dd>
          </dl>
          <p className="mt-3 text-xs text-ml-muted">
            Los datos se guardan solo en este navegador y en este equipo. Borrar los datos de navegación o usar otro navegador
            los haría inaccesibles: por eso conviene descargar respaldos.
          </p>
          {damaged.length > 0 && (
            <div className="mt-4" data-testid="copias-danadas">
              <Notice>Se encontraron datos dañados que no se pudieron leer y se apartaron sin borrarlos:</Notice>
              <ul className="mt-2 space-y-1.5 text-sm">
                {damaged.map((d) => (
                  <li key={d.key} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{d.date ? fmtWhen(d.date.toISOString()) : d.key} · {(d.size / 1024).toFixed(1)} KB</span>
                    <Button variant="secondary" className="min-h-[32px]" onClick={() => downloadFile(`datos_danados_${d.key.split('_').pop()}.json`, storage.getItem(d.key) ?? '', 'application/json')}>
                      Descargar copia
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

function SummaryList({ summary }: { summary: BackupSummary }) {
  return (
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" data-testid="resumen-actual">
      <div><dt className="text-xs text-ml-muted">Con consentimiento</dt><dd className="text-xl font-semibold">{summary.participantesConConsentimiento} / 5</dd></div>
      <div><dt className="text-xs text-ml-muted">Intentos</dt><dd className="text-xl font-semibold">{summary.intentos}</dd></div>
      <div><dt className="text-xs text-ml-muted">Entrevistas</dt><dd className="text-xl font-semibold">{summary.entrevistas}</dd></div>
      <div><dt className="text-xs text-ml-muted">Informe</dt><dd className="text-xl font-semibold">{summary.informeRedactado ? 'Redactado' : 'Sin redactar'}</dd></div>
    </dl>
  );
}

function CompareTable({ current, incoming }: { current: BackupSummary; incoming: BackupSummary }) {
  const rows: [string, string | number, string | number][] = [
    ['Participantes con consentimiento', current.participantesConConsentimiento, incoming.participantesConConsentimiento],
    ['Intentos', current.intentos, incoming.intentos],
    ['Entrevistas', current.entrevistas, incoming.entrevistas],
    ['Informe redactado', current.informeRedactado ? 'Sí' : 'No', incoming.informeRedactado ? 'Sí' : 'No'],
    ['Última modificación', fmtWhen(current.actualizado), fmtWhen(incoming.actualizado)],
  ];
  return (
    <table className="w-full text-left text-sm" aria-label="Comparación entre los datos actuales y el respaldo">
      <thead className="border-b border-ml-line text-xs text-ml-muted">
        <tr><th scope="col" className="py-1.5 pr-2">Dato</th><th scope="col" className="py-1.5 pr-2 text-right">Actual</th><th scope="col" className="py-1.5 text-right">Respaldo</th></tr>
      </thead>
      <tbody className="divide-y divide-ml-line">
        {rows.map(([k, a, b]) => (
          <tr key={k}>
            <th scope="row" className="py-1.5 pr-2 font-normal">{k}</th>
            <td className="py-1.5 pr-2 text-right tabular-nums">{a}</td>
            <td className="py-1.5 text-right font-semibold tabular-nums">{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

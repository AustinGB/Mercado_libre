import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, Notice, PageHeader, StatTile } from '../components/ui';
import { computeStats, fmtNum, fmtPct, fmtSecs } from '../lib/metrics';
import { useStudy } from '../store/StudyContext';
import { EXPECTED_ATTEMPTS, PARTICIPANT_CODES } from '../types';

/**
 * Panel principal (Módulo 1). Los indicadores se calculan en vivo a partir de los intentos
 * registrados (src/lib/metrics.ts). Las gráficas se agregan en la fase 7.
 */
export function Dashboard() {
  const { study } = useStudy();
  const stats = useMemo(() => computeStats(study), [study]);
  const o = stats.overall;

  return (
    <>
      <PageHeader title={study.projectName} subtitle={study.description} />
      <div className="mb-6">
        <Notice>
          <b>Importante:</b> registra únicamente resultados observados durante las pruebas reales. No completes
          intentos ni respuestas por los participantes. Usa los códigos U01–U05 y evita capturar datos personales.
        </Notice>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5" data-testid="indicadores">
        <StatTile label="Participantes" value={`${stats.participantsWithConsent} / ${PARTICIPANT_CODES.length}`} hint="Con consentimiento registrado" />
        <StatTile label="Intentos" value={`${stats.completed} / ${EXPECTED_ATTEMPTS}`} hint={`${stats.pending.length} pendientes`} />
        <StatTile label="Tasa de éxito" value={fmtPct(o.successRate)} hint={`Sin ayuda: ${fmtPct(o.unassistedRate)}`} />
        <StatTile label="Tiempo promedio" value={fmtSecs(o.avgSeconds)} hint={`Solo éxitos: ${fmtSecs(o.avgSecondsSuccess)}`} />
        <StatTile label="Satisfacción" value={o.avgSatisfaction === null ? '—' : `${fmtNum(o.avgSatisfaction)} / 5`} hint={`${o.satisfactionCount} respondida(s) · ${o.satisfactionMissing} sin responder`} />
      </div>
      <Card className="mt-6" title="Siguiente paso">
        {stats.participantsWithConsent === 0 ? (
          <p className="text-sm text-ml-muted">
            Registra el perfil y el consentimiento de los participantes en <Link className="font-semibold text-ml-blue underline" to="/participantes">Participantes</Link>.
          </p>
        ) : stats.pending.length > 0 ? (
          <p className="text-sm text-ml-muted">
            Quedan {stats.pending.length} intento(s) por realizar. Continúa en <Link className="font-semibold text-ml-blue underline" to="/sesion">Conducir sesión</Link> o
            revisa el <Link className="font-semibold text-ml-blue underline" to="/registro">Registro de resultados</Link>.
          </p>
        ) : (
          <p className="text-sm text-ml-muted">Los 25 intentos están registrados. Revisa el registro y completa la entrevista final.</p>
        )}
        <p className="mt-2 text-xs text-ml-muted">
          Errores totales: {o.totalErrors} · Solicitudes de ayuda: {o.totalHelp}. Las gráficas detalladas se agregan en el módulo de Estadísticas.
        </p>
      </Card>
    </>
  );
}

import { ReporteCampeonato, ReporteRendimientoEquipo } from './reportes.model';

export interface ComparativaEquipo {
  equipoId: number;
  equipoNombre: string;
  etapaA: ReporteRendimientoEquipo | null;
  etapaB: ReporteRendimientoEquipo | null;
  golesPorPartidoA: number | null;
  golesPorPartidoB: number | null;
  golesContraPorPartidoA: number | null;
  golesContraPorPartidoB: number | null;
  victoriasPorcentajeA: number | null;
  victoriasPorcentajeB: number | null;
  diferenciaGolesPorPartido: number | null;
  diferenciaGolesContraPorPartido: number | null;
  diferenciaVictoriasPorcentaje: number | null;
}

export interface ComparativaEtapas {
  etapaA: ReporteCampeonato;
  etapaB: ReporteCampeonato;
  equipos: ComparativaEquipo[];
}

const redondear = (valor: number): number => Math.round(valor * 100) / 100;

export function construirComparativa(etapaA: ReporteCampeonato, etapaB: ReporteCampeonato): ComparativaEtapas {
  const equiposA = new Map(etapaA.rendimientoEquipos.map((equipo) => [equipo.equipoId, equipo]));
  const equiposB = new Map(etapaB.rendimientoEquipos.map((equipo) => [equipo.equipoId, equipo]));
  const participantesA = new Set(etapaA.equiposConFixture);
  const participantesB = new Set(etapaB.equiposConFixture);
  const ids = new Set([...participantesA, ...participantesB]);

  const equipos = [...ids].map((equipoId): ComparativaEquipo => {
    const a = participantesA.has(equipoId) ? equiposA.get(equipoId) ?? null : null;
    const b = participantesB.has(equipoId) ? equiposB.get(equipoId) ?? null : null;
    const golesPorPartidoA = a?.pj ? redondear(a.gf / a.pj) : null;
    const golesPorPartidoB = b?.pj ? redondear(b.gf / b.pj) : null;
    const golesContraPorPartidoA = a?.pj ? redondear(a.gc / a.pj) : null;
    const golesContraPorPartidoB = b?.pj ? redondear(b.gc / b.pj) : null;
    const victoriasPorcentajeA = a?.pj ? redondear(a.pg / a.pj * 100) : null;
    const victoriasPorcentajeB = b?.pj ? redondear(b.pg / b.pj * 100) : null;
    return {
      equipoId,
      equipoNombre: b?.equipoNombre ?? a?.equipoNombre ?? `Equipo #${equipoId}`,
      etapaA: a,
      etapaB: b,
      golesPorPartidoA,
      golesPorPartidoB,
      golesContraPorPartidoA,
      golesContraPorPartidoB,
      victoriasPorcentajeA,
      victoriasPorcentajeB,
      diferenciaGolesPorPartido: golesPorPartidoA !== null && golesPorPartidoB !== null
        ? redondear(golesPorPartidoB - golesPorPartidoA) : null,
      diferenciaGolesContraPorPartido: golesContraPorPartidoA !== null && golesContraPorPartidoB !== null
        ? redondear(golesContraPorPartidoB - golesContraPorPartidoA) : null,
      diferenciaVictoriasPorcentaje: victoriasPorcentajeA !== null && victoriasPorcentajeB !== null
        ? redondear(victoriasPorcentajeB - victoriasPorcentajeA) : null,
    };
  }).sort((a, b) => a.equipoNombre.localeCompare(b.equipoNombre, 'es'));

  return { etapaA, etapaB, equipos };
}

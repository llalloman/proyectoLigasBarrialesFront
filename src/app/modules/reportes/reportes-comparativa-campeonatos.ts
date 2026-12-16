import { ComparativaEquipo, construirComparativa } from './reportes-comparativa';
import { ReporteCampeonato } from './reportes.model';

export interface ComparativaCampeonatos {
  campeonatoA: ReporteCampeonato;
  campeonatoB: ReporteCampeonato;
  equipos: ComparativaEquipo[];
}

export function construirComparativaCampeonatos(
  campeonatoA: ReporteCampeonato,
  campeonatoB: ReporteCampeonato,
): ComparativaCampeonatos {
  if (campeonatoA.contexto.campeonatoId === campeonatoB.contexto.campeonatoId) {
    throw new Error('Selecciona dos campeonatos diferentes.');
  }
  if (campeonatoA.contexto.ligaId !== campeonatoB.contexto.ligaId) {
    throw new Error('Los campeonatos deben pertenecer a la misma liga.');
  }
  if (!Array.isArray(campeonatoA.equiposConFixture) || !Array.isArray(campeonatoB.equiposConFixture)) {
    throw new Error('El backend debe actualizarse antes de comparar campeonatos.');
  }
  const comparativa = construirComparativa(campeonatoA, campeonatoB);
  return { campeonatoA, campeonatoB, equipos: comparativa.equipos };
}

import { construirComparativa } from './reportes-comparativa';
import { ReporteCampeonato } from './reportes.model';

const equipo = (equipoId: number, equipoNombre: string, pj: number, pg: number, gf: number, gc: number) => ({
  equipoId, equipoNombre, pj, pg, pe: 0, pp: pj - pg, gf, gc, dg: gf - gc, efectividad: pj ? pg / pj * 100 : 0,
});

const etapa = (nombre: string, equiposConFixture: number[], rendimientoEquipos: ReturnType<typeof equipo>[]) => ({
  contexto: { etapa: nombre },
  equiposConFixture,
  rendimientoEquipos,
}) as ReporteCampeonato;

describe('construirComparativa', () => {
  it('compara el mismo equipo por ID aunque cambie el contexto de categoría', () => {
    const a = etapa('PRIMERA ETAPA', [10], [equipo(10, 'Vasco', 4, 2, 8, 4)]);
    const b = etapa('SEGUNDA ETAPA', [10], [equipo(10, 'Vasco', 2, 1, 6, 3)]);

    const comparativa = construirComparativa(a, b);

    expect(comparativa.equipos.length).toBe(1);
    expect(comparativa.equipos[0].golesPorPartidoA).toBe(2);
    expect(comparativa.equipos[0].golesPorPartidoB).toBe(3);
    expect(comparativa.equipos[0].diferenciaGolesPorPartido).toBe(1);
    expect(comparativa.equipos[0].golesContraPorPartidoA).toBe(1);
    expect(comparativa.equipos[0].golesContraPorPartidoB).toBe(1.5);
    expect(comparativa.equipos[0].diferenciaGolesContraPorPartido).toBe(0.5);
    expect(comparativa.equipos[0].diferenciaVictoriasPorcentaje).toBe(0);
  });

  it('distingue un equipo sin fixture de uno programado que aún no jugó', () => {
    const a = etapa('PRIMERA ETAPA', [10], [equipo(10, 'Vasco', 2, 1, 3, 2)]);
    const b = etapa('SEGUNDA ETAPA', [20], [equipo(10, 'Vasco', 0, 0, 0, 0), equipo(20, 'Celtic', 0, 0, 0, 0)]);

    const comparativa = construirComparativa(a, b);
    const vasco = comparativa.equipos.find((fila) => fila.equipoId === 10)!;
    const celtic = comparativa.equipos.find((fila) => fila.equipoId === 20)!;

    expect(vasco.etapaB).toBeNull();
    expect(celtic.etapaA).toBeNull();
    expect(celtic.etapaB?.pj).toBe(0);
    expect(celtic.diferenciaGolesPorPartido).toBeNull();
    expect(celtic.diferenciaGolesContraPorPartido).toBeNull();
  });
});

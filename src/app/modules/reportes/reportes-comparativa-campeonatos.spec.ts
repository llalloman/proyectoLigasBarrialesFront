import { construirComparativaCampeonatos } from './reportes-comparativa-campeonatos';
import { ReporteCampeonato } from './reportes.model';

const equipo = (id: number, pj: number, pg: number, gf: number, gc: number) => ({
  equipoId: id, equipoNombre: `Equipo ${id}`, pj, pg, pe: 0, pp: pj - pg,
  gf, gc, dg: gf - gc, efectividad: pj ? pg / pj * 100 : 0,
});

const reporte = (campeonatoId: number, categoriaId: number | null, participantes: number[],
  rendimiento: ReturnType<typeof equipo>[], ligaId = 1) => ({
  contexto: { campeonatoId, categoriaId, ligaId, etapa: null },
  equiposConFixture: participantes,
  rendimientoEquipos: rendimiento,
}) as ReporteCampeonato;

describe('construirComparativaCampeonatos', () => {
  it('compara por ID aunque las categorías tengan IDs distintos y distingue ausentes de PJ 0', () => {
    const a = reporte(10, 100, [7, 8], [equipo(7, 4, 2, 8, 4), equipo(8, 0, 0, 0, 0)]);
    const b = reporte(11, 200, [7, 9], [equipo(7, 2, 1, 6, 3), equipo(9, 0, 0, 0, 0)]);

    const resultado = construirComparativaCampeonatos(a, b);
    const compartido = resultado.equipos.find((fila) => fila.equipoId === 7)!;
    expect(compartido.golesPorPartidoA).toBe(2);
    expect(compartido.golesPorPartidoB).toBe(3);
    expect(compartido.diferenciaGolesPorPartido).toBe(1);
    expect(resultado.equipos.find((fila) => fila.equipoId === 8)?.etapaB).toBeNull();
    expect(resultado.equipos.find((fila) => fila.equipoId === 9)?.etapaB?.pj).toBe(0);
    expect(resultado.equipos.find((fila) => fila.equipoId === 9)?.diferenciaVictoriasPorcentaje).toBeNull();
  });

  it('rechaza campeonatos de ligas diferentes o el mismo campeonato dos veces', () => {
    const a = reporte(10, null, [], []);
    expect(() => construirComparativaCampeonatos(a, reporte(10, null, [], [])))
      .toThrowError('Selecciona dos campeonatos diferentes.');
    expect(() => construirComparativaCampeonatos(a, reporte(11, null, [], [], 2)))
      .toThrowError('Los campeonatos deben pertenecer a la misma liga.');
  });
});

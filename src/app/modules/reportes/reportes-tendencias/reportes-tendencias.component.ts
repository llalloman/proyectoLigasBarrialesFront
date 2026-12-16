import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { LigasService } from '../../../core/services/ligas.service';
import { MainNavComponent } from '../../../shared/components/main-nav/main-nav.component';
import {
  SearchableSelectComponent,
  SearchableSelectOption,
} from '../../../shared/components/searchable-select/searchable-select.component';
import { CampeonatosService } from '../../campeonatos/campeonatos.service';
import { CategoriasService } from '../../categorias/categorias.service';
import { ReportesExportService } from '../reportes-export.service';
import { ReporteTendencias } from '../reportes.model';
import { ReportesService } from '../reportes.service';

@Component({
  selector: 'app-reportes-tendencias',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MainNavComponent, SearchableSelectComponent],
  templateUrl: './reportes-tendencias.component.html',
  styleUrls: [
    '../reportes-campeonato/reportes-campeonato.component.scss',
    './reportes-tendencias.component.scss',
  ],
})
export class ReportesTendenciasComponent implements OnInit {
  ligas: any[] = [];
  campeonatos: any[] = [];
  categorias: any[] = [];
  ligaId: number | null = null;
  campeonatoId: number | null = null;
  categoriaId: number | null = null;
  etapa = '';
  equipoId: number | null = null;
  reporte: ReporteTendencias | null = null;
  loading = false;
  exportando = false;
  errorMessage = '';
  private consultaId = 0;
  user$ = this.authService.currentUser$;

  constructor(
    private readonly authService: AuthService,
    private readonly ligasService: LigasService,
    private readonly campeonatosService: CampeonatosService,
    private readonly categoriasService: CategoriasService,
    private readonly reportesService: ReportesService,
    private readonly exportService: ReportesExportService,
  ) {}

  ngOnInit(): void { this.cargarLigas(); }
  get esMaster(): boolean { return this.authService.getCurrentUser()?.rol?.nombre === 'master'; }
  get etapas(): string[] { return this.reporte?.opciones.etapas ?? []; }
  get equipos(): Array<{ id: number; nombre: string }> {
    if (!this.reporte || this.reporte.contexto.campeonatoId !== this.campeonatoId
      || this.reporte.contexto.categoriaId !== this.categoriaId
      || this.reporte.contexto.etapa !== this.etapa) return [];
    return this.reporte.opciones.equipos;
  }
  get opcionesEquipos(): SearchableSelectOption[] {
    return this.equipos.map((equipo) => ({ value: equipo.id, label: equipo.nombre }));
  }
  get esEquipo(): boolean { return !!this.reporte?.contexto.equipoId; }

  get resumen() {
    const jornadas = this.reporte?.jornadas ?? [];
    const total = jornadas.reduce((valor, fila) => ({
      partidos: valor.partidos + fila.partidos,
      jugados: valor.jugados + fila.jugados,
      pendientes: valor.pendientes + fila.pendientes,
      goles: valor.goles + fila.goles,
      gf: valor.gf + fila.gf,
      gc: valor.gc + fila.gc,
      pg: valor.pg + fila.pg,
      pe: valor.pe + fila.pe,
      pp: valor.pp + fila.pp,
    }), { partidos: 0, jugados: 0, pendientes: 0, goles: 0, gf: 0, gc: 0, pg: 0, pe: 0, pp: 0 });
    return {
      ...total,
      promedioGoles: total.jugados ? total.goles / total.jugados : null,
      victoriasPorcentaje: total.jugados ? total.pg / total.jugados * 100 : null,
    };
  }

  get escala(): number {
    const jornadas = this.reporte?.jornadas ?? [];
    const valores = this.esEquipo
      ? jornadas.flatMap((fila) => [fila.gf, fila.gc])
      : jornadas.map((fila) => fila.promedioGoles ?? 0);
    return Math.max(1, ...valores);
  }

  anchoBarra(valor: number | null): number { return valor === null ? 0 : Math.round((valor / this.escala) * 100); }
  nombreEtapa(valor: string): string { return valor.replace(/_/g, ' ').replace(/\b\w/g, letra => letra.toUpperCase()); }

  cargarLigas(): void {
    this.ligasService.getAll().subscribe({
      next: (ligas) => {
        this.ligas = ligas.filter((liga: any) => liga.activo !== false);
        const usuario = this.authService.getCurrentUser();
        if (!this.esMaster && usuario?.ligaId) {
          this.ligaId = usuario.ligaId;
          this.cargarCampeonatos(usuario.ligaId);
        }
      },
      error: () => this.errorMessage = 'No se pudieron cargar las ligas.',
    });
  }

  onLigaChange(): void {
    this.consultaId++;
    this.campeonatos = [];
    this.categorias = [];
    this.campeonatoId = null;
    this.categoriaId = null;
    this.etapa = '';
    this.equipoId = null;
    this.reporte = null;
    this.loading = false;
    if (this.ligaId) this.cargarCampeonatos(this.ligaId);
  }

  private cargarCampeonatos(ligaId: number): void {
    this.campeonatosService.getByLiga(ligaId).subscribe({
      next: (campeonatos) => {
        if (this.ligaId === ligaId) this.campeonatos = campeonatos.filter((campeonato: any) => campeonato.activo !== false);
      },
      error: () => this.errorMessage = 'No se pudieron cargar los campeonatos.',
    });
  }

  onCampeonatoChange(): void {
    this.consultaId++;
    this.categorias = [];
    this.categoriaId = null;
    this.etapa = '';
    this.equipoId = null;
    this.reporte = null;
    if (!this.campeonatoId) return;
    const campeonatoId = this.campeonatoId;
    this.categoriasService.getByCampeonato(campeonatoId).subscribe({
      next: (categorias) => {
        if (this.campeonatoId === campeonatoId) this.categorias = categorias.filter((categoria: any) => categoria.activo !== false);
      },
      error: () => this.errorMessage = 'No se pudieron cargar las categorías.',
    });
    this.consultar();
  }

  onCategoriaChange(): void {
    this.etapa = '';
    this.equipoId = null;
    this.consultar();
  }

  onEtapaChange(): void {
    this.equipoId = null;
    this.consultar();
  }

  consultar(): void {
    if (!this.campeonatoId) return;
    const consultaId = ++this.consultaId;
    this.loading = true;
    this.errorMessage = '';
    this.reportesService.obtenerTendencias({
      campeonatoId: this.campeonatoId,
      categoriaId: this.categoriaId,
      etapa: this.etapa || undefined,
      equipoId: this.equipoId,
    }).subscribe({
      next: (reporte) => {
        if (consultaId !== this.consultaId) return;
        this.reporte = reporte;
        this.loading = false;
      },
      error: (error) => {
        if (consultaId !== this.consultaId) return;
        this.errorMessage = error?.error?.message ?? 'No se pudieron calcular las tendencias.';
        this.reporte = null;
        this.loading = false;
      },
    });
  }

  descargarPdf(): void {
    if (!this.reporte?.contexto.etapa) return;
    this.exportando = true;
    try { this.exportService.descargarTendenciasPdf(this.reporte); }
    finally { this.exportando = false; }
  }

  descargarExcel(): void {
    if (!this.reporte?.contexto.etapa) return;
    this.exportando = true;
    try { this.exportService.descargarTendenciasExcel(this.reporte); }
    finally { this.exportando = false; }
  }

  logout(): void { this.authService.logout(); }
}

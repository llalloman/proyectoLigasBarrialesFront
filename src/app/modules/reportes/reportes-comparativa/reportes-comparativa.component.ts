import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { LigasService } from '../../../core/services/ligas.service';
import { MainNavComponent } from '../../../shared/components/main-nav/main-nav.component';
import { CampeonatosService } from '../../campeonatos/campeonatos.service';
import { CategoriasService } from '../../categorias/categorias.service';
import { ComparativaEtapas, construirComparativa } from '../reportes-comparativa';
import { ReportesExportService } from '../reportes-export.service';
import { ReportesService } from '../reportes.service';

@Component({
  selector: 'app-reportes-comparativa',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MainNavComponent],
  templateUrl: './reportes-comparativa.component.html',
  styleUrls: [
    '../reportes-campeonato/reportes-campeonato.component.scss',
    './reportes-comparativa.component.scss',
  ],
})
export class ReportesComparativaComponent implements OnInit {
  ligas: any[] = [];
  campeonatos: any[] = [];
  categorias: any[] = [];
  etapas: string[] = [];
  ligaId: number | null = null;
  campeonatoId: number | null = null;
  categoriaId: number | null = null;
  etapaA = '';
  etapaB = '';
  comparativa: ComparativaEtapas | null = null;
  cargandoOpciones = false;
  loading = false;
  exportando = false;
  errorMessage = '';
  equiposExpandidos = new Set<number>();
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
  get puedeConsultar(): boolean {
    return !!this.campeonatoId && !!this.etapaA && !!this.etapaB
      && this.etapaA !== this.etapaB && !this.loading && !this.cargandoOpciones;
  }
  get etapaIncompleta(): boolean {
    return !!this.comparativa && (
      this.comparativa.etapaA.resumen.partidosPendientes > 0
      || this.comparativa.etapaB.resumen.partidosPendientes > 0
    );
  }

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
    this.invalidarConsulta();
    this.campeonatos = [];
    this.categorias = [];
    this.campeonatoId = null;
    this.categoriaId = null;
    this.etapas = [];
    this.etapaA = '';
    this.etapaB = '';
    if (this.ligaId) this.cargarCampeonatos(this.ligaId);
  }

  private cargarCampeonatos(ligaId: number): void {
    this.campeonatosService.getByLiga(ligaId).subscribe({
      next: (campeonatos) => this.campeonatos = campeonatos.filter((campeonato: any) => campeonato.activo !== false),
      error: () => this.errorMessage = 'No se pudieron cargar los campeonatos.',
    });
  }

  onCampeonatoChange(): void {
    this.invalidarConsulta();
    this.categorias = [];
    this.categoriaId = null;
    this.etapas = [];
    this.etapaA = '';
    this.etapaB = '';
    if (!this.campeonatoId) return;
    const campeonatoId = this.campeonatoId;
    this.categoriasService.getByCampeonato(campeonatoId).subscribe({
      next: (categorias) => {
        if (this.campeonatoId === campeonatoId) this.categorias = categorias.filter((categoria: any) => categoria.activo !== false);
      },
      error: () => this.errorMessage = 'No se pudieron cargar las categorías.',
    });
    this.cargarEtapas();
  }

  onCategoriaChange(): void {
    this.invalidarConsulta();
    this.etapaA = '';
    this.etapaB = '';
    this.cargarEtapas();
  }

  onEtapaChange(): void { this.invalidarConsulta(); }

  private cargarEtapas(): void {
    if (!this.campeonatoId) return;
    const consultaId = ++this.consultaId;
    this.cargandoOpciones = true;
    this.errorMessage = '';
    this.reportesService.obtenerCampeonato({
      campeonatoId: this.campeonatoId,
      categoriaId: this.categoriaId,
    }).subscribe({
      next: (reporte) => {
        if (consultaId !== this.consultaId) return;
        this.etapas = reporte.opciones.etapas;
        this.cargandoOpciones = false;
      },
      error: (error) => {
        if (consultaId !== this.consultaId) return;
        this.errorMessage = error?.error?.message ?? 'No se pudieron cargar las etapas.';
        this.cargandoOpciones = false;
      },
    });
  }

  consultar(): void {
    if (!this.puedeConsultar || !this.campeonatoId) return;
    const consultaId = ++this.consultaId;
    this.comparativa = null;
    this.loading = true;
    this.errorMessage = '';
    const filtros = { campeonatoId: this.campeonatoId, categoriaId: this.categoriaId };
    forkJoin({
      a: this.reportesService.obtenerCampeonato({ ...filtros, etapa: this.etapaA }),
      b: this.reportesService.obtenerCampeonato({ ...filtros, etapa: this.etapaB }),
    }).subscribe({
      next: ({ a, b }) => {
        if (consultaId !== this.consultaId) return;
        if (!Array.isArray(a.equiposConFixture) || !Array.isArray(b.equiposConFixture)) {
          this.errorMessage = 'El backend debe actualizarse antes de usar la comparativa entre etapas.';
          this.loading = false;
          return;
        }
        this.comparativa = construirComparativa(a, b);
        this.loading = false;
      },
      error: (error) => {
        if (consultaId !== this.consultaId) return;
        this.errorMessage = error?.error?.message ?? 'No se pudo generar la comparativa.';
        this.loading = false;
      },
    });
  }

  nombreEtapa(valor: string): string {
    return valor.replace(/_/g, ' ').replace(/\b\w/g, (letra) => letra.toUpperCase());
  }

  alternarDetalle(equipoId: number): void {
    if (this.equiposExpandidos.has(equipoId)) this.equiposExpandidos.delete(equipoId);
    else this.equiposExpandidos.add(equipoId);
  }

  claseCambio(valor: number | null, menorEsMejor = false): string {
    if (valor === null || valor === 0) return 'neutral';
    return (menorEsMejor ? valor < 0 : valor > 0) ? 'mejora' : 'empeora';
  }

  descargarPdf(): void {
    if (!this.comparativa) return;
    this.exportando = true;
    try { this.exportService.descargarComparativaPdf(this.comparativa); }
    finally { this.exportando = false; }
  }

  descargarExcel(): void {
    if (!this.comparativa) return;
    this.exportando = true;
    try { this.exportService.descargarComparativaExcel(this.comparativa); }
    finally { this.exportando = false; }
  }

  logout(): void { this.authService.logout(); }

  private invalidarConsulta(): void {
    this.consultaId++;
    this.comparativa = null;
    this.equiposExpandidos.clear();
    this.loading = false;
    this.cargandoOpciones = false;
    this.errorMessage = '';
  }
}

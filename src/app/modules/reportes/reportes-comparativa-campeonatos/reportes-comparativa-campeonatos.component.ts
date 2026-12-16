import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { LigasService } from '../../../core/services/ligas.service';
import { MainNavComponent } from '../../../shared/components/main-nav/main-nav.component';
import { CategoriasService } from '../../categorias/categorias.service';
import { ComparativaCampeonatos, construirComparativaCampeonatos } from '../reportes-comparativa-campeonatos';
import { ReportesExportService } from '../reportes-export.service';
import { ReportesService } from '../reportes.service';

@Component({
  selector: 'app-reportes-comparativa-campeonatos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MainNavComponent],
  templateUrl: './reportes-comparativa-campeonatos.component.html',
  styleUrls: [
    '../reportes-campeonato/reportes-campeonato.component.scss',
    '../reportes-comparativa/reportes-comparativa.component.scss',
    './reportes-comparativa-campeonatos.component.scss',
  ],
})
export class ReportesComparativaCampeonatosComponent implements OnInit {
  ligas: any[] = [];
  campeonatos: any[] = [];
  categoriasA: any[] = [];
  categoriasB: any[] = [];
  ligaId: number | null = null;
  campeonatoAId: number | null = null;
  campeonatoBId: number | null = null;
  categoriaAId: number | null = null;
  categoriaBId: number | null = null;
  comparativa: ComparativaCampeonatos | null = null;
  loading = false;
  exportando = false;
  errorMessage = '';
  equiposExpandidos = new Set<number>();
  private consultaId = 0;
  user$ = this.authService.currentUser$;

  constructor(
    private readonly authService: AuthService,
    private readonly ligasService: LigasService,
    private readonly categoriasService: CategoriasService,
    private readonly reportesService: ReportesService,
    private readonly exportService: ReportesExportService,
  ) {}

  ngOnInit(): void { this.cargarLigas(); }
  get esMaster(): boolean { return this.authService.getCurrentUser()?.rol?.nombre === 'master'; }
  get puedeConsultar(): boolean {
    return !!this.campeonatoAId && !!this.campeonatoBId
      && this.campeonatoAId !== this.campeonatoBId && !this.loading;
  }
  get campeonatoIncompleto(): boolean {
    return !!this.comparativa && (
      this.comparativa.campeonatoA.resumen.partidosPendientes > 0
      || this.comparativa.campeonatoB.resumen.partidosPendientes > 0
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
    this.categoriasA = [];
    this.categoriasB = [];
    this.campeonatoAId = null;
    this.campeonatoBId = null;
    this.categoriaAId = null;
    this.categoriaBId = null;
    if (this.ligaId) this.cargarCampeonatos(this.ligaId);
  }

  private cargarCampeonatos(ligaId: number): void {
    this.reportesService.obtenerCampeonatosComparativa(ligaId).subscribe({
      next: (campeonatos) => {
        if (this.ligaId === ligaId) this.campeonatos = campeonatos;
      },
      error: () => this.errorMessage = 'No se pudieron cargar los campeonatos.',
    });
  }

  onCampeonatoChange(lado: 'A' | 'B'): void {
    this.invalidarConsulta();
    const campeonatoId = lado === 'A' ? this.campeonatoAId : this.campeonatoBId;
    if (lado === 'A') { this.categoriasA = []; this.categoriaAId = null; }
    else { this.categoriasB = []; this.categoriaBId = null; }
    if (!campeonatoId) return;
    this.categoriasService.getByCampeonato(campeonatoId).subscribe({
      next: (categorias) => {
        if ((lado === 'A' ? this.campeonatoAId : this.campeonatoBId) !== campeonatoId) return;
        const activas = categorias.filter((categoria: any) => categoria.activo !== false);
        if (lado === 'A') this.categoriasA = activas;
        else this.categoriasB = activas;
      },
      error: () => this.errorMessage = `No se pudieron cargar las categorías del campeonato ${lado}.`,
    });
  }

  onCategoriaChange(): void { this.invalidarConsulta(); }

  consultar(): void {
    if (!this.puedeConsultar || !this.campeonatoAId || !this.campeonatoBId) return;
    const consultaId = ++this.consultaId;
    this.comparativa = null;
    this.equiposExpandidos.clear();
    this.loading = true;
    this.errorMessage = '';
    forkJoin({
      a: this.reportesService.obtenerCampeonatoComparativa({ campeonatoId: this.campeonatoAId, categoriaId: this.categoriaAId }),
      b: this.reportesService.obtenerCampeonatoComparativa({ campeonatoId: this.campeonatoBId, categoriaId: this.categoriaBId }),
    }).subscribe({
      next: ({ a, b }) => {
        if (consultaId !== this.consultaId) return;
        try { this.comparativa = construirComparativaCampeonatos(a, b); }
        catch (error) { this.errorMessage = error instanceof Error ? error.message : 'No se pudo comparar los campeonatos.'; }
        this.loading = false;
      },
      error: (error) => {
        if (consultaId !== this.consultaId) return;
        this.errorMessage = error?.error?.message ?? 'No se pudo generar la comparativa entre campeonatos.';
        this.loading = false;
      },
    });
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
    try { this.exportService.descargarComparativaCampeonatosPdf(this.comparativa); }
    finally { this.exportando = false; }
  }

  descargarExcel(): void {
    if (!this.comparativa) return;
    this.exportando = true;
    try { this.exportService.descargarComparativaCampeonatosExcel(this.comparativa); }
    finally { this.exportando = false; }
  }

  logout(): void { this.authService.logout(); }

  private invalidarConsulta(): void {
    this.consultaId++;
    this.comparativa = null;
    this.equiposExpandidos.clear();
    this.loading = false;
    this.errorMessage = '';
  }
}

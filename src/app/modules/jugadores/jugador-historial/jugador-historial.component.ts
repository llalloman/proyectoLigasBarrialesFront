import { Location } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { HistorialJugadorOpciones, ReporteJugador } from '../../reportes/reportes.model';
import { ReportesExportService } from '../../reportes/reportes-export.service';
import { ReportesService } from '../../reportes/reportes.service';

@Component({
  selector: 'app-jugador-historial',
  templateUrl: './jugador-historial.component.html',
  styleUrls: ['./jugador-historial.component.scss'],
})
export class JugadorHistorialComponent implements OnInit {
  jugadorId = 0;
  opciones: HistorialJugadorOpciones | null = null;
  reporte: ReporteJugador | null = null;
  campeonatoId: number | null = null;
  tipo = '';
  busqueda = '';
  fechaDesde = '';
  fechaHasta = '';
  orden: 'desc' | 'asc' = 'desc';
  loading = false;
  exportando = false;
  errorMessage = '';
  user$ = this.authService.currentUser$;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly location: Location,
    private readonly authService: AuthService,
    private readonly reportesService: ReportesService,
    private readonly exportService: ReportesExportService,
  ) {}

  ngOnInit(): void {
    this.jugadorId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.jugadorId) {
      this.errorMessage = 'El jugador seleccionado no es válido.';
      return;
    }
    this.cargarOpciones();
  }

  get tiposEventos(): string[] {
    return [...new Set((this.reporte?.lineaTiempo ?? []).map((evento) => evento.tipo))]
      .sort((a, b) => this.nombreTipo(a).localeCompare(this.nombreTipo(b), 'es'));
  }

  get eventosFiltrados(): ReporteJugador['lineaTiempo'] {
    const termino = this.busqueda.trim().toLocaleLowerCase('es');
    const desde = this.fechaDesde ? new Date(`${this.fechaDesde}T00:00:00`).getTime() : null;
    const hasta = this.fechaHasta ? new Date(`${this.fechaHasta}T23:59:59.999`).getTime() : null;
    return [...(this.reporte?.lineaTiempo ?? [])]
      .filter((evento) => !this.tipo || evento.tipo === this.tipo)
      .filter((evento) => {
        const fecha = new Date(evento.fecha).getTime();
        return (desde === null || fecha >= desde) && (hasta === null || fecha <= hasta);
      })
      .filter((evento) => !termino
        || `${evento.titulo} ${evento.detalle}`.toLocaleLowerCase('es').includes(termino))
      .sort((a, b) => {
        const diferencia = new Date(b.fecha).getTime() - new Date(a.fecha).getTime();
        return this.orden === 'desc' ? diferencia : -diferencia;
      });
  }

  cargarOpciones(): void {
    this.loading = true;
    this.errorMessage = '';
    this.reportesService.obtenerOpcionesHistorialJugador(this.jugadorId).subscribe({
      next: (opciones) => {
        this.opciones = opciones;
        this.campeonatoId = opciones.campeonatos[0]?.id ?? null;
        if (this.campeonatoId) this.cargarHistorial();
        else this.loading = false;
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = this.mensajeError(error, 'No se pudo cargar el historial del jugador.');
      },
    });
  }

  cargarHistorial(): void {
    if (!this.campeonatoId) return;
    this.loading = true;
    this.errorMessage = '';
    this.reporte = null;
    this.limpiarFiltros();
    this.reportesService.obtenerJugador({
      campeonatoId: this.campeonatoId,
      jugadorId: this.jugadorId,
    }).subscribe({
      next: (reporte) => {
        this.reporte = reporte;
        this.loading = false;
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = this.mensajeError(error, 'No se pudo consultar el campeonato seleccionado.');
      },
    });
  }

  limpiarFiltros(): void {
    this.tipo = '';
    this.busqueda = '';
    this.fechaDesde = '';
    this.fechaHasta = '';
    this.orden = 'desc';
  }

  async descargarPdf(): Promise<void> {
    if (!this.reporte) return;
    this.exportando = true;
    try {
      await this.exportService.descargarPdfJugador(this.reporte);
    } catch {
      this.errorMessage = 'No se pudo generar el PDF del historial.';
    } finally {
      this.exportando = false;
    }
  }

  descargarExcel(): void {
    if (!this.reporte) return;
    this.exportando = true;
    try {
      this.exportService.descargarExcelJugador(this.reporte);
    } finally {
      this.exportando = false;
    }
  }

  nombreTipo(tipo: string): string {
    const nombres: Record<string, string> = {
      habilitacion: 'Habilitaciones',
      baja: 'Bajas',
      rechazo: 'Rechazos',
      transferencia: 'Transferencias',
      categoria: 'Categorías',
      dorsal: 'Cambios de dorsal',
      gol: 'Goles',
      sancion: 'Sanciones',
    };
    return nombres[tipo] ?? tipo.replace(/_/g, ' ');
  }

  iniciales(nombre: string): string {
    return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase();
  }

  volver(): void {
    this.location.back();
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private mensajeError(error: any, fallback: string): string {
    const mensaje = error?.error?.message;
    return Array.isArray(mensaje) ? mensaje.join(' ') : mensaje || fallback;
  }
}

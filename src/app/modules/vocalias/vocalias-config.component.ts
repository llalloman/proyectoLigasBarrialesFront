import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { LigasService } from '../../core/services/ligas.service';
import { Liga } from '../../core/models/liga.model';
import { MainNavComponent } from '../../shared/components/main-nav/main-nav.component';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { Campeonato } from '../campeonatos/campeonato.model';
import { CampeonatosService } from '../campeonatos/campeonatos.service';
import { ReglaVocalia, VocaliasService } from './vocalias.service';

@Component({
  selector: 'app-vocalias-config',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AppHeaderComponent, MainNavComponent],
  templateUrl: './vocalias-config.component.html',
  styleUrls: ['./vocalias-config.component.scss'],
})
export class VocaliasConfigComponent implements OnInit {
  volverPartidoId: number | null = null;
  parametrosRetorno: Record<string, string | number> = {};
  ligas: Liga[] = [];
  campeonatos: Campeonato[] = [];
  ligaId: number | null = null;
  campeonatoId: number | null = null;
  reglaLiga: ReglaVocalia | null = null;
  reglamentoGuardado: ReglaVocalia | null = null;
  formularioLiga: ReglaVocalia = { minutosPorTiempo: 35, maxCambios: null, minTitulares: 5, maxTitulares: 8 };
  formularioCampeonato: ReglaVocalia = { minutosPorTiempo: 35, maxCambios: null, minTitulares: 5, maxTitulares: 8 };
  ilimitadosLiga = true;
  ilimitadosCampeonato = true;
  cargando = true;
  cargandoLiga = false;
  cargandoCampeonato = false;
  guardandoLiga = false;
  guardandoCampeonato = false;
  error = '';
  exito = '';

  constructor(
    private readonly ruta: ActivatedRoute,
    private readonly auth: AuthService,
    private readonly ligasService: LigasService,
    private readonly campeonatosService: CampeonatosService,
    private readonly vocaliasService: VocaliasService,
  ) {}

  get puedeAdministrar(): boolean {
    return ['master', 'directivo_liga'].includes(this.auth.getCurrentUser()?.rol?.nombre ?? '');
  }

  get campeonatosDeLiga(): Campeonato[] {
    return this.campeonatos.filter(c => c.ligaId === this.ligaId);
  }

  ngOnInit(): void {
    this.parametrosRetorno = Object.fromEntries(Object.entries(this.ruta.snapshot.queryParams)
      .filter(([clave]) => clave.startsWith('volver') || clave === 'campeonatoId'));
    const partidoSolicitado = Number(this.ruta.snapshot.queryParamMap.get('partidoId'));
    this.volverPartidoId = Number.isInteger(partidoSolicitado) && partidoSolicitado > 0 ? partidoSolicitado : null;
    const usuario = this.auth.getCurrentUser();
    if (!this.puedeAdministrar) {
      this.error = 'Solo un directivo puede configurar las reglas de vocalía.';
      this.cargando = false;
      return;
    }
    if (usuario?.rol?.nombre === 'directivo_liga' && !usuario.ligaId) {
      this.error = 'Tu usuario no tiene una liga asignada.';
      this.cargando = false;
      return;
    }
    const ligas$ = usuario?.rol?.nombre === 'master'
      ? this.ligasService.getAll()
      : this.ligasService.getById(usuario!.ligaId!).pipe(map(liga => [liga]));
    forkJoin({ ligas: ligas$, campeonatos: this.campeonatosService.getAll() }).subscribe({
      next: ({ ligas, campeonatos }) => {
        this.ligas = ligas.filter(liga => liga.activo);
        this.campeonatos = campeonatos.filter(campeonato => campeonato.activo);
        const solicitado = Number(this.ruta.snapshot.queryParamMap.get('campeonatoId'));
        const campeonato = this.campeonatos.find(c => c.id === solicitado && this.ligas.some(l => l.id === c.ligaId));
        this.ligaId = campeonato?.ligaId ?? (usuario?.rol?.nombre === 'directivo_liga' ? usuario.ligaId! : null);
        this.cargando = false;
        if (this.ligaId) this.seleccionarLiga(campeonato?.id);
      },
      error: e => { this.error = this.mensaje(e); this.cargando = false; },
    });
  }

  seleccionarLiga(campeonatoPreferido?: number): void {
    this.error = ''; this.exito = '';
    this.campeonatoId = null;
    this.reglamentoGuardado = null;
    this.reglaLiga = null;
    this.formularioLiga = { minutosPorTiempo: 35, maxCambios: null, minTitulares: 5, maxTitulares: 8 };
    this.formularioCampeonato = { minutosPorTiempo: 35, maxCambios: null, minTitulares: 5, maxTitulares: 8 };
    this.ilimitadosLiga = true;
    this.ilimitadosCampeonato = true;
    if (!this.ligaId) return;
    const ligaConsultada = this.ligaId;
    this.cargandoLiga = true;
    this.vocaliasService.reglaLiga(ligaConsultada).subscribe({
      next: regla => {
        if (this.ligaId !== ligaConsultada) return;
        this.reglaLiga = regla;
        if (regla) {
          this.formularioLiga = { minutosPorTiempo: regla.minutosPorTiempo, maxCambios: regla.maxCambios,
            minTitulares: regla.minTitulares, maxTitulares: regla.maxTitulares };
          this.ilimitadosLiga = regla.maxCambios === null;
          this.aplicarPredeterminado();
        }
        this.cargandoLiga = false;
        if (campeonatoPreferido) {
          this.campeonatoId = campeonatoPreferido;
          this.seleccionarCampeonato();
        }
      },
      error: e => { if (this.ligaId === ligaConsultada) { this.error = this.mensaje(e); this.cargandoLiga = false; } },
    });
  }

  seleccionarCampeonato(): void {
    this.error = ''; this.exito = '';
    this.reglamentoGuardado = null;
    if (!this.campeonatoId) return;
    const campeonatoConsultado = this.campeonatoId;
    this.cargandoCampeonato = true;
    this.vocaliasService.reglamento(campeonatoConsultado).subscribe({
      next: regla => {
        if (this.campeonatoId !== campeonatoConsultado) return;
        this.reglamentoGuardado = regla;
        if (regla) {
          this.formularioCampeonato = { minutosPorTiempo: regla.minutosPorTiempo, maxCambios: regla.maxCambios,
            minTitulares: regla.minTitulares, maxTitulares: regla.maxTitulares };
          this.ilimitadosCampeonato = regla.maxCambios === null;
        } else this.aplicarPredeterminado();
        this.cargandoCampeonato = false;
      },
      error: e => { if (this.campeonatoId === campeonatoConsultado) { this.error = this.mensaje(e); this.cargandoCampeonato = false; } },
    });
  }

  aplicarPredeterminado(): void {
    const base = this.reglaLiga ?? { minutosPorTiempo: 35, maxCambios: null, minTitulares: 5, maxTitulares: 8 };
    this.formularioCampeonato = { minutosPorTiempo: base.minutosPorTiempo, maxCambios: base.maxCambios,
      minTitulares: base.minTitulares, maxTitulares: base.maxTitulares };
    this.ilimitadosCampeonato = base.maxCambios === null;
  }

  private datosValidos(regla: ReglaVocalia, ilimitados: boolean): boolean {
    return Number.isInteger(regla.minutosPorTiempo) && regla.minutosPorTiempo >= 1 && regla.minutosPorTiempo <= 120
      && Number.isInteger(regla.minTitulares) && Number.isInteger(regla.maxTitulares)
      && regla.minTitulares >= 1 && regla.maxTitulares <= 30 && regla.minTitulares <= regla.maxTitulares
      && (ilimitados || (regla.maxCambios !== null && Number.isInteger(regla.maxCambios)
        && regla.maxCambios >= 0 && regla.maxCambios <= 100));
  }

  private datosParaGuardar(regla: ReglaVocalia, ilimitados: boolean): ReglaVocalia {
    return { minutosPorTiempo: regla.minutosPorTiempo, maxCambios: ilimitados ? null : regla.maxCambios,
      minTitulares: regla.minTitulares, maxTitulares: regla.maxTitulares };
  }

  guardarLiga(): void {
    if (!this.ligaId || this.guardandoLiga || !this.datosValidos(this.formularioLiga, this.ilimitadosLiga)) {
      this.error = 'Revisa la duración (1–120), los cambios (0–100 o ilimitados) y el rango de titulares (1–30; mínimo no mayor al máximo).';
      return;
    }
    this.guardandoLiga = true; this.error = ''; this.exito = '';
    const ligaGuardada = this.ligaId;
    this.vocaliasService.guardarReglaLiga(ligaGuardada, this.datosParaGuardar(this.formularioLiga, this.ilimitadosLiga)).subscribe({
      next: regla => {
        this.guardandoLiga = false;
        if (this.ligaId === ligaGuardada) {
          this.reglaLiga = regla;
          this.exito = 'Predeterminado de la liga guardado. No cambia campeonatos ya configurados.';
        }
      },
      error: e => { this.guardandoLiga = false; this.error = this.mensaje(e); },
    });
  }

  guardarCampeonato(): void {
    if (!this.campeonatoId || this.cargandoCampeonato || this.guardandoCampeonato || this.reglamentoGuardado?.bloqueado) return;
    if (!this.datosValidos(this.formularioCampeonato, this.ilimitadosCampeonato)) {
      this.error = 'Revisa la duración (1–120), los cambios (0–100 o ilimitados) y el rango de titulares (1–30; mínimo no mayor al máximo).';
      return;
    }
    this.guardandoCampeonato = true; this.error = ''; this.exito = '';
    const campeonatoGuardado = this.campeonatoId;
    this.vocaliasService.guardarReglamento(campeonatoGuardado, this.datosParaGuardar(this.formularioCampeonato, this.ilimitadosCampeonato)).subscribe({
      next: regla => {
        this.guardandoCampeonato = false;
        if (this.campeonatoId === campeonatoGuardado) {
          this.reglamentoGuardado = { ...regla, bloqueado: false };
          this.exito = 'Reglamento del campeonato guardado. Se aplicará a todos sus partidos.';
        }
      },
      error: e => {
        this.guardandoCampeonato = false;
        this.error = this.mensaje(e);
        this.vocaliasService.reglamento(campeonatoGuardado).subscribe({
          next: regla => { if (this.campeonatoId === campeonatoGuardado) this.reglamentoGuardado = regla; },
        });
      },
    });
  }

  private mensaje(error: any): string {
    const mensaje = error?.error?.message;
    return Array.isArray(mensaje) ? mensaje.join(' ') : mensaje ?? 'No se pudo completar la operación.';
  }
}

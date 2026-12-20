import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { MainNavComponent } from '../../shared/components/main-nav/main-nav.component';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { DetalleVocalia, EventoVocalia, JugadorVocalia, ReglaVocalia, VocaliasService } from './vocalias.service';

@Component({
  selector: 'app-vocalia-live', standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AppHeaderComponent, MainNavComponent],
  templateUrl: './vocalia-live.component.html', styleUrls: ['./vocalia-live.component.scss'],
})
export class VocaliaLiveComponent implements OnInit, OnDestroy {
  partidoId = 0; datos: DetalleVocalia | null = null;
  parametrosRetorno: Record<string, string | number> = {};
  cargando = false; procesando = false; error = ''; exito = '';
  regla: ReglaVocalia = { minutosPorTiempo: 35, maxCambios: null, minTitulares: 5, maxTitulares: 8 };
  reglamentoGuardado: ReglaVocalia | null = null;
  configuracionCargando = false;
  usuarios: Array<{ id: number; nombre: string; email: string; equipoId: number | null; rol: string }> = [];
  operadorId: number | null = null; tipoOperador: 'equipo_vocal' | 'reemplazo' = 'equipo_vocal'; motivoOperador = '';
  vocalEfectivoUsuarioId: number | null = null;
  titulares: Record<number, boolean> = {};
  motivoNoPresentacion = '';
  filtroTitulares: Record<number, string> = {};
  tipoEvento: 'gol' | 'amarilla' | 'doble_amarilla' | 'roja' | 'sustitucion' | 'incidencia' = 'gol';
  equipoEventoId: number | null = null; jugadorId: number | null = null; entranteId: number | null = null;
  tipoGol: 'normal' | 'penal' | 'autogol' = 'normal'; detalleEvento = '';
  periodoRevision: 1 | 2 = 2; minutoRevision = 35; segundoRevision = 0; motivoRevision = '';
  motivoAnulacion = ''; ajusteSegundos: number | null = null; motivoAjuste = '';
  pendienteEvento: any | null = null;
  relojVisible = 0; private sincronizadoEn = 0; private temporizador: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly route: ActivatedRoute, private readonly service: VocaliasService) {}
  ngOnInit(): void {
    this.partidoId = Number(this.route.snapshot.paramMap.get('partidoId'));
    this.parametrosRetorno = Object.fromEntries(Object.entries(this.route.snapshot.queryParams)
      .filter(([clave]) => clave.startsWith('volver') || clave === 'campeonatoId'));
    try { this.pendienteEvento = JSON.parse(sessionStorage.getItem(this.clavePendiente) ?? 'null'); } catch { this.pendienteEvento = null; }
    this.cargar();
    this.temporizador = setInterval(() => this.actualizarRelojLocal(), 1000);
  }
  ngOnDestroy(): void { if (this.temporizador) clearInterval(this.temporizador); }

  cargar(): void {
    this.cargando = true; this.error = '';
    this.service.detalle(this.partidoId).subscribe({
      next: datos => { this.actualizar(datos); this.cargando = false; if (datos.puedeAdministrar) this.cargarConfiguracion(); },
      error: e => { this.error = this.mensaje(e); this.cargando = false; },
    });
  }
  private actualizar(datos: DetalleVocalia): void {
    const eraRevision = this.datos?.sesion?.estado === 'revision';
    this.datos = datos;
    this.relojVisible = datos.segundoActual; this.sincronizadoEn = Date.now();
    if (datos.sesion?.estado === 'revision' && !eraRevision) {
      this.periodoRevision = 2; this.minutoRevision = Math.floor(datos.segundoActual / 60); this.segundoRevision = datos.segundoActual % 60;
    }
    this.titulares = Object.fromEntries(datos.jugadores.map(j => [j.jugadorId, j.titular]));
    if (datos.sesion?.estado === 'cerrada') this.vocalEfectivoUsuarioId = datos.sesion.vocalEfectivoId;
    if (!this.equipoEventoId) this.equipoEventoId = datos.partido.equipoLocalId;
  }
  private actualizarRelojLocal(): void {
    if (!this.datos?.sesion?.relojIniciadoEn) return;
    this.relojVisible = this.datos.segundoActual + Math.max(0, Math.floor((Date.now() - this.sincronizadoEn) / 1000));
  }
  private cargarConfiguracion(): void {
    const datos = this.datos;
    if (!datos) return;
    this.service.usuarios(this.partidoId).subscribe({ next: usuarios => this.usuarios = usuarios });
    if (datos.sesion) return;
    this.configuracionCargando = true;
    this.service.reglamento(datos.partido.campeonatoId).subscribe({
      next: regla => {
        this.reglamentoGuardado = regla;
        if (regla) this.regla = { minutosPorTiempo: regla.minutosPorTiempo, maxCambios: regla.maxCambios,
          minTitulares: regla.minTitulares, maxTitulares: regla.maxTitulares };
        this.configuracionCargando = false;
      },
      error: e => { this.configuracionCargando = false; this.error = this.mensaje(e); },
    });
  }
  private mensaje(e: any): string { const m = e?.error?.message; return Array.isArray(m) ? m.join(' ') : m ?? 'No se pudo completar la operación.'; }
  private get clavePendiente(): string { return `vocalia-pendiente-${this.partidoId}`; }
  private ejecutar(peticion: Observable<DetalleVocalia>, mensaje: string): void {
    this.procesando = true; this.error = ''; this.exito = '';
    peticion.subscribe({
      next: datos => { this.actualizar(datos); this.procesando = false; this.exito = mensaje; },
      error: e => { this.error = this.mensaje(e); this.procesando = false; if (e?.status === 409) this.cargar(); },
    });
  }
  get version(): number { return this.datos?.sesion?.version ?? 0; }
  get parametrosConfiguracion(): Record<string, string | number> {
    return { ...this.parametrosRetorno, campeonatoId: this.datos?.partido.campeonatoId ?? 0, partidoId: this.partidoId };
  }
  get enJuego(): boolean { return ['primer_tiempo', 'segundo_tiempo'].includes(this.datos?.sesion?.estado ?? ''); }
  get enRevision(): boolean { return this.datos?.sesion?.estado === 'revision'; }
  get puedeOperar(): boolean { return !!this.datos?.tieneControl && !this.procesando; }
  get puedeRegistrar(): boolean { return !this.procesando && (this.enJuego && !!this.datos?.tieneControl || this.enRevision && !!this.datos?.puedeAdministrar); }
  get jugadoresEquipo(): JugadorVocalia[] { return this.datos?.jugadores.filter(j => j.equipoId === this.equipoEventoId) ?? []; }
  get salientes(): JugadorVocalia[] { return this.enRevision ? this.jugadoresEquipo.filter(j => !j.suspendido) : this.jugadoresEquipo.filter(j => j.enCancha); }
  get entrantes(): JugadorVocalia[] { return this.enRevision ? this.jugadoresEquipo.filter(j => !j.suspendido) : this.jugadoresEquipo.filter(j => !j.participo && !j.suspendido && !j.expulsado); }
  get candidatosEvento(): JugadorVocalia[] { return ['gol','sustitucion'].includes(this.tipoEvento) ? this.salientes : this.jugadoresEquipo; }
  get usuariosOperador() { return this.tipoOperador === 'equipo_vocal'
    ? this.usuarios.filter(u => u.equipoId === this.datos?.vocaliaProgramada?.equipoVocalId) : this.usuarios; }
  get usuariosVocalEfectivo() { return this.usuarios.filter(u => ['master','directivo_liga'].includes(u.rol)
    || this.datos?.autorizaciones.some(a => a.usuarioId === u.id)); }
  cambiosUsados(equipoId: number): number { return this.datos?.eventos.filter(e => e.activo && e.tipo === 'sustitucion' && e.equipoId === equipoId).length ?? 0; }
  titularesSeleccionados(equipoId: number): number {
    return this.datos?.jugadores.filter(j => j.equipoId === equipoId && this.titulares[j.jugadorId]).length ?? 0;
  }
  presentesConstatados(equipoId: number): JugadorVocalia[] {
    return this.datos?.jugadores.filter(j => j.equipoId === equipoId && j.presenteConstatado) ?? [];
  }
  get titularesValidos(): boolean {
    const datos = this.datos;
    if (!datos?.sesion) return false;
    return [datos.partido.equipoLocalId, datos.partido.equipoVisitanteId].every(equipoId => {
      const cantidad = this.titularesSeleccionados(equipoId);
      return cantidad >= datos.sesion!.minTitulares && cantidad <= datos.sesion!.maxTitulares;
    });
  }
  get titularesGuardadosValidos(): boolean {
    const datos = this.datos;
    if (!datos?.sesion) return false;
    return [datos.partido.equipoLocalId, datos.partido.equipoVisitanteId].every(equipoId => {
      const cantidad = datos.jugadores.filter(j => j.equipoId === equipoId && j.titular).length;
      return cantidad >= datos.sesion!.minTitulares && cantidad <= datos.sesion!.maxTitulares;
    });
  }
  get titularesSinGuardar(): boolean {
    return this.datos?.jugadores.some(j => !!this.titulares[j.jugadorId] !== j.titular) ?? false;
  }
  get noPresentacionCalculada(): 'ninguno' | 'local' | 'visitante' | 'ambos' {
    const datos = this.datos;
    if (!datos?.sesion) return 'ninguno';
    const faltaLocal = this.titularesSeleccionados(datos.partido.equipoLocalId) < datos.sesion.minTitulares;
    const faltaVisitante = this.titularesSeleccionados(datos.partido.equipoVisitanteId) < datos.sesion.minTitulares;
    return faltaLocal && faltaVisitante ? 'ambos' : faltaLocal ? 'local' : faltaVisitante ? 'visitante' : 'ninguno';
  }
  jugadoresFiltrados(equipoId: number): JugadorVocalia[] {
    const filtro = (this.filtroTitulares[equipoId] ?? '').trim().toLocaleLowerCase();
    return this.datos?.jugadores.filter(j => j.equipoId === equipoId &&
      (!filtro || `${j.numeroCancha ?? ''} ${j.nombre}`.toLocaleLowerCase().includes(filtro))) ?? [];
  }
  nombreJugador(id: number | null): string { return this.datos?.jugadores.find(j => j.jugadorId === id)?.nombre ?? (id ? `Jugador #${id}` : '—'); }
  nombreEquipo(id: number | null): string {
    if (id === this.datos?.partido.equipoLocalId) return this.datos?.partido.equipoLocal?.nombre ?? 'Local';
    if (id === this.datos?.partido.equipoVisitanteId) return this.datos?.partido.equipoVisitante?.nombre ?? 'Visitante';
    return '—';
  }
  tiempo(segundos: number, periodo?: number | null): string {
    const limite = (this.datos?.sesion?.minutosPorTiempo ?? this.regla.minutosPorTiempo) * 60;
    const estado = this.datos?.sesion?.estado;
    const primero = periodo === 1 || (periodo == null && (['primer_tiempo', 'descanso'].includes(estado ?? '') || (estado === 'revision' && segundos < limite)));
    const base = primero ? limite : limite * 2;
    if (segundos > base) { const extra = segundos - base; return `${base / 60}+${Math.floor(extra / 60)}:${String(extra % 60).padStart(2, '0')}`; }
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
  }
  cambiarEquipo(): void { this.jugadorId = null; this.entranteId = null; }
  cambiarTipo(): void { this.jugadorId = null; this.entranteId = null; }
  preparar(): void {
    if (!this.reglamentoGuardado || this.configuracionCargando) {
      this.error = 'Configura primero el reglamento de este campeonato.';
      return;
    }
    this.ejecutar(this.service.preparar(this.partidoId), 'Vocalía preparada.');
  }
  asignarOperador(): void {
    if (!this.operadorId) return;
    this.ejecutar(this.service.operador(this.partidoId, this.operadorId, this.tipoOperador, this.motivoOperador), 'Operador asignado.');
  }
  tomarControl(): void { this.ejecutar(this.service.tomarControl(this.partidoId), 'Control asignado al directivo.'); }
  revocar(usuarioId: number): void { this.ejecutar(this.service.revocar(this.partidoId, usuarioId), 'Permiso revocado.'); }
  nombreUsuario(id: number): string { return this.usuarios.find(u => u.id === id)?.nombre ?? `Usuario #${id}`; }
  guardarTitulares(): void {
    const ids = Object.keys(this.titulares).filter(id => this.titulares[Number(id)]).map(Number);
    this.ejecutar(this.service.titulares(this.partidoId, ids, this.version), 'Titulares guardados.');
  }
  declararNoPresentacion(): void {
    if (!(this.datos?.puedeAdministrar || this.datos?.tieneControl) || this.noPresentacionCalculada === 'ninguno' || this.motivoNoPresentacion.trim().length < 10) return;
    const presentes = Object.keys(this.titulares).filter(id => this.titulares[Number(id)]).map(Number);
    const resultado = this.noPresentacionCalculada === 'local' ? '0–3'
      : this.noPresentacionCalculada === 'visitante' ? '3–0' : '0–0, sin puntos para ambos';
    if (!confirm(`¿Confirmar no presentación y cerrar el partido con resultado ${resultado}? Esta acción no inicia el cronómetro.`)) return;
    this.ejecutar(this.service.declararNoPresentacion(this.partidoId, presentes, this.motivoNoPresentacion.trim(), this.version), 'No presentación registrada.');
  }
  reloj(accion: 'iniciar' | 'descanso' | 'segundo_tiempo' | 'final'): void {
    this.ejecutar(this.service.reloj(this.partidoId, accion, this.version), 'Cronómetro actualizado.');
  }
  registrar(): void {
    if (this.pendienteEvento) { this.error = 'Hay una novedad pendiente. Reinténtala o descártala antes de registrar otra.'; return; }
    if (this.enRevision && (this.motivoRevision.trim().length < 5 || !Number.isInteger(this.minutoRevision) || !Number.isInteger(this.segundoRevision) || this.segundoRevision < 0 || this.segundoRevision > 59)) {
      this.error = 'Indica periodo, minuto, segundo y un motivo de corrección de al menos 5 caracteres.'; return;
    }
    if (!this.equipoEventoId || (this.tipoEvento !== 'incidencia' && !this.jugadorId) || (this.tipoEvento === 'sustitucion' && !this.entranteId)) return;
    const payload = { version: this.version, tipo: this.tipoEvento, equipoId: this.equipoEventoId,
      jugadorId: this.jugadorId, jugadorEntranteId: this.entranteId, tipoGol: this.tipoGol,
      detalle: this.detalleEvento, solicitudId: crypto.randomUUID(),
      ...(this.enRevision ? { periodo: this.periodoRevision, segundoJuego: this.minutoRevision * 60 + this.segundoRevision,
        motivoCorreccion: this.motivoRevision.trim() } : {}) };
    this.pendienteEvento = payload;
    sessionStorage.setItem(this.clavePendiente, JSON.stringify(payload));
    this.reintentarEvento();
  }
  reintentarEvento(): void {
    if (!this.pendienteEvento || this.procesando) return;
    this.pendienteEvento.version = this.version;
    sessionStorage.setItem(this.clavePendiente, JSON.stringify(this.pendienteEvento));
    this.procesando = true; this.error = ''; this.exito = '';
    this.service.evento(this.partidoId, this.pendienteEvento).subscribe({
      next: datos => {
        this.actualizar(datos); this.procesando = false; this.exito = 'Novedad registrada.';
        this.pendienteEvento = null; sessionStorage.removeItem(this.clavePendiente);
        this.jugadorId = null; this.entranteId = null; this.detalleEvento = '';
      },
      error: e => { this.error = this.mensaje(e); this.procesando = false; if (e?.status === 409) this.cargar(); },
    });
  }
  descartarPendiente(): void {
    if (!confirm('¿Descartar esta novedad pendiente? Comprueba antes si aparece en el historial.')) return;
    this.pendienteEvento = null; sessionStorage.removeItem(this.clavePendiente);
  }
  anular(evento: EventoVocalia): void {
    if (this.motivoAnulacion.trim().length < 5) { this.error = 'Escribe un motivo de al menos 5 caracteres.'; return; }
    this.ejecutar(this.service.anular(this.partidoId, evento.id, this.motivoAnulacion.trim(), this.version), 'Novedad anulada.');
    this.motivoAnulacion = '';
  }
  ajustar(): void {
    if (this.ajusteSegundos === null || this.motivoAjuste.trim().length < 5) return;
    this.ejecutar(this.service.ajustarReloj(this.partidoId, this.ajusteSegundos, this.motivoAjuste, this.version), 'Reloj ajustado.');
  }
  cerrar(): void {
    if (!this.vocalEfectivoUsuarioId) { this.error = 'Selecciona quién realizó efectivamente la vocalía.'; return; }
    if (!confirm('¿Confirmar marcador, planilla e incidencias como resultado oficial?')) return;
    this.ejecutar(this.service.cerrar(this.partidoId, this.version, this.vocalEfectivoUsuarioId), 'Acta y resultado consolidados.');
  }
}

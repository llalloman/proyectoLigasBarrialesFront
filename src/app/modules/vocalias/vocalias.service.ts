import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ReglaVocalia { minutosPorTiempo: number; maxCambios: number | null; minTitulares: number; maxTitulares: number; bloqueado?: boolean; }
export interface JugadorVocalia {
  id: number; jugadorId: number; equipoId: number; nombre: string; numeroCancha: number | null;
  titular: boolean; enCancha: boolean; participo: boolean; salio: boolean; expulsado: boolean; suspendido: boolean;
  presenteConstatado: boolean;
}
export interface EventoVocalia {
  id: number; tipo: string; equipoId: number | null; jugadorId: number | null; jugadorEntranteId: number | null;
  tipoGol: string | null; segundoJuego: number; periodo: number | null; detalle: string | null; motivoCorreccion: string | null; creadoPor: number;
  activo: boolean; registradoEn: string; creadoPorNombre: string; motivoAnulacion: string | null;
}
export interface DetalleVocalia {
  partido: any; campeonato: any; sesion: {
    id: number; partidoId: number; estado: string; operadorId: number | null; vocalEfectivoId: number | null; version: number;
    minutosPorTiempo: number; maxCambios: number | null; minTitulares: number; maxTitulares: number;
    segundosAcumulados: number; relojIniciadoEn: string | null;
  } | null;
  vocaliaProgramada: any | null;
  autorizaciones: Array<{ usuarioId: number; activo: boolean; tipo: string }>;
  marcador: { local: number; visitante: number };
  operadorNombre: string | null;
  segundoActual: number; jugadores: JugadorVocalia[]; eventos: EventoVocalia[];
  puedeAdministrar: boolean; tieneControl: boolean;
}

@Injectable({ providedIn: 'root' })
export class VocaliasService {
  private readonly base = `${environment.apiUrl}/vocalias`;
  constructor(private readonly http: HttpClient) {}
  listar(): Observable<Array<{ sesion: DetalleVocalia['sesion']; partido: any }>> { return this.http.get<Array<{ sesion: DetalleVocalia['sesion']; partido: any }>>(this.base); }
  detalle(id: number): Observable<DetalleVocalia> { return this.http.get<DetalleVocalia>(`${this.base}/${id}`); }
  preparar(id: number): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/preparar`, {}); }
  reglaLiga(ligaId: number): Observable<ReglaVocalia | null> { return this.http.get<ReglaVocalia | null>(`${this.base}/regla-liga/${ligaId}`); }
  guardarReglaLiga(ligaId: number, regla: ReglaVocalia): Observable<ReglaVocalia> { return this.http.patch<ReglaVocalia>(`${this.base}/regla-liga/${ligaId}`, regla); }
  reglamento(campeonatoId: number): Observable<ReglaVocalia | null> { return this.http.get<ReglaVocalia | null>(`${this.base}/reglamento/${campeonatoId}`); }
  guardarReglamento(campeonatoId: number, regla: ReglaVocalia): Observable<ReglaVocalia> { return this.http.patch<ReglaVocalia>(`${this.base}/reglamento/${campeonatoId}`, regla); }
  usuarios(id: number): Observable<Array<{ id: number; nombre: string; email: string; equipoId: number | null; rol: string }>> { return this.http.get<Array<{ id: number; nombre: string; email: string; equipoId: number | null; rol: string }>>(`${this.base}/${id}/usuarios`); }
  operador(id: number, usuarioId: number, tipo: string, motivo: string): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/operador`, { usuarioId, tipo, motivo }); }
  revocar(id: number, usuarioId: number): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/operador/${usuarioId}/revocar`, {}); }
  tomarControl(id: number): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/tomar-control`, {}); }
  titulares(id: number, titulares: number[], version: number): Observable<DetalleVocalia> { return this.http.patch<DetalleVocalia>(`${this.base}/${id}/titulares`, { titulares, version }); }
  declararNoPresentacion(id: number, presentes: number[], motivo: string, version: number): Observable<DetalleVocalia> {
    return this.http.post<DetalleVocalia>(`${this.base}/${id}/no-presentacion`, { presentes, motivo, version });
  }
  reloj(id: number, accion: string, version: number): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/reloj/${accion}`, { version }); }
  ajustarReloj(id: number, segundos: number, motivo: string, version: number): Observable<DetalleVocalia> { return this.http.patch<DetalleVocalia>(`${this.base}/${id}/reloj`, { segundos, motivo, version }); }
  evento(id: number, data: any): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/eventos`, data); }
  anular(id: number, eventoId: number, motivo: string, version: number): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/eventos/${eventoId}/anular`, { motivo, version }); }
  cerrar(id: number, version: number, vocalEfectivoUsuarioId: number): Observable<DetalleVocalia> { return this.http.post<DetalleVocalia>(`${this.base}/${id}/cerrar`, { version, vocalEfectivoUsuarioId }); }
}

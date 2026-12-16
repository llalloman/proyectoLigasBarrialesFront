import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MainNavComponent } from '../../shared/components/main-nav/main-nav.component';
import { AppHeaderComponent } from '../../shared/components/app-header/app-header.component';
import { VocaliasService } from './vocalias.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-vocalias-list', standalone: true, imports: [CommonModule, RouterLink, AppHeaderComponent, MainNavComponent],
  template: `
    <app-header></app-header>
    <app-main-nav></app-main-nav>
    <main class="pagina">
      <nav class="volver"><a routerLink="/partidos" [queryParams]="parametrosRetorno">← Volver a partidos</a></nav>
      <header class="encabezado"><div><h1>Vocalías en vivo</h1><p>Partidos preparados para operar o revisar.</p></div><a *ngIf="puedeAdministrar" routerLink="/vocalias/configuracion" [queryParams]="parametrosRetorno">Configurar reglamentos</a></header>
      <p class="error" *ngIf="error">{{ error }}</p>
      <p *ngIf="cargando">Cargando vocalías…</p>
      <p *ngIf="!cargando && !sesiones.length && !error">Aún no tienes partidos preparados. Un directivo puede prepararlos desde la lista de partidos.</p>
      <div class="tarjetas">
        <a class="tarjeta" *ngFor="let item of sesiones" [routerLink]="['/vocalias', item.partido?.id]" [queryParams]="parametrosRetorno">
          <strong>{{ item.partido?.equipoLocal?.nombre }} vs {{ item.partido?.equipoVisitante?.nombre }}</strong>
          <span>{{ item.partido?.fechaPartido | date:'dd/MM/yyyy' }} · {{ item.partido?.horaPartido }} · {{ item.partido?.categoria?.nombre }}</span>
          <small>{{ item.sesion?.estado }}</small>
        </a>
      </div>
    </main>
  `,
  styles: [`
    :host{display:block;width:100%;min-width:0;background:#f5f7fa}.pagina{width:min(100%,1200px);margin:24px auto;padding:0 24px 40px;color:#2c3e50}h1{margin:0 0 6px}p{margin:4px 0 18px}
    .tarjetas{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
    .tarjeta{display:flex;flex-direction:column;gap:8px;padding:16px;border:1px solid #cedbea;border-radius:10px;background:white;text-decoration:none;color:inherit}
    .tarjeta:hover{border-color:#2378be}.tarjeta small{text-transform:capitalize;color:#2568a2}.error{color:#b42318}
    .encabezado{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap}.encabezado a{padding:10px 15px;border-radius:7px;background:#3498db;color:#fff;font-size:.9rem;font-weight:600;text-decoration:none}.encabezado a:hover{background:#2980b9}
    .volver{margin-bottom:16px}.volver a{color:#3278ad;font-size:.9rem;font-weight:600;text-decoration:none}.volver a:hover{text-decoration:underline}
  `],
})
export class VocaliasListComponent implements OnInit {
  sesiones: Array<{ sesion: any; partido: any }> = [];
  parametrosRetorno: Record<string, string | number> = {};
  cargando = true; error = '';
  constructor(private readonly service: VocaliasService, private readonly auth: AuthService, private readonly route: ActivatedRoute) {}
  get puedeAdministrar(): boolean { return ['master', 'directivo_liga'].includes(this.auth.getCurrentUser()?.rol?.nombre ?? ''); }
  ngOnInit(): void {
    this.parametrosRetorno = Object.fromEntries(Object.entries(this.route.snapshot.queryParams)
      .filter(([clave]) => clave.startsWith('volver') || clave === 'campeonatoId'));
    this.service.listar().subscribe({
      next: datos => { this.sesiones = datos.filter(item => !!item.partido); this.cargando = false; },
      error: e => { this.error = e?.error?.message ?? 'No se pudieron cargar las vocalías.'; this.cargando = false; },
    });
  }
}

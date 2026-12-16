import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="page-header">
      <h1>Sistema de Ligas Barriales</h1>
      <div class="user-info" *ngIf="user$ | async as user">
        <span>{{ user.nombre }}</span>
        <span class="user-role">({{ user.rol.nombre }})</span>
        <button type="button" class="btn-logout" (click)="logout()">Cerrar sesión</button>
      </div>
    </header>
  `,
  styles: [`
    :host { display: block; width: 100%; }
    .page-header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 1rem 2rem; background: #2c3e50; color: #fff; box-shadow: 0 2px 4px rgba(0,0,0,.1); }
    h1 { margin: 0; font-size: 1.5rem; }
    .user-info { display: flex; align-items: center; gap: 1rem; }
    .user-role { color: #95a5a6; font-size: .9rem; }
    .btn-logout { padding: .5rem 1rem; border: 0; border-radius: 4px; background: #e74c3c; color: #fff; font: inherit; font-size: .9rem; cursor: pointer; }
    .btn-logout:hover { background: #c0392b; }
    .btn-logout:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    @media (max-width: 720px) { .page-header { flex-wrap: wrap; padding: .85rem 1rem; } h1 { font-size: 1.2rem; } .user-info { flex-wrap: wrap; gap: .5rem; } }
  `],
})
export class AppHeaderComponent {
  readonly user$ = this.authService.currentUser$;

  constructor(private readonly authService: AuthService) {}

  logout(): void { this.authService.logout(); }
}

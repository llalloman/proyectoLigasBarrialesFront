import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CategoriaPublica, GoleadorPublico, PublicoService } from './publico.service';

@Component({ selector: 'app-publico-goleadores', templateUrl: './publico-goleadores.component.html', styleUrls: ['./publico.component.scss'] })
export class PublicoGoleadoresComponent implements OnInit, OnDestroy {
  ligaId = 0; campeonatoId = 0; categorias: CategoriaPublica[] = []; categoriaId = 0;
  goleadores: GoleadorPublico[] = []; cargando = true; error = '';
  private refresco?: ReturnType<typeof setInterval>;
  get hayProvisional(): boolean { return this.goleadores.some(goleador => goleador.provisional); }
  constructor(private readonly route: ActivatedRoute, private readonly publicoService: PublicoService) {}

  ngOnInit(): void {
    this.ligaId = Number(this.route.snapshot.paramMap.get('ligaId')); this.campeonatoId = Number(this.route.snapshot.paramMap.get('campeonatoId'));
    if (!this.ligaId || !this.campeonatoId) { this.error = 'Campeonato no válido.'; this.cargando = false; return; }
    this.publicoService.listarCategorias(this.campeonatoId).subscribe({
      next: categorias => { this.categorias = categorias; if (!categorias.length) { this.cargando = false; return; } this.categoriaId = categorias[0].id; this.cargarGoleadores(); },
      error: () => { this.error = 'No se pudieron cargar las categorías.'; this.cargando = false; },
    });
    this.refresco = setInterval(() => { if (!document.hidden && !this.cargando && this.categoriaId) this.cargarGoleadores(true); }, 20000);
  }

  ngOnDestroy(): void { if (this.refresco) clearInterval(this.refresco); }

  cambiarCategoria(valor: string): void { this.categoriaId = Number(valor); this.cargarGoleadores(); }
  private cargarGoleadores(silencioso = false): void {
    if (!silencioso) this.cargando = true;
    const categoriaId = this.categoriaId;
    this.publicoService.listarGoleadores(this.campeonatoId, categoriaId).subscribe({
      next: goleadores => { if (this.categoriaId === categoriaId) { this.goleadores = goleadores; this.cargando = false; } },
      error: () => { if (!silencioso) { this.error = 'No se pudieron cargar los goleadores.'; this.cargando = false; } },
    });
  }
}

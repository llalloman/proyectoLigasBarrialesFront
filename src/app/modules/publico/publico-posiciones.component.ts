import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CategoriaPublica, EtapaPublica, FilaPosicionPublica, PublicoService } from './publico.service';

@Component({
  selector: 'app-publico-posiciones',
  templateUrl: './publico-posiciones.component.html',
  styleUrls: ['./publico.component.scss'],
})
export class PublicoPosicionesComponent implements OnInit, OnDestroy {
  ligaId = 0;
  campeonatoId = 0;
  categorias: CategoriaPublica[] = [];
  etapas: EtapaPublica[] = [];
  categoriaId = 0;
  etapa = '';
  tabla: FilaPosicionPublica[] = [];
  tablasGrupos: { grupoId: number; nombre: string; tabla: FilaPosicionPublica[] }[] = [];
  cargando = true;
  error = '';
  private refresco?: ReturnType<typeof setInterval>;
  get hayProvisional(): boolean {
    return this.tabla.some(fila => fila.provisional) || this.tablasGrupos.some(grupo => grupo.tabla.some(fila => fila.provisional));
  }

  constructor(private readonly route: ActivatedRoute, private readonly publicoService: PublicoService) {}

  ngOnInit(): void {
    this.ligaId = Number(this.route.snapshot.paramMap.get('ligaId'));
    this.campeonatoId = Number(this.route.snapshot.paramMap.get('campeonatoId'));
    if (!this.ligaId || !this.campeonatoId) { this.error = 'Campeonato no válido.'; this.cargando = false; return; }
    this.publicoService.listarCategorias(this.campeonatoId).subscribe({
      next: categorias => {
        this.categorias = categorias;
        if (!categorias.length) { this.cargando = false; return; }
        this.categoriaId = categorias[0].id;
        this.cargarEtapas();
      },
      error: () => { this.error = 'No se pudieron cargar las categorías.'; this.cargando = false; },
    });
    this.refresco = setInterval(() => { if (!document.hidden && !this.cargando && this.etapa) this.cargarTabla(true); }, 20000);
  }

  ngOnDestroy(): void { if (this.refresco) clearInterval(this.refresco); }

  cambiarCategoria(valor: string): void { this.categoriaId = Number(valor); this.tabla = []; this.cargarEtapas(); }
  cambiarEtapa(valor: string): void { this.etapa = valor; this.cargarTabla(); }

  private cargarEtapas(): void {
    this.cargando = true;
    this.publicoService.listarEtapasDetalle(this.campeonatoId, this.categoriaId).subscribe({
      next: etapas => {
        this.etapas = etapas;
        this.etapa = (etapas.find(item => item.estado === 'actual') ?? etapas[etapas.length - 1])?.nombre ?? '';
        this.etapa ? this.cargarTabla() : this.cargando = false;
      },
      error: () => { this.error = 'No se pudieron cargar las etapas.'; this.cargando = false; },
    });
  }

  private cargarTabla(silencioso = false): void {
    if (!silencioso) {
      this.cargando = true;
      this.tabla = [];
      this.tablasGrupos = [];
    }
    const categoriaId = this.categoriaId, etapa = this.etapa;
    const etapaSeleccionada = this.etapas.find(item => item.nombre === this.etapa);
    if (etapaSeleccionada?.grupos.length) {
      forkJoin(etapaSeleccionada.grupos.map(grupo =>
        this.publicoService.consultarPosiciones(this.campeonatoId, this.categoriaId, this.etapa, grupo.id),
      )).subscribe({
        next: tablas => {
          if (this.categoriaId !== categoriaId || this.etapa !== etapa) return;
          this.tablasGrupos = etapaSeleccionada.grupos.map((grupo, indice) => ({
            grupoId: grupo.id,
            nombre: grupo.nombre,
            tabla: tablas[indice],
          }));
          this.cargando = false;
        },
        error: () => { if (!silencioso) { this.error = 'No se pudieron cargar las tablas de posiciones.'; this.cargando = false; } },
      });
      return;
    }
    this.publicoService.consultarPosiciones(this.campeonatoId, this.categoriaId, this.etapa).subscribe({
      next: tabla => { if (this.categoriaId === categoriaId && this.etapa === etapa) { this.tabla = tabla; this.cargando = false; } },
      error: () => { if (!silencioso) { this.error = 'No se pudo cargar la tabla de posiciones.'; this.cargando = false; } },
    });
  }
}

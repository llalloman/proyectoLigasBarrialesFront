import { Injectable } from '@angular/core'; import pdfMake from 'pdfmake/build/pdfmake'; import pdfFonts from 'pdfmake/build/vfs_fonts'; import * as XLSX from 'xlsx'; import { Partido } from './partido.model';
(pdfMake as any).vfs = pdfFonts;
export interface PartidosExport { liga: string; ligaImagen?: string; campeonato: string; categoria: string; etapa: string; jornada?: number | null; fechaDesde?: string; fechaHasta?: string; partidos: Partido[]; }
@Injectable({ providedIn: 'root' }) export class PartidosExportService {
  pdf(d: PartidosExport) { const rows = [['Jornada', 'Local', 'Resultado', 'Visitante', 'Estado'].map(t => ({ text: t, style: 'h' })), ...d.partidos.map(p => [String(p.jornada), p.equipoLocal?.nombre ?? '', p.estado === 'jugado' ? `${p.golesLocal} - ${p.golesVisitante}` : 'VS', p.equipoVisitante?.nombre ?? '', p.estado])]; pdfMake.createPdf({ content: [{ text: 'RESULTADOS Y PARTIDOS', style: 't', alignment: 'center' }, { text: `${d.liga} · ${d.campeonato} · ${d.categoria} · ${d.etapa}`, alignment: 'center', margin: [0, 4, 0, 14] }, { table: { headerRows: 1, widths: [55, '*', 65, '*', 75], body: rows } }], styles: { t: { bold: true, fontSize: 17 }, h: { bold: true, color: '#fff', fillColor: '#243B5A' } } } as any).download(this.nombre(d) + '.pdf'); }
  excel(d: PartidosExport) { const h = XLSX.utils.aoa_to_sheet([['RESULTADOS Y PARTIDOS'], ['Liga', d.liga], ['Campeonato', d.campeonato], ['Categoría', d.categoria], ['Etapa', d.etapa], ['Jornada', d.jornada ?? 'Todas'], [], ['Jornada', 'Local', 'Goles local', 'Goles visitante', 'Visitante', 'Estado', 'Fecha', 'Hora'], ...d.partidos.map(p => [p.jornada, p.equipoLocal?.nombre ?? '', p.golesLocal ?? '', p.golesVisitante ?? '', p.equipoVisitante?.nombre ?? '', p.estado, p.fechaPartido ?? '', p.horaPartido ?? ''])]); h['!cols'] = Array(8).fill({ wch: 20 }); const b = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(b, h, 'Partidos'); XLSX.writeFile(b, this.nombre(d) + '.xlsx'); }
  async imagen(d: PartidosExport): Promise<void> {
    if (d.partidos.length > 75) throw new Error('La imagen admite hasta 75 partidos. Acota las fechas o selecciona una categoría para descargarla.');
    const logo = d.ligaImagen ? await this.dataUrl(d.ligaImagen) : undefined;
    const escudos = await this.escudosEquipos(d.partidos);
    const alto = 280 + d.partidos.length * 76 + 80;
    const url = URL.createObjectURL(new Blob([this.svgListado(d, alto, logo, escudos)], { type: 'image/svg+xml' }));
    try {
      const imagen = await new Promise<HTMLImageElement>((resolve, reject) => {
        const elemento = new Image();
        elemento.onload = () => resolve(elemento);
        elemento.onerror = () => reject(new Error('No se pudo preparar la imagen de los partidos.'));
        elemento.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = alto;
      const contexto = canvas.getContext('2d');
      if (!contexto) throw new Error('El navegador no pudo generar la imagen.');
      contexto.drawImage(imagen, 0, 0);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('El navegador no pudo guardar la imagen.');
      const descarga = document.createElement('a');
      descarga.href = URL.createObjectURL(blob);
      descarga.download = `${this.nombre(d)}_FILTRADOS.png`;
      descarga.click();
      setTimeout(() => URL.revokeObjectURL(descarga.href), 1000);
    } finally { URL.revokeObjectURL(url); }
  }
  private svgListado(d: PartidosExport, alto: number, logo?: string, escudos: Record<number, string> = {}): string {
    const periodo = d.fechaDesde || d.fechaHasta
      ? `Fechas: ${d.fechaDesde ? this.formatearFecha(d.fechaDesde) : 'sin inicio'} - ${d.fechaHasta ? this.formatearFecha(d.fechaHasta) : 'sin fin'}`
      : d.jornada ? `Jornada ${d.jornada}` : 'Todas las jornadas';
    const filas = d.partidos.map((partido, indice) => {
      const y = 280 + indice * 76;
      const fondo = indice % 2 ? '#eaf1f8' : '#ffffff';
      const local = this.x(this.cortar(partido.equipoLocal?.nombre ?? 'BYE', 26));
      const visitante = this.x(this.cortar(partido.equipoVisitante?.nombre ?? 'BYE', 26));
      const marcador = partido.estado === 'jugado' ? `${partido.golesLocal ?? 0} - ${partido.golesVisitante ?? 0}` : 'VS';
      const categoria = partido.categoria?.nombre ?? d.categoria;
      const contexto = `J${partido.jornada} · ${categoria} · ${partido.etapa} · ${partido.estado}`;
      const escudoLocal = partido.equipoLocalId ? escudos[partido.equipoLocalId] : undefined;
      const escudoVisitante = partido.equipoVisitanteId ? escudos[partido.equipoVisitanteId] : undefined;
      return `<rect x="42" y="${y}" width="996" height="70" rx="8" fill="${fondo}"/>`
        + `<text x="60" y="${y + 29}" class="fecha">${this.x(this.formatearFecha(partido.fechaPartido))}</text>`
        + `<text x="60" y="${y + 54}" class="hora">${this.x(partido.horaPartido || 'Sin hora')}</text>`
        + `<text x="448" y="${y + 30}" class="equipo" text-anchor="end">${local}</text>`
        + (escudoLocal ? `<image href="${escudoLocal}" x="459" y="${y + 7}" width="30" height="30" preserveAspectRatio="xMidYMid meet"/>` : '')
        + `<rect x="494" y="${y + 6}" width="92" height="32" rx="5" fill="#183554"/>`
        + `<text x="540" y="${y + 29}" class="marcador" text-anchor="middle">${marcador}</text>`
        + (escudoVisitante ? `<image href="${escudoVisitante}" x="591" y="${y + 7}" width="30" height="30" preserveAspectRatio="xMidYMid meet"/>` : '')
        + `<text x="630" y="${y + 30}" class="equipo">${visitante}</text>`
        + `<text x="345" y="${y + 55}" class="contexto">${this.x(this.cortar(contexto, 85))}</text>`;
    }).join('');
    const logoEncabezado = logo ? `<image href="${logo}" x="900" y="46" width="125" height="125" preserveAspectRatio="xMidYMid meet"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${alto}">`
      + `<style>.titulo{font:700 45px Arial;fill:#fff}.meta{font:600 21px Arial;fill:#dbeafe}.fecha{font:700 19px Arial;fill:#183554}.hora{font:16px Arial;fill:#475569}.equipo{font:700 18px Arial;fill:#111827}.marcador{font:700 20px Arial;fill:#fbbf24}.contexto{font:15px Arial;fill:#475569}</style>`
      + `<rect width="1080" height="${alto}" fill="#dce9f5"/><rect width="1080" height="245" fill="#183554"/>`
      + `<text x="54" y="75" class="meta">${this.x(this.cortar(d.liga, 48))}</text>`
      + `<text x="54" y="138" class="titulo">PARTIDOS FILTRADOS</text>`
      + `<text x="54" y="187" class="meta">${this.x(this.cortar(`${d.campeonato} · ${d.categoria} · ${d.etapa}`, 65))}</text>`
      + `<text x="54" y="222" class="meta">${this.x(periodo)} · ${d.partidos.length} partidos</text>`
      + logoEncabezado + filas
      + `<text x="54" y="${alto - 25}" style="font:16px Arial;fill:#183554">Sistema de Ligas Barriales</text></svg>`;
  }
  private formatearFecha(fecha?: string): string {
    if (!fecha) return 'Sin fecha';
    const valor = String(fecha).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(valor) ? `${valor.slice(8, 10)}/${valor.slice(5, 7)}/${valor.slice(0, 4)}` : valor;
  }
  private cortar(valor: string, largo: number): string { return valor.length > largo ? `${valor.slice(0, largo - 1)}…` : valor; }
  private svg(d: PartidosExport, logo?: string) { const ps = d.partidos.slice(0, 18), rows = ps.map((p, i) => { const y = 330 + i * 52, m = p.estado === 'jugado' ? `${p.golesLocal}  -  ${p.golesVisitante}` : 'VS'; return `<rect x="78" y="${y}" width="405" height="36" fill="#F1F5F9"/><rect x="483" y="${y}" width="114" height="36" fill="#111827"/><rect x="597" y="${y}" width="405" height="36" fill="#F1F5F9"/><text x="465" y="${y+24}" class="team" text-anchor="end">${this.x(p.equipoLocal?.nombre ?? '')}</text><text x="540" y="${y+24}" class="score" text-anchor="middle">${m}</text><text x="615" y="${y+24}" class="team">${this.x(p.equipoVisitante?.nombre ?? '')}</text>`; }).join(''), logoHead = logo ? `<image href="${logo}" x="900" y="45" width="125" height="125" preserveAspectRatio="xMidYMid meet"/>` : '', watermark = logo ? `<image href="${logo}" x="300" y="610" width="480" height="480" opacity=".10" preserveAspectRatio="xMidYMid meet"/>` : ''; return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><style>.title{font:700 44px Arial;fill:#fff}.meta{font:600 22px Arial;fill:#dbeafe}.team{font:700 18px Arial;fill:#111827}.score{font:700 19px Arial;fill:#f59e0b}</style><rect width="1080" height="1350" fill="#063b75"/><rect width="1080" height="260" fill="#183554"/><text x="54" y="75" class="meta">${this.x(d.liga)}</text><text x="54" y="140" class="title">RESULTADOS - JORNADA ${d.jornada}</text><text x="54" y="190" class="meta">${this.x(d.campeonato)} · ${this.x(d.categoria)}</text><text x="54" y="225" class="meta">${this.x(d.etapa)} · Actualizado: ${new Intl.DateTimeFormat('es-EC').format(new Date())}</text>${logoHead}${watermark}${rows}<text x="54" y="1285" style="font:16px Arial;fill:#dbeafe">Sistema de Ligas Barriales</text></svg>`; }
  private svgCompacta(d: PartidosExport, logo?: string, escudos: Record<number, string> = {}): string {
    const partidos = d.partidos.slice(0, 18);
    const filas = partidos.map((partido, indice) => {
      const y = 330 + indice * 46;
      const marcador = partido.estado === 'jugado' ? `${partido.golesLocal}  -  ${partido.golesVisitante}` : 'VS';
      const escudoLocal = partido.equipoLocalId ? escudos[partido.equipoLocalId] : undefined;
      const escudoVisitante = partido.equipoVisitanteId ? escudos[partido.equipoVisitanteId] : undefined;
      const logoLocal = escudoLocal ? `<image href="${escudoLocal}" x="452" y="${y + 3}" width="24" height="24" preserveAspectRatio="xMidYMid meet"/>` : '';
      const logoVisitante = escudoVisitante ? `<image href="${escudoVisitante}" x="604" y="${y + 3}" width="24" height="24" preserveAspectRatio="xMidYMid meet"/>` : '';
      return `<rect x="78" y="${y}" width="405" height="30" fill="#F1F5F9"/><rect x="483" y="${y}" width="114" height="30" fill="#111827"/><rect x="597" y="${y}" width="405" height="30" fill="#F1F5F9"/><text x="440" y="${y + 21}" class="team" text-anchor="end">${this.x(partido.equipoLocal?.nombre ?? '')}</text>${logoLocal}<text x="540" y="${y + 22}" class="score" text-anchor="middle">${marcador}</text>${logoVisitante}<text x="640" y="${y + 21}" class="team">${this.x(partido.equipoVisitante?.nombre ?? '')}</text>`;
    }).join('');
    const logoEncabezado = logo ? `<image href="${logo}" x="900" y="45" width="125" height="125" preserveAspectRatio="xMidYMid meet"/>` : '';
    const marcaAgua = logo ? `<image href="${logo}" x="300" y="610" width="480" height="480" opacity=".10" preserveAspectRatio="xMidYMid meet"/>` : '';
    const fecha = new Intl.DateTimeFormat('es-EC').format(new Date());
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><style>.title{font:700 44px Arial;fill:#fff}.meta{font:600 22px Arial;fill:#dbeafe}.team{font:700 20px Arial;fill:#111827}.score{font:700 26px Arial;fill:#f59e0b}</style><rect width="1080" height="1350" fill="#063b75"/><rect width="1080" height="260" fill="#183554"/><text x="54" y="75" class="meta">${this.x(d.liga)}</text><text x="54" y="140" class="title">RESULTADOS - JORNADA ${d.jornada}</text><text x="54" y="190" class="meta">${this.x(d.campeonato)} &#183; ${this.x(d.categoria)}</text><text x="54" y="225" class="meta">${this.x(d.etapa)} &#183; Actualizado: ${fecha}</text>${logoEncabezado}${marcaAgua}${filas}<text x="54" y="1285" style="font:16px Arial;fill:#dbeafe">Sistema de Ligas Barriales</text></svg>`;
  }
  private async escudosEquipos(partidos: Partido[]): Promise<Record<number, string>> {
    const equipos = new Map<number, string>();
    partidos.forEach(partido => {
      if (partido.equipoLocalId && partido.equipoLocal?.imagen) equipos.set(partido.equipoLocalId, partido.equipoLocal.imagen);
      if (partido.equipoVisitanteId && partido.equipoVisitante?.imagen) equipos.set(partido.equipoVisitanteId, partido.equipoVisitante.imagen);
    });
    const entradas = await Promise.all([...equipos.entries()].map(async ([id, imagen]) => [id, await this.dataUrl(imagen)] as const));
    return Object.fromEntries(entradas.filter(([, imagen]) => !!imagen)) as Record<number, string>;
  }
  private nombre(d: PartidosExport) { return `PARTIDOS_${d.campeonato}_J${d.jornada ?? 'TODAS'}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').toUpperCase(); } private x(v: string) { return v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]!)); } private async dataUrl(url: string): Promise<string | undefined> { if (url.startsWith('data:')) return url; try { const r = await fetch(url); if (!r.ok) return undefined; const b = await r.blob(); return await new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = no; f.readAsDataURL(b); }); } catch { return undefined; } }
}

import { Injectable } from '@angular/core';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import * as XLSX from 'xlsx';

(pdfMake as any).vfs = pdfFonts;

export interface ProgramacionExportFila {
  fecha: string;
  hora: string;
  cancha: string;
  categoria: string;
  jornada: number;
  local: string;
  visitante: string;
  manual: boolean;
  solicitudReglamentaria: boolean;
  vocal: string;
}

export interface ProgramacionSemanalExport {
  liga: string;
  ligaImagen?: string;
  campeonato: string;
  seleccion: string;
  etapa: string;
  jornada: number;
  mixta: boolean;
  estado: 'en_sorteo' | 'confirmada';
  filas: ProgramacionExportFila[];
}

@Injectable({ providedIn: 'root' })
export class ProgramacionSemanalExportService {
  descargarPdf(data: ProgramacionSemanalExport): void {
    const filas = this.ordenar(data.filas);
    const body = [
      ['FECHA', 'CANCHA', 'HORA', 'CATEGORÍA', 'JORNADA', 'LOCAL', 'VISITANTE', 'VOCAL', 'ASIGNACIÓN'].map(texto => ({ text: texto, style: 'header' })),
      ...filas.map(fila => [this.fechaTexto(fila.fecha), fila.cancha, fila.hora, fila.categoria, fila.jornada, fila.local, fila.visitante, fila.vocal, this.tipoAsignacion(fila)]),
    ];
    pdfMake.createPdf({
      pageMargins: [25, 30, 25, 30],
      pageOrientation: 'landscape',
      content: [
        { text: data.estado === 'confirmada' ? 'PROGRAMACIÓN SEMANAL OFICIAL' : 'PROGRAMACIÓN SEMANAL — BORRADOR', style: 'title', alignment: 'center' },
        { text: data.liga, style: 'liga', alignment: 'center' },
        { text: `${data.campeonato} · ${data.etapa} · ${data.seleccion}`, style: 'meta', alignment: 'center', margin: [0, 3, 0, 14] },
        { table: { headerRows: 1, widths: [58, 66, 38, 62, 38, '*', '*', 76, 68], body }, layout: { fillColor: (fila: number) => fila === 0 ? '#243B5A' : fila % 2 === 0 ? '#F4F7FA' : null } },
        { text: `Generado el ${this.fechaTexto(new Date().toISOString().slice(0, 10))}`, style: 'pie', margin: [0, 12, 0, 0] },
      ],
      styles: { title: { fontSize: 17, bold: true, color: '#1A252F' }, liga: { fontSize: 11, bold: true, color: '#1677C7' }, meta: { fontSize: 10, color: '#52616B' }, pie: { fontSize: 8, color: '#718096' }, header: { bold: true, color: '#FFFFFF', fontSize: 8 } },
      defaultStyle: { fontSize: 8 },
    } as any).download(`${this.nombre(data)}.pdf`);
  }

  descargarExcel(data: ProgramacionSemanalExport): void {
    const hoja = XLSX.utils.aoa_to_sheet([
      [data.estado === 'confirmada' ? 'PROGRAMACIÓN SEMANAL OFICIAL' : 'PROGRAMACIÓN SEMANAL — BORRADOR'],
      ['Liga', data.liga], ['Campeonato', data.campeonato], ['Selección', data.seleccion], ['Etapa', data.etapa], ['Estado', data.estado === 'confirmada' ? 'Confirmada' : 'Borrador'], [],
      ['Fecha', 'Cancha', 'Hora', 'Categoría', 'Jornada', 'Equipo local', 'Equipo visitante', 'Vocal', 'Asignación'],
      ...this.ordenar(data.filas).map(fila => [this.fechaTexto(fila.fecha), fila.cancha, fila.hora, fila.categoria, fila.jornada, fila.local, fila.visitante, fila.vocal, this.tipoAsignacion(fila)]),
    ]);
    hoja['!cols'] = [{ wch: 15 }, { wch: 24 }, { wch: 12 }, { wch: 20 }, { wch: 10 }, { wch: 28 }, { wch: 28 }, { wch: 24 }, { wch: 22 }];
    hoja['!merges'] = [XLSX.utils.decode_range('A1:I1')];
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Programación');
    XLSX.writeFile(libro, `${this.nombre(data)}.xlsx`);
  }

  async descargarImagenes(data: ProgramacionSemanalExport): Promise<void> {
    const logo = data.ligaImagen ? await this.dataUrl(data.ligaImagen) : undefined;
    const porFecha = new Map<string, ProgramacionExportFila[]>();
    for (const fila of this.ordenar(data.filas)) porFecha.set(fila.fecha, [...(porFecha.get(fila.fecha) ?? []), fila]);
    for (const [fecha, filas] of porFecha) await this.descargarPng(this.svg(data, fecha, filas, logo), `${this.nombre(data)}_${fecha}`);
  }

  private async descargarPng(svg: string, nombre: string): Promise<void> {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      const imagen = await new Promise<HTMLImageElement>((resolver, rechazar) => { const elemento = new Image(); elemento.onload = () => resolver(elemento); elemento.onerror = () => rechazar(new Error('No se pudo crear la imagen.')); elemento.src = url; });
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1350;
      canvas.getContext('2d')!.drawImage(imagen, 0, 0);
      const png = await new Promise<Blob | null>(resolver => canvas.toBlob(resolver, 'image/png'));
      if (!png) throw new Error('No se pudo crear la imagen.');
      const enlace = document.createElement('a'); enlace.href = URL.createObjectURL(png); enlace.download = `${nombre}.png`; enlace.click(); URL.revokeObjectURL(enlace.href);
    } finally { URL.revokeObjectURL(url); }
  }

  private svg(data: ProgramacionSemanalExport, fecha: string, filas: ProgramacionExportFila[], logo?: string): string {
    const porCancha = new Map<string, ProgramacionExportFila[]>();
    for (const fila of filas) {
      const cancha = fila.cancha?.trim() || 'Sin cancha asignada';
      porCancha.set(cancha, [...(porCancha.get(cancha) ?? []), fila]);
    }
    const grupos = [...porCancha.entries()];
    const altoCancha = 42;
    const espacioDisponible = 840 - grupos.length * altoCancha;
    const altoFila = Math.min(64, Math.max(42, Math.floor(espacioDisponible / Math.max(filas.length, 1))));
    let yActual = 380;
    let indiceFila = 0;
    const contenido = grupos.map(([cancha, partidos]) => {
      const encabezado = `<rect x="54" y="${yActual}" width="972" height="34" rx="5" fill="#0B5A91"/><text x="72" y="${yActual + 23}" class="canchaTitulo">CANCHA: ${this.xml(this.recortar(cancha, 78))}</text>`;
      yActual += altoCancha;
      const filasSvg = partidos.map((fila) => {
        const y = yActual;
        yActual += altoFila;
        const fondo = indiceFila++ % 2 ? '#F7FAFC' : '#FFFFFF';
        return `<rect x="54" y="${y}" width="972" height="${altoFila - 6}" rx="5" fill="${fondo}"/><text x="90" y="${y + altoFila / 2 + 7}" class="hora" text-anchor="middle">${this.xml(fila.hora)}</text><text x="445" y="${y + altoFila / 2 + 7}" class="equipo" text-anchor="end">${this.xml(this.recortar(fila.local, 24))}</text><text x="500" y="${y + altoFila / 2 + 7}" class="vs" text-anchor="middle">VS</text><text x="555" y="${y + altoFila / 2 + 7}" class="equipo">${this.xml(this.recortar(fila.visitante, 24))}</text><text x="890" y="${y + altoFila / 2 + 7}" class="vocal" text-anchor="middle">${this.xml(this.recortar(fila.vocal, 22))}</text>`;
      }).join('');
      return encabezado + filasSvg;
    }).join('');
    const sello = data.estado === 'confirmada' ? 'PROGRAMACIÓN OFICIAL' : 'BORRADOR';
    const logoSvg = logo ? `<circle cx="950" cy="130" r="67" fill="#fff" opacity=".16"/><image href="${logo}" x="895" y="75" width="110" height="110" preserveAspectRatio="xMidYMid meet"/>` : '';
    const marca = logo ? `<image href="${logo}" x="300" y="650" width="480" height="480" opacity=".08" preserveAspectRatio="xMidYMid meet"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350"><style>.titulo{font:700 44px Arial;fill:#fff}.liga{font:700 23px Arial;fill:#9DCEFF}.meta{font:600 21px Arial;fill:#DBEAFE}.sello{font:700 17px Arial;fill:#FACC15}.cab{font:700 16px Arial;fill:#52616B}.hora{font:700 23px Arial;fill:#0F2E4F}.canchaTitulo{font:700 17px Arial;fill:#FFFFFF}.equipo{font:700 17px Arial;fill:#16263A}.vs{font:700 18px Arial;fill:#D19D12}.vocal{font:700 16px Arial;fill:#1677C7}.pie{font:600 15px Arial;fill:#DBEAFE}</style><rect width="1080" height="1350" fill="#063B75"/><rect width="1080" height="280" fill="#183554"/><text x="54" y="76" class="liga">${this.xml(data.liga)}</text><text x="54" y="140" class="titulo">PROGRAMACIÓN SEMANAL</text><text x="54" y="188" class="meta">${this.xml(data.campeonato)} · ${this.xml(data.etapa)}</text><text x="54" y="224" class="meta">${this.xml(this.recortar(data.seleccion, 62))} · ${this.fechaTexto(fecha)}</text><text x="54" y="257" class="sello">${sello}</text>${logoSvg}${marca}<rect x="54" y="320" width="972" height="48" rx="5" fill="#D5B117"/><text x="90" y="351" class="cab" text-anchor="middle">HORA</text><text x="500" y="351" class="cab" text-anchor="middle">ENCUENTRO</text><text x="890" y="351" class="cab" text-anchor="middle">VOCAL</text>${contenido}<text x="54" y="1285" class="pie">Sistema de Ligas Barriales</text><text x="1026" y="1285" class="pie" text-anchor="end">${sello}</text></svg>`;
  }

  private ordenar(filas: ProgramacionExportFila[]): ProgramacionExportFila[] { return [...filas].sort((a, b) => `${a.fecha}|${a.cancha}|${a.hora}`.localeCompare(`${b.fecha}|${b.cancha}|${b.hora}`)); }
  private tipoAsignacion(fila: ProgramacionExportFila): string { return fila.solicitudReglamentaria ? 'Solicitud reglamentaria' : fila.manual ? 'Corrección manual' : 'Sorteo'; }
  private fechaTexto(fecha: string): string { const [anio, mes, dia] = fecha.slice(0, 10).split('-'); return anio && mes && dia ? `${dia}/${mes}/${anio}` : fecha; }
  private nombre(data: ProgramacionSemanalExport): string { return `PROGRAMACION_${data.campeonato}_${data.mixta ? 'MIXTA' : `J${data.jornada}`}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').toUpperCase(); }
  private recortar(valor: string, limite: number): string { return valor.length > limite ? `${valor.slice(0, limite - 1)}…` : valor; }
  private xml(valor: string): string { return valor.replace(/[&<>"']/g, caracter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[caracter]!)); }
  private async dataUrl(url: string): Promise<string | undefined> { if (url.startsWith('data:')) return url; try { const respuesta = await fetch(url); if (!respuesta.ok) return undefined; const blob = await respuesta.blob(); return await new Promise<string>((resolver, rechazar) => { const lector = new FileReader(); lector.onload = () => resolver(lector.result as string); lector.onerror = rechazar; lector.readAsDataURL(blob); }); } catch { return undefined; } }
}

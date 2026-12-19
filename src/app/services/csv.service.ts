import { Injectable } from '@angular/core';
import type { FilaPlantillaCsv } from '../models/pdc.model';

@Injectable({ providedIn: 'root' })
export class CsvService {
  /** Lee la plantilla CSV desde public/ usando ruta relativa (compatible con GitHub Pages). */
  async leerPlantilla(path = 'plantilla-temas.csv'): Promise<string> {
    const resp = await fetch(path);
    if (!resp.ok) throw new Error(`No se pudo leer ${path} (${resp.status})`);
    return resp.text();
  }

  parsear(csv: string): FilaPlantillaCsv[] {
    const lineas = csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));

    if (lineas.length < 2) return [];
    const [cabecera, ...filas] = lineas;
    const cols = cabecera.split(';').map((c) => c.trim().toLowerCase());
    const idx = (nombre: string): number => cols.indexOf(nombre);

    const iTrim = idx('trimestre');
    const iArea = idx('?rea') >= 0 ? idx('?rea') : idx('area');
    const iCurso = idx('curso');
    const iParalelo = idx('paralelo');
    const iTema = idx('tema');
    const iSemana = idx('semana');

    return filas
      .map((linea) => {
        const c = linea.split(';').map((v) => v.trim());
        const semanaNum = Number(c[iSemana] ?? 0);
        const semana = ([0, 1, 2, 3, 4].includes(semanaNum) ? semanaNum : 0) as 0 | 1 | 2 | 3 | 4;
        return {
          trimestre: (c[iTrim] ?? '1') || '1',
          area: c[iArea] ?? '',
          curso: c[iCurso] ?? '',
          paralelo: c[iParalelo] ?? '',
          tema: c[iTema] ?? '',
          semana,
        } satisfies FilaPlantillaCsv;
      })
      .filter((f) => f.tema.length > 0);
  }

  /** Genera y descarga un CSV (plantilla/export). */
  descargarCsv(contenido: string, nombre: string): void {
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  }
}

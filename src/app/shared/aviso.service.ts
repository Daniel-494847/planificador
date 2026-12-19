import { Injectable, signal } from '@angular/core';

export type TipoAviso = 'info' | 'ok' | 'error';

export interface Aviso {
  id: number;
  mensaje: string;
  tipo: TipoAviso;
}

/**
 * Avisos flotantes (toasts) de la aplicación, equivalentes a mostrarAviso()
 * de la versión anterior.
 */
@Injectable({ providedIn: 'root' })
export class AvisoService {
  readonly avisos = signal<Aviso[]>([]);
  private contador = 0;

  mostrar(mensaje: string, tipo: TipoAviso = 'info', duracion = 4200): void {
    const aviso: Aviso = { id: ++this.contador, mensaje, tipo };
    this.avisos.update((lista) => [...lista, aviso]);
    setTimeout(() => this.quitar(aviso.id), duracion);
  }

  ok(mensaje: string, duracion = 4200): void {
    this.mostrar(mensaje, 'ok', duracion);
  }

  error(mensaje: string, duracion = 4200): void {
    this.mostrar(mensaje, 'error', duracion);
  }

  quitar(id: number): void {
    this.avisos.update((lista) => lista.filter((a) => a.id !== id));
  }
}

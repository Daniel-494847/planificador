import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { ImporterService, type TemaImportado } from '../services/importer.service';
import { StorageService } from '../services/storage.service';
import { AREAS_META, nombreAreaEstandar } from '../data/pat.data';
import { AvisoService } from '../../shared/aviso.service';

interface TemaAgrupado {
  indice: number;
  tema: TemaImportado;
}

interface AreaAgrupada {
  nombre: string;
  temas: TemaAgrupado[];
}

interface TrimestreAgrupado {
  numero: string;
  areas: AreaAgrupada[];
}

@Component({
  selector: 'app-importar',
  standalone: true,
  templateUrl: './importar.component.html',
})
export class ImportarComponent {
  private readonly importer = inject(ImporterService);
  private readonly storage = inject(StorageService);
  private readonly avisos = inject(AvisoService);

  @Input() trimestre = '';
  @Input() curso = '5';
  @Output() actualizado = new EventEmitter<void>();

  protected readonly temas = signal<TemaImportado[]>([]);
  protected readonly mensaje = signal<{ texto: string; tipo: 'info' | 'ok' | 'error' } | null>(null);
  protected readonly importando = signal(false);

  protected readonly gruposPorTrimestre = computed<TrimestreAgrupado[]>(() => {
    const grupos = new Map<string, Map<string, TemaAgrupado[]>>();

    this.temas().forEach((tema, indice) => {
      const trimestre = tema.trimestre || this.trimestre || '1';
      const area = tema.area || 'Sin clasificar';
      let areas = grupos.get(trimestre);
      if (!areas) {
        areas = new Map<string, TemaAgrupado[]>();
        grupos.set(trimestre, areas);
      }

      const lista = areas.get(area) ?? [];
      lista.push({ indice, tema });
      areas.set(area, lista);
    });

    return Array.from(grupos, ([numero, areas]) => ({
      numero,
      areas: Array.from(areas, ([nombre, temas]) => ({ nombre, temas })).sort((a, b) =>
        a.nombre.localeCompare(b.nombre, 'es')
      ),
    })).sort((a, b) => Number(a.numero) - Number(b.numero));
  });

  protected async analizar(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) {
      this.avisos.error('Selecciona primero un archivo del plan anual.');
      return;
    }

    this.importando.set(true);
    this.temas.set([]);
    this.mensaje.set({ texto: 'Leyendo el plan anual…', tipo: 'info' });

    try {
      const resultado = await this.importer.importarPlan(archivo, this.trimestre);
      this.temas.set(
        resultado.temas.map((tema) => ({
          ...tema,
          trimestre: tema.trimestre || this.trimestre || '1',
        }))
      );
      this.mensaje.set({
        texto: 'Temas organizados por trimestre y área. Revisa la lista antes de agregarlos.',
        tipo: 'ok',
      });
    } catch (error) {
      const texto = mensajeDe(error);
      this.mensaje.set({ texto, tipo: 'error' });
      this.avisos.error(texto);
    } finally {
      this.importando.set(false);
      input.value = '';
    }
  }

  protected alternarIncluir(indice: number, incluir: boolean): void {
    this.temas.update((lista) =>
      lista.map((tema, i) => (i === indice ? { ...tema, incluir } : tema))
    );
  }

  protected aplicar(): void {
    const incluidos = this.temas().filter(
      (tema) => tema.incluir && tema.area && tema.area !== 'Sin clasificar'
    );
    if (!incluidos.length) {
      this.avisos.error('No hay temas con área asignada para agregar.');
      return;
    }

    let agregados = 0;
    const trimestres = new Set<string>();

    for (const tema of incluidos) {
      const trimestre = ['1', '2', '3'].includes(tema.trimestre)
        ? tema.trimestre
        : this.trimestre;
      const area = nombreAreaEstandar(tema.area);
      if (!trimestre || !AREAS_META[area]) continue;

      if (this.storage.agregarTemaManual(this.curso, trimestre, area, tema.texto, tema.semana)) {
        agregados++;
      }
      trimestres.add(trimestre);
    }

    if (!trimestres.size) {
      this.avisos.error('No se pudieron agregar los temas seleccionados.');
      return;
    }

    const trimestreInicial = Array.from(trimestres).sort()[0];
    this.storage.aplicarDatosPlantilla({ trimestre: trimestreInicial });
    this.trimestre = trimestreInicial;

    this.cancelar();
    this.avisos.ok(
      `${agregados} tema(s) nuevo(s) agregado(s) a los contenidos personalizados.`
    );
    this.actualizado.emit();
  }

  protected cancelar(): void {
    this.temas.set([]);
    this.mensaje.set(null);
  }
}

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudo leer el archivo.';
}

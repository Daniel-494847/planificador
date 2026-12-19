import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImporterService, type TemaImportado, type ResumenImportacion } from '../services/importer.service';
import { StorageService } from '../services/storage.service';
import { AREAS_META, AREAS_NOMBRES, nombreAreaEstandar } from '../data/pat.data';
import { AvisoService } from '../../shared/aviso.service';
import type { CamposFormulario } from '../../core/models';

/**
 * Importación de un plan anual (.docx, .pdf, .txt, .md o .csv):
 * extrae los temas, los clasifica por área y los agrega como temas
 * personalizados. Nada sale del equipo.
 */
@Component({
  selector: 'app-importar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './importar.component.html',
  styleUrl: './importar.component.css',
})
export class ImportarComponent {
  private readonly importer = inject(ImporterService);
  private readonly storage = inject(StorageService);
  private readonly avisos = inject(AvisoService);

  /** Trimestre seleccionado en el formulario (por defecto de la importación). */
  @Input() trimestre = '';
  @Input() curso = '5';

  /** Se emite cuando los temas o los datos del documento cambiaron. */
  @Output() actualizado = new EventEmitter<void>();

  protected readonly temas = signal<TemaImportado[]>([]);
  protected readonly plantillaDatos = signal<Partial<CamposFormulario> | null>(null);
  protected readonly resumen = signal<ResumenImportacion | null>(null);
  protected readonly mensaje = signal<{ texto: string; tipo: 'info' | 'ok' | 'error' } | null>(null);
  protected readonly importando = signal(false);
  protected readonly areas = AREAS_NOMBRES;

  protected get conTrimestre(): boolean {
    return !!this.plantillaDatos();
  }

  /** Etiqueta de confianza de la clasificación (Alta / Revisar / Baja). */
  protected nivel(confianza: number): { etiqueta: string; clase: string } {
    return this.importer.nivelDe(confianza);
  }

  /** Porcentaje redondeado de confianza. */
  protected porcentaje(confianza: number): number {
    return Math.round(confianza * 100);
  }

  protected get resumenTexto(): string {
    const incluidos = this.temas().filter((tema) => tema.incluir);
    const sinArea = incluidos.filter((tema) => !tema.area || tema.area === 'Sin clasificar');
    const trimestres = Array.from(
      new Set(incluidos.map((tema) => tema.trimestre).filter(Boolean))
    ).sort();
    return (
      incluidos.length +
      ' tema(s) seleccionado(s)' +
      (trimestres.length ? ' · trimestre ' + trimestres.join(', ') : '') +
      (sinArea.length ? ' · ' + sinArea.length + ' sin área (se omitirán)' : '')
    );
  }

  protected async analizar(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) {
      this.avisos.error('Selecciona primero un archivo del plan anual.');
      return;
    }

    this.importando.set(true);
    this.temas.set([]);
    this.plantillaDatos.set(null);
    this.resumen.set(null);
    this.mensaje.set({ texto: 'Leyendo y clasificando el plan anual…', tipo: 'info' });

    try {
      const resultado = await this.importer.importarPlan(archivo, this.trimestre);
      this.temas.set(resultado.temas);
      this.plantillaDatos.set(resultado.plantillaDatos);
      this.resumen.set(resultado.resumen);
      this.mensaje.set({
        texto:
          'Se encontraron ' +
          resultado.resumen.total +
          ' temas. Clasificados: ' +
          resultado.resumen.clasificados +
          '. Para revisar: ' +
          resultado.resumen.dudosos +
          '.',
        tipo: 'ok',
      });
    } catch (error) {
      this.mensaje.set({ texto: mensajeDe(error), tipo: 'error' });
      this.avisos.error(mensajeDe(error));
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

  protected cambiarArea(indice: number, area: string): void {
    this.temas.update((lista) =>
      lista.map((tema, i) => (i === indice ? { ...tema, area } : tema))
    );
  }

  protected cambiarTrimestre(indice: number, trimestre: string): void {
    this.temas.update((lista) =>
      lista.map((tema, i) => (i === indice ? { ...tema, trimestre } : tema))
    );
  }

  /** Agrega los temas revisados y los datos de la plantilla al proyecto. */
  protected aplicar(): void {
    const incluidos = this.temas().filter(
      (tema) => tema.incluir && tema.area && tema.area !== 'Sin clasificar'
    );
    if (!incluidos.length) {
      this.avisos.error('No hay temas con área asignada para agregar.');
      return;
    }

    const plantilla = this.plantillaDatos();
    const trimSeleccionado = this.trimestre;
    if (!plantilla && !trimSeleccionado) {
      this.avisos.error('Selecciona el trimestre antes de agregar los temas.');
      return;
    }

    // 1) Datos del documento de la plantilla (curso + paralelo se combinan).
    let datosAplicados = 0;
    if (plantilla) datosAplicados = this.aplicarDatosPlantilla(plantilla);

    // 2) Cada tema entra en el trimestre indicado en la plantilla.
    let agregados = 0;
    const trimestres = new Set<string>();
    for (const tema of incluidos) {
      const trim = ['1', '2', '3'].includes(tema.trimestre)
        ? tema.trimestre
        : trimSeleccionado;
      if (!trim) continue;
      const area = nombreAreaEstandar(tema.area);
      if (!AREAS_META[area]) continue;
      if (this.storage.agregarTemaManual(this.curso, trim, area, tema.texto, tema.semana || 0)) {
        agregados++;
      }
      trimestres.add(trim);
    }

    const trimFinal = trimestres.size
      ? Array.from(trimestres).sort()[0]
      : trimSeleccionado;
    if (trimFinal) {
      this.storage.aplicarDatosPlantilla({ trimestre: trimFinal });
      this.trimestre = trimFinal;
    }

    let mensaje = agregados + ' tema(s) agregado(s) a los contenidos personalizados.';
    if (trimestres.size > 1) {
      mensaje += ' Trimestres: ' + Array.from(trimestres).sort().join(', ') + '.';
    }
    if (datosAplicados) mensaje += ' Datos del documento aplicados (' + datosAplicados + ').';

    this.cancelar();
    this.avisos.ok(mensaje);
    this.actualizado.emit();
  }

  protected cancelar(): void {
    this.temas.set([]);
    this.plantillaDatos.set(null);
    this.resumen.set(null);
    this.mensaje.set(null);
  }

  private aplicarDatosPlantilla(datos: Partial<CamposFormulario>): number {
    const campos: Partial<CamposFormulario> = {};
    const permitidos = ['unidadEducativa', 'distrito', 'gestion', 'docente', 'proyectoSP', 'curso'];
    for (const clave of permitidos) {
      const valor = datos[clave];
      if (typeof valor === 'string' && valor.trim()) campos[clave] = valor.trim();
    }

    // Curso y paralelo se combinan: "Quinto" + "B" = "Quinto B".
    const paralelo = String(datos['paralelo'] || '').trim();
    const cursoActual = String(this.storage.estado().datos['curso'] || '').trim();
    const curso = String(datos['curso'] || '').trim();
    let cursoFinal = curso || cursoActual;
    if (paralelo && cursoFinal) {
      const escapado = paralelo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!new RegExp('\\b' + escapado + '\\b', 'i').test(cursoFinal)) {
        cursoFinal = cursoFinal + ' ' + paralelo;
      }
    }
    if (cursoFinal) campos['curso'] = cursoFinal;

    return this.storage.aplicarDatosPlantilla(campos);
  }
}

function mensajeDe(error: unknown): string {
  const posible = error as { message?: string };
  return posible?.message || 'No se pudo leer el archivo.';
}

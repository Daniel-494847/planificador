import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AvisoService } from '../shared/aviso.service';
import { AuthService } from '../services/auth.service';
import { PlanificadorService } from '../services/planificador-firestore.service';
import { GeminiService } from '../services/gemini.service';
import { patDataPorCurso } from './data/cursos';
import { PROMPT_MAESTRO_PDC } from './data/prompt-pdc';
import { ExportService } from './services/export.service';
import { StorageService } from './services/storage.service';
import { ImporterService } from './services/importer.service';
import { normalizarTexto } from './services/classifier';
import { nombreGestion, nombreUnidadLargo } from './services/util';
import { generarPdc } from './services/pdc-generator';
import { ImportarComponent } from './importar/importar.component';
import { CsvService } from '../services/csv.service';
import type { TemaManual } from '../core/models';

@Component({
  selector: 'app-planificador',
  imports: [ReactiveFormsModule, ImportarComponent],
  templateUrl: './planificador.page.html',
  styleUrl: './planificador.page.css',
})
export class PlanificadorPage implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly storage = inject(StorageService);
  private readonly exportar = inject(ExportService);
  private readonly importarPatCsv = inject(ImporterService);
  private readonly csv = inject(CsvService);
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  private readonly planificadorFs = inject(PlanificadorService);
  protected readonly gemini = inject(GeminiService);
  protected readonly guardandoNube = signal(false);
  protected readonly geminiKeyInput = signal('');
  protected readonly geminiModelInput = signal(this.gemini.model());
  protected readonly geminiVersionInput = signal(this.gemini.apiVersion());
  protected readonly notaAprendizajeInput = signal('');
  protected readonly importandoPat = signal(false);

  protected readonly cargando = signal(true);
  protected readonly trimestre = signal('1');
  protected readonly cursoActual = signal('5');
  protected readonly seleccionados = signal<Record<string, string[]>>({});
  protected readonly resultado = signal('');
  protected readonly problemasSintaxis = signal<string[]>([]);
  /** Texto escrito en el input de temas personalizados, por área. */
  protected readonly nuevosTemas = signal<Record<string, string>>({});
  protected readonly cursos = [
    { id: '1', nombre: 'Primero' },
    { id: '2', nombre: 'Segundo' },
    { id: '3', nombre: 'Tercero' },
    { id: '4', nombre: 'Cuarto' },
    { id: '5', nombre: 'Quinto' },
    { id: '6', nombre: 'Sexto' },
  ];

  protected readonly formulario = this.fb.nonNullable.group({
    trimestre: ['1', Validators.required],
    adaptacion: ['sin_adaptaciones'],
    mes: ['Mayo'],
    fechaIni: ['11 de mayo del 2026'],
    fechaFin: ['29 de mayo del 2026'],
    numeroPDC: ['4'],
    unidadEducativa: ['Oscar Alfalo'],
    distrito: ['Bermejo'],
    gestion: ['2026'],
    docente: ['Lic. Daniel Llanos Pallares'],
    grado: ['5'],
    paralelo: ['B'],
    proyectoSP: [
      'Prevención de la violencia física, psicológica y emocional de los estudiantes para garantizar una vida saludable al interior de la comunidad educativa',
    ],
  });

  protected readonly areas = computed(() =>
    Object.entries(
      this.storage.contenidosPat(this.cursoActual(), this.trimestre()) ??
        patDataPorCurso[this.cursoActual()]?.[this.trimestre()]?.areas ??
        {}
    )
  );

  /** Datos del formulario en formato plano, para el encabezado. */
  private readonly datosForm = signal(this.datosFormulario());

  /** Encabezado con los datos del documento (unidad, curso, gestión, distrito). */
  protected readonly encabezado = computed(() => {
    const datos = this.datosForm();
    return {
      unidad: nombreUnidadLargo(datos['unidadEducativa'] || ''),
      nivel: 'Primaria Comunitaria Vocacional',
      curso: datos['curso'] || '',
      gestion: nombreGestion(datos['gestion'] || ''),
      distrito: datos['distrito'] || '',
    };
  });

  /** Resumen de contenidos del PAT y temas personalizados marcados. */
  protected readonly resumenContenidos = computed(() => {
    const marcados = Object.values(this.seleccionados()).reduce(
      (total, lista) => total + lista.length,
      0
    );
    const manuales = Object.values(
      this.storage.manualDelCurso(this.cursoActual())[this.trimestre()] ?? {}
    ).reduce((total, lista) => total + (Array.isArray(lista) ? lista.length : 0), 0);
    return `${marcados} contenido(s) del PAT y ${manuales} tema(s) personalizado(s).`;
  });

  ngOnInit(): void {
    void this.cargarEstado();

    this.formulario.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const datos = this.datosFormulario();
        this.datosForm.set(datos);
        this.storage.capturarDatos(datos);
        this.storage.guardarDiferido();

        const trim = datos.trimestre;
        const curso = datos.grado;
        if (trim !== this.trimestre() || curso !== this.cursoActual()) {
          this.trimestre.set(trim);
          this.cursoActual.set(curso);
          this.seleccionados.set(this.storage.obtenerSeleccion(curso, trim));
        }
      });
  }

  protected estaSeleccionado(area: string, contenido: string): boolean {
    return this.seleccionados()[area]?.includes(contenido) ?? false;
  }

  protected alternarContenido(area: string, contenido: string): void {
    const mapa = { ...this.seleccionados() };
    const lista = mapa[area] ?? [];
    mapa[area] = lista.includes(contenido)
      ? lista.filter((valor) => valor !== contenido)
      : [...lista, contenido];
    this.seleccionados.set(mapa);
    this.storage.guardarSeleccion(this.cursoActual(), this.trimestre(), mapa);
  }

  protected todosSeleccionados(area: string, contenidos: string[]): boolean {
    const lista = this.seleccionados()[area] ?? [];
    return contenidos.length > 0 && contenidos.every((contenido) => lista.includes(contenido));
  }

  protected alternarTodos(area: string, contenidos: string[], marcados: boolean): void {
    const mapa = { ...this.seleccionados() };
    if (marcados) {
      const unidos = new Set([...(mapa[area] ?? []), ...contenidos]);
      mapa[area] = [...unidos];
    } else {
      mapa[area] = [];
    }
    this.seleccionados.set(mapa);
    this.storage.guardarSeleccion(this.cursoActual(), this.trimestre(), mapa);
  }

  protected imprimir(): void {
    if (!this.resultado()) {
      this.avisos.error('Genera un PDC antes de imprimir.');
      return;
    }
    window.print();
  }

  protected async generarPDC(): Promise<void> {
    const trim = this.trimestre();
    const seleccion = this.obtenerSeleccionados();
    if (!Object.keys(seleccion).length) {
      this.avisos.error('Selecciona al menos un contenido o agrega un tema personalizado.');
      return;
    }

    const datos = this.datosFormulario();
    this.storage.capturarDatos(datos);
    void this.storage.guardar();
    void this.guardarEnNube();

    const resultado = generarPdc({
      trimestre: trim,
      adaptacion: datos.adaptacion,
      mes: datos.mes,
      fechaIni: datos.fechaIni,
      fechaFin: datos.fechaFin,
      numeroPDC: datos.numeroPDC || '4',
      datos: {
        distrito: datos.distrito,
        unidad: datos.unidadEducativa,
        curso: datos.curso,
        docente: datos.docente,
        gestion: datos.gestion,
        proyecto: datos.proyectoSP,
      },
      seleccionados: seleccion,
      manual: this.storage.manualDelCurso(this.cursoActual()),
    });

    this.resultado.set(resultado.html);
    this.problemasSintaxis.set(resultado.problemas);
    this.avisos.ok('PDC generado. Mejorando con IA...');
    setTimeout(() => document.getElementById('resultado')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    await this.mejorarConGemini(true);
  }

  /** Une los contenidos marcados con los temas personalizados del trimestre. */
  private obtenerSeleccionados(): Record<string, string[]> {
    const mapa: Record<string, string[]> = {};
    for (const [area, contenidos] of Object.entries(this.seleccionados())) {
      if (contenidos.length) mapa[area] = [...contenidos];
    }

    const manual = this.storage.manualDelCurso(this.cursoActual())[this.trimestre()] ?? {};
    for (const [area, temas] of Object.entries(manual)) {
      const lista = new Set(mapa[area] ?? []);
      for (const tema of temas) {
        if (normalizarTexto(tema.texto)) lista.add(tema.texto);
      }
      if (lista.size) mapa[area] = [...lista];
    }
    return mapa;
  }

  /** Temas personalizados del área en el trimestre actual. */
  protected temasDe(area: string): TemaManual[] {
    return this.storage.manualDe(this.cursoActual(), this.trimestre(), area);
  }

  protected actualizarNuevoTema(area: string, valor: string): void {
    this.nuevosTemas.set({ ...this.nuevosTemas(), [area]: valor });
  }

  protected agregarTemaManual(area: string): void {
    const texto = (this.nuevosTemas()[area] ?? '').trim();
    if (texto.length < 4) {
      this.avisos.error('Escribe un tema de al menos 4 caracteres.');
      return;
    }
    const agregado = this.storage.agregarTemaManual(
      this.cursoActual(),
      this.trimestre(),
      area,
      texto
    );
    this.actualizarNuevoTema(area, '');
    if (!agregado) {
      this.avisos.error('Ese tema ya está en ' + area + '.');
      return;
    }
    this.seleccionados.set({ ...this.seleccionados() });
    this.avisos.ok('Tema personalizado agregado.');
  }

  protected cambiarSemanaTema(area: string, id: string, valor: string): void {
    const semana = Number(valor) || 0;
    this.storage.actualizarTemaManual(this.cursoActual(), this.trimestre(), area, id, { semana });
    this.seleccionados.set({ ...this.seleccionados() });
  }

  protected eliminarTemaManual(area: string, id: string): void {
    this.storage.eliminarTemaManual(this.cursoActual(), this.trimestre(), area, id);
    this.seleccionados.set({ ...this.seleccionados() });
  }

  protected descargar(): void {
    if (!this.resultado()) {
      this.avisos.error('Genera un PDC antes de descargar.');
      return;
    }
    const datos = this.datosFormulario();
    this.exportar.descargarDocx(this.resultado(), {
      numero: datos.numeroPDC,
      mes: datos.mes,
      gestion: datos.gestion,
      curso: datos.curso,
      unidad: datos.unidadEducativa,
    });
  }

  protected limpiar(): void {
    this.formulario.reset({
      trimestre: '1',
      adaptacion: 'sin_adaptaciones',
      mes: 'Mayo',
      fechaIni: '',
      fechaFin: '',
      numeroPDC: '4',
      unidadEducativa: '',
      distrito: '',
      gestion: '2026',
      docente: '',
      grado: '5',
      paralelo: '',
      proyectoSP: '',
    });
    this.trimestre.set('1');
    this.cursoActual.set('5');
    this.seleccionados.set(this.storage.obtenerSeleccion('5', '1'));
    this.resultado.set('');
    this.storage.capturarDatos(this.datosFormulario());
    this.storage.guardarDiferido();
  }

  protected async importarPAT(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;

    this.importandoPat.set(true);
    try {
      const resultado = await this.importarPatCsv.importarPlan(archivo, this.trimestre());
      const cursosArchivo = [
        resultado.plantillaDatos?.['curso'] ?? '',
        ...resultado.temas.map((tema) => tema.curso ?? ''),
      ].filter((curso) => curso.trim());
      for (const curso of cursosArchivo) {
        if (this.descomponerCurso(curso, '', '').grado !== this.cursoActual()) {
          throw new Error(
            `El archivo corresponde a ${curso}, pero está seleccionado ${this.etiquetaCursoActual()}.`
          );
        }
      }

      const pat: Record<string, Record<string, string[]>> = {};
      for (const tema of resultado.temas) {
        const trim = tema.trimestre || this.trimestre();
        if (!['1', '2', '3'].includes(trim) || !tema.area) continue;
        const lista = (pat[trim] ??= {})[tema.area] ??= [];
        if (!lista.includes(tema.texto)) lista.push(tema.texto);
      }

      if (!Object.keys(pat).length) {
        throw new Error('El CSV no contiene temas válidos para los trimestres 1, 2 o 3.');
      }

      this.storage.guardarPat(this.cursoActual(), pat);
      this.seleccionados.set(
        this.storage.obtenerSeleccion(this.cursoActual(), this.trimestre())
      );
      const cantidad = Object.values(pat).reduce(
        (total, areas) => total + Object.values(areas).reduce((suma, temas) => suma + temas.length, 0),
        0
      );
      const sinClasificar = resultado.temas.filter((tema) => tema.area === 'Sin clasificar').length;
      this.avisos.ok(
        `${cantidad} tema(s) PAT cargados para ${this.etiquetaCursoActual()}.` +
          (sinClasificar ? ` Se conservaron ${sinClasificar} tema(s) en «Sin clasificar».` : '')
      );
    } catch (error) {
      this.avisos.error(
        error instanceof Error ? error.message : 'No se pudo cargar el PAT desde el CSV.'
      );
    } finally {
      this.importandoPat.set(false);
      input.value = '';
    }
  }

  protected descargarPAT(): void {
    const filas = [
      ['Trimestre', 'Área', 'Curso', 'Paralelo', 'Tema', 'Semana'],
    ];
    for (const trim of ['1', '2', '3']) {
      const areas =
        this.storage.contenidosPat(this.cursoActual(), trim) ??
        patDataPorCurso[this.cursoActual()]?.[trim]?.areas ??
        {};
      for (const [area, temas] of Object.entries(areas)) {
        for (const tema of temas) {
          filas.push([trim, area, this.etiquetaGrado(this.cursoActual()), this.formulario.controls.paralelo.value, tema, '0']);
        }
      }

      for (const [area, temas] of Object.entries(
        this.storage.manualDelCurso(this.cursoActual())[trim] ?? {}
      )) {
        const existentes = new Set(
          filas.filter((fila) => fila[0] === trim && fila[1] === area).map((fila) => fila[4])
        );
        for (const tema of temas) {
          if (!existentes.has(tema.texto)) {
            filas.push([
              trim,
              area,
              this.etiquetaGrado(this.cursoActual()),
              this.formulario.controls.paralelo.value,
              tema.texto,
              String(tema.semana),
            ]);
          }
        }
      }
    }

    const escapar = (valor: string): string =>
      /[;"\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
    const contenido = '\uFEFF' + filas.map((fila) => fila.map(escapar).join(';')).join('\r\n');
    const paraleloArchivo =
      this.formulario.controls.paralelo.value.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_') ||
      'sin_paralelo';
    this.csv.descargarCsv(
      contenido,
      `PAT_primaria_${this.cursoActual()}_${paraleloArchivo}.csv`
    );
  }

  private etiquetaGrado(grado: string): string {
    return this.cursos.find((curso) => curso.id === grado)?.nombre ?? grado;
  }

  private etiquetaCursoActual(): string {
    const paralelo = this.formulario.controls.paralelo.value.trim();
    return `${this.etiquetaGrado(this.cursoActual())}${paralelo ? ' ' + paralelo : ''}`;
  }

  private datosFormulario() {
    const datos = this.formulario.getRawValue();
    const grado = this.etiquetaGrado(datos.grado);
    const paralelo = datos.paralelo.trim();
    return { ...datos, curso: `${grado}${paralelo ? ' ' + paralelo : ''}` };
  }

  private descomponerCurso(curso: string, grado: string, paralelo: string): {
    grado: string;
    paralelo: string;
  } {
    const cursoGuardado = curso.trim();
    const alias: Record<string, string[]> = {
      '1': ['primero', 'primer', '1ro', '1ero', '1.º', '1°', '1'],
      '2': ['segundo', '2do', '2.º', '2°', '2'],
      '3': ['tercero', '3ro', '3.º', '3°', '3'],
      '4': ['cuarto', '4to', '4.º', '4°', '4'],
      '5': ['quinto', '5to', '5.º', '5°', '5'],
      '6': ['sexto', '6to', '6.º', '6°', '6'],
    };
    for (const [id, nombres] of Object.entries(alias)) {
      for (const nombre of nombres) {
        const coincidencia = new RegExp(`^${nombre}(?:\\s+|$)`, 'i').exec(cursoGuardado);
        if (coincidencia) {
          const paraleloGuardado = paralelo || cursoGuardado.slice(coincidencia[0].length).trim();
          return { grado: id, paralelo: paraleloGuardado };
        }
      }
    }
    if (this.cursos.some((opcion) => opcion.id === grado)) return { grado, paralelo };
    return { grado: '5', paralelo: paralelo || cursoGuardado };
  }

  protected exportarProyecto(): void {
    this.storage.exportarProyecto();
  }

  protected async importarProyecto(evento: Event): Promise<void> {
    const archivo = (evento.target as HTMLInputElement).files?.[0];
    if (!archivo) return;

    try {
      await this.storage.importarRespaldo(archivo);
      await this.cargarEstado();
      this.avisos.ok('Respaldo importado correctamente.');
    } catch (error) {
      this.avisos.error(error instanceof Error ? error.message : 'No se pudo importar el respaldo.');
    } finally {
      (evento.target as HTMLInputElement).value = '';
    }
  }


  /** Datos del documento que enriquecen las preguntas libres al asistente IA. */
  protected contextoIa(): string {
    const datos = this.datosFormulario();
    const partes: string[] = [];
    if (datos.unidadEducativa) partes.push('Unidad educativa: ' + datos.unidadEducativa);
    if (datos.distrito) partes.push('Distrito educativo: ' + datos.distrito);
    if (datos.gestion) partes.push('Gestión: ' + datos.gestion);
    if (datos.curso) partes.push('Curso: ' + datos.curso);
    if (datos.proyectoSP) partes.push('Proyecto socio-productivo: ' + datos.proyectoSP);
    return partes.join(' · ');
  }

  protected async cerrarSesion(): Promise<void> {
    await this.auth.cerrarSesion();
  }

  protected guardarGeminiKey(): void {
    this.gemini.guardarConfig(this.geminiKeyInput(), this.geminiModelInput(), this.geminiVersionInput());
    this.geminiKeyInput.set('');
    this.avisos.ok(this.gemini.tieneApiKey()
      ? `Configuraci?n Gemini guardada (${this.gemini.apiVersion()}/${this.gemini.model()}).`
      : `Configuraci?n guardada. Sin API key (se intentar? Firebase AI). Modelo: ${this.gemini.model()}.`);
  }

  private extraerHtmlPdc(respuesta: string, original: string): string {
    let html = (respuesta || '').trim();
    // quitar fences markdown si vienen
    html = html.replace(/^```html\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
    // si la IA devolvi? HTML con tabla, usarlo
    if (/<table[\s>]/i.test(html) && /<\/(table|div|body)>/i.test(html)) {
      return html;
    }
    // si devolvi? algo con etiquetas HTML razonables
    if (/<(p|div|table|br|strong|h\d)[\s>]/i.test(html) && html.length > 100) {
      return html;
    }
    // fallback: mostrar texto mejorado como contenido legible sin perder el original
    const seguro = html.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
    return `<div class="alert alert-info mb-2"><strong>PDC mejorado con IA:</strong></div><div class="p-2">${seguro}</div>`;
  }

  protected guardarAprendizajeIa(): void {
    const nota = this.notaAprendizajeInput().trim();
    if (!nota) {
      this.avisos.error('Escribe una regla o correcci?n para que la IA la aprenda.');
      return;
    }
    this.gemini.guardarAprendizaje(nota);
    this.notaAprendizajeInput.set('');
    this.avisos.ok('Regla guardada. La IA la aplicar? en las pr?ximas mejoras.');
  }

  protected limpiarAprendizajeIa(): void {
    this.gemini.limpiarMemoria();
    this.avisos.ok('Memoria de aprendizaje de IA limpiada.');
  }

  protected async mejorarConGemini(automatico = false): Promise<void> {
    const html = this.resultado();
    if (!html) {
      this.avisos.error('Genera un PDC antes de mejorarlo con IA.');
      return;
    }
    // Enviar HTML compacto para ahorrar tokens (sin perder estructura).
    const compacto = html
      .replace(/\s+/g, ' ')
      .replace(/>\s+</g, '><')
      .replace(/\s+style="[^"]*"/g, '')
      .trim();
    const fuente = compacto.length > 12000 ? compacto.slice(0, 12000) : compacto;
    const seleccion = this.obtenerSeleccionados();
    const listaContenidos = Object.entries(seleccion)
      .map(([area, items]) => `- ${area}: ${items.join(' | ')}`)
      .join('\n');
    const instruccion = [
      PROMPT_MAESTRO_PDC,
      '',
      '## CONTEXTO DEL DOCUMENTO ACTUAL',
      'Mejora y completa el siguiente PDC generado por el sistema, aplicando estrictamente el prompt maestro anterior.',
      'Mant?n los datos institucionales/fechas del documento original. No inventes datos.',
      'Aplica los cambios directamente sobre el PDC (no des un resumen aparte).',
      '',
      '## CONTENIDOS SELECCIONADOS (base)',
      listaContenidos || '- (sin lista detectada)',
      '',
      '## FORMATO DE SALIDA (IMPORTANTE)',
      'Devuelve ?NICAMENTE el PDC mejorado en HTML v?lido, manteniendo la estructura de tablas/celdas/filas (<table>, <tr>, <td>, <th>, <p>, <strong>, <br>) del documento original.',
      'No incluyas explicaciones, ni markdown, ni bloques ```html. Solo el HTML del PDC listo para insertar.'
    ].join('\n');
    try {
      const mejorado = await this.gemini.mejorarTexto(fuente, instruccion);
      const htmlMejorado = this.extraerHtmlPdc(mejorado, html);
      this.resultado.set(htmlMejorado);
      this.avisos.ok(automatico ? 'PDC generado y mejorado con IA.' : 'Texto mejorado con Gemini.');
    } catch {
      if (automatico) {
        this.avisos.error((this.gemini.error() || 'No se pudo mejorar con IA.') + ' Se muestra el PDC generado sin IA.');
      } else {
        this.avisos.error(this.gemini.error() || 'No se pudo mejorar con Gemini.');
      }
    }
  }

  private async cargarDesdeNube(): Promise<void> {
    const uid = this.auth.uid();
    if (!uid) return;
    try {
      const doc = await this.planificadorFs.obtenerPorUid(uid);
      if (doc?.estado) {
        this.storage.estado.set({
          version: 2,
          datos: doc.estado.datos ?? {},
          manual: doc.estado.manual ?? {},
          seleccionados: doc.estado.seleccionados ?? {},
          cursos: doc.estado.cursos ?? {},
        } as any);
        const datos = this.storage.estado().datos;
        const cursoFormulario = this.descomponerCurso(
          datos['curso'] ?? '',
          datos['grado'] ?? '',
          datos['paralelo'] ?? ''
        );
        this.formulario.patchValue({
          ...datos,
          grado: cursoFormulario.grado,
          paralelo: cursoFormulario.paralelo,
        } as any);
        this.storage.ultimoGuardado.set('Sincronizado con Firebase');
      }
    } catch {
      this.avisos.error('No se pudo cargar tu planificador desde Firebase.');
    }
  }

  private async guardarEnNube(): Promise<void> {
    const uid = this.auth.uid();
    if (!uid) return;
    this.guardandoNube.set(true);
    try {
      await this.planificadorFs.guardarEstado(uid, this.storage.estado() as any);
      this.storage.ultimoGuardado.set(new Date().toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' }) + ' (nube)');
    } catch {
      this.avisos.error('No se pudo guardar en Firebase (se guard? localmente).');
    } finally {
      this.guardandoNube.set(false);
    }
  }

  protected async cargarEstado(): Promise<void> {
    const estado = await this.storage.cargar();
    const datos = estado.datos;
    const cursoFormulario = this.descomponerCurso(
      datos['curso'] || '',
      datos['grado'] || '',
      datos['paralelo'] || ''
    );
    this.formulario.patchValue({
      trimestre: datos['trimestre'] || '1',
      adaptacion: datos['adaptacion'] || 'sin_adaptaciones',
      mes: datos['mes'] || 'Mayo',
      fechaIni: datos['fechaIni'] || '',
      fechaFin: datos['fechaFin'] || '',
      numeroPDC: datos['numeroPDC'] || '4',
      unidadEducativa: datos['unidadEducativa'] || '',
      distrito: datos['distrito'] || '',
      gestion: datos['gestion'] || '2026',
      docente: datos['docente'] || '',
      grado: cursoFormulario.grado,
      paralelo: cursoFormulario.paralelo,
      proyectoSP: datos['proyectoSP'] || '',
    });
    const trim = this.formulario.controls.trimestre.value || '1';
    const curso = this.formulario.controls.grado.value || '5';
    this.trimestre.set(trim);
    this.cursoActual.set(curso);
    this.seleccionados.set(this.storage.obtenerSeleccion(curso, trim));
    this.cargando.set(false);
  }
}

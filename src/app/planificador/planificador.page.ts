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
import { AREAS_NOMBRES } from './data/pat.data';
import { PROMPT_MAESTRO_PDC } from './data/prompt-pdc';
import { ExportService } from './services/export.service';
import { ESTADO_VERSION, sanearEstado, StorageService } from './services/storage.service';
import { normalizarTexto } from './services/classifier';
import { escaparHTML, nombreGestion, nombreUnidadLargo } from './services/util';
import { repararTablasPDC, validarSintaxisPDC } from './services/pdc-generator';
import { ImportarComponent } from './importar/importar.component';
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
  private readonly avisos = inject(AvisoService);
  protected readonly auth = inject(AuthService);
  private readonly planificadorFs = inject(PlanificadorService);
  protected readonly gemini = inject(GeminiService);
  protected readonly guardandoNube = signal(false);
  protected readonly geminiKeyInput = signal('');
  protected readonly geminiModelInput = signal(this.gemini.model());
  protected readonly geminiVersionInput = signal(this.gemini.apiVersion());
  protected readonly notaAprendizajeInput = signal('');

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
    fechaIni: ['11 de mayo del 2027'],
    fechaFin: ['29 de mayo del 2027'],
    numeroPDC: ['4'],
    unidadEducativa: ['Oscar Alfalo'],
    distrito: ['Bermejo'],
    gestion: ['2027'],
    docente: ['Lic. Daniel Llanos Pallares'],
    grado: ['5'],
    paralelo: ['B'],
    proyectoSP: [
      'Prevención de la violencia física, psicológica y emocional de los estudiantes para garantizar una vida saludable al interior de la comunidad educativa',
    ],
  });

  protected readonly areas = computed(() => {
    const contenidos =
      this.storage.contenidosPat(this.cursoActual(), this.trimestre()) ??
      patDataPorCurso[this.cursoActual()]?.[this.trimestre()]?.areas ??
      {};
    const temasManuales =
      this.storage.manualDelCurso(this.cursoActual())[this.trimestre()] ?? {};
    const nombresAreas = new Set([
      ...AREAS_NOMBRES,
      ...Object.keys(contenidos),
      ...Object.keys(temasManuales),
    ]);
    return [...nombresAreas].map(
      (area): [string, string[]] => [area, contenidos[area] ?? []]
    );
  });
  protected readonly hayContenidosPat = computed(() =>
    this.areas().some(([, contenidos]) => contenidos.length > 0)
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
    const seleccion = this.seleccionados();
    const marcados = Object.values(seleccion).reduce(
      (total, lista) => total + lista.length,
      0
    );
    const manuales = this.storage.manualDelCurso(this.cursoActual())[this.trimestre()] ?? {};
    const marcadosManuales = Object.entries(manuales).reduce(
      (total, [area, temas]) =>
        total + temas.filter((tema) => seleccion[area]?.includes(tema.texto)).length,
      0
    );
    return `${marcados} contenido(s) seleccionado(s), incluidos ${marcadosManuales} tema(s) personalizado(s).`;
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

  protected contenidosDeArea(area: string, contenidosPat: string[]): string[] {
    return [
      ...new Set([
        ...contenidosPat,
        ...this.temasDe(area).map((tema) => tema.texto),
      ]),
    ];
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
    this.resultado.set('');
    this.problemasSintaxis.set([]);

    const datosLocales: Record<string, string> = {
      '[[DISTRITO]]': datos.distrito,
      '[[UNIDAD_EDUCATIVA]]': datos.unidadEducativa,
      '[[CURSO]]': this.etiquetaGrado(this.cursoActual()),
      '[[PARALELO]]': datos.paralelo,
      '[[DOCENTE]]': datos.docente,
      '[[GESTION]]': datos.gestion,
      '[[MES]]': datos.mes,
      '[[FECHA_INICIO]]': datos.fechaIni,
      '[[FECHA_FIN]]': datos.fechaFin,
      '[[NUMERO_PDC]]': datos.numeroPDC,
      '[[PROYECTO_SOCIOPRODUCTIVO]]': datos.proyectoSP,
    };
    const semanasAsignadas = this.storage.manualDelCurso(this.cursoActual())[trim] ?? {};
    const entrada = {
      nivel: 'Primaria Comunitaria Vocacional',
      curso: this.cursoActual(),
      trimestre: trim,
      adaptacion: datos.adaptacion,
      periodosPorArea: Object.fromEntries(
        Object.keys(seleccion).map((area) => [
          area,
          area === 'Técnica Tecnológica'
            ? 3
            : area === 'Valores, Espiritualidades y Religiones'
              ? 1
              : 2,
        ])
      ),
      contenidosPorArea: seleccion,
      semanasAsignadas: Object.fromEntries(
        Object.entries(semanasAsignadas).map(([area, temas]) => [
          area,
          temas.map(({ texto, semana }) => ({ texto, semana })),
        ])
      ),
      datosReferenciales: {
        distrito: '[[DISTRITO]]',
        unidadEducativa: '[[UNIDAD_EDUCATIVA]]',
        curso: '[[CURSO]]',
        paralelo: '[[PARALELO]]',
        docente: '[[DOCENTE]]',
        gestion: '[[GESTION]]',
        mes: '[[MES]]',
        fechaInicio: '[[FECHA_INICIO]]',
        fechaFin: '[[FECHA_FIN]]',
        numeroPdc: '[[NUMERO_PDC]]',
        proyectoSocioProductivo: '[[PROYECTO_SOCIOPRODUCTIVO]]',
      },
    };

    try {
      const respuesta = await this.gemini.generarTexto(PROMPT_MAESTRO_PDC, entrada);
      const htmlExtraido = this.completarDatosLocales(this.extraerHtmlPdc(respuesta), datosLocales);
      const htmlConEtiquetasSemanales = this.normalizarEtiquetasSemanales(htmlExtraido);
      // La IA puede omitir algún </table>. Se equilibra antes de validar para
      // que un cierre faltante no bloquee la generación del PDC.
      const html = repararTablasPDC(htmlConEtiquetasSemanales);
      const problemas = validarSintaxisPDC(html);
      if (problemas.length) throw new Error(problemas.join(' '));

      this.resultado.set(html);
      this.problemasSintaxis.set([]);
      this.avisos.ok('PDC generado directamente con IA.');
      setTimeout(
        () => document.getElementById('resultado')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        50
      );
    } catch (error) {
      const detalle =
        error instanceof Error ? error.message : this.gemini.error() || 'Error desconocido.';
      this.avisos.error(`No se pudo generar el PDC con IA: ${detalle}`);
    }
  }

  /** Une los contenidos marcados con los temas personalizados del trimestre. */
  private obtenerSeleccionados(): Record<string, string[]> {
    const mapa: Record<string, string[]> = {};
    for (const [area, contenidos] of Object.entries(this.seleccionados())) {
      if (contenidos.length) mapa[area] = [...contenidos];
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
    const lineas = (this.nuevosTemas()[area] ?? '')
      .split(/\r?\n/)
      .map((texto) => texto.trim())
      .filter(Boolean);
    if (!lineas.length) {
      this.avisos.error('Escribe o pega al menos un tema, uno por línea.');
      return;
    }

    let agregados = 0;
    let duplicados = 0;
    const invalidos: string[] = [];
    const seleccionadosPorArea = new Set(this.seleccionados()[area] ?? []);
    for (const texto of lineas) {
      if (texto.length < 4) {
        invalidos.push(texto);
        continue;
      }
      if (
        this.storage.agregarTemaManual(
          this.cursoActual(),
          this.trimestre(),
          area,
          texto
        )
      ) {
        agregados++;
        seleccionadosPorArea.add(texto);
      } else {
        duplicados++;
      }
    }

    this.actualizarNuevoTema(area, invalidos.join('\n'));
    if (agregados) {
      const mapa = { ...this.seleccionados(), [area]: [...seleccionadosPorArea] };
      this.seleccionados.set(mapa);
      this.storage.guardarSeleccion(this.cursoActual(), this.trimestre(), mapa);
      const resultado = agregados === 1
        ? `Se agregó 1 tema en ${area}.`
        : `Se agregaron ${agregados} temas en ${area}.`;
      const detalles = [
        duplicados ? `${duplicados} duplicado(s) omitido(s)` : '',
        invalidos.length ? `${invalidos.length} línea(s) pendiente(s): cada tema debe tener al menos 4 caracteres` : '',
      ].filter(Boolean);
      this.avisos.ok(`${resultado}${detalles.length ? ` ${detalles.join('. ')}.` : ''}`);
      return;
    }
    if (invalidos.length) {
      this.avisos.error('Cada tema debe tener al menos 4 caracteres. Las líneas por corregir quedaron en el campo.');
      return;
    }
    this.avisos.error(`Todos los temas ya existen en ${area}.`);
  }

  protected cambiarSemanaTema(area: string, id: string, valor: string): void {
    const semana = Number(valor) || 0;
    this.storage.actualizarTemaManual(this.cursoActual(), this.trimestre(), area, id, { semana });
    this.seleccionados.set({ ...this.seleccionados() });
  }

  protected eliminarTemaManual(area: string, id: string): void {
    const tema = this.temasDe(area).find((item) => item.id === id);
    this.storage.eliminarTemaManual(this.cursoActual(), this.trimestre(), area, id);
    if (tema) {
      const mapa = {
        ...this.seleccionados(),
        [area]: (this.seleccionados()[area] ?? []).filter((contenido) => contenido !== tema.texto),
      };
      this.seleccionados.set(mapa);
      this.storage.guardarSeleccion(this.cursoActual(), this.trimestre(), mapa);
    }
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
      gestion: '2027',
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

  private etiquetaGrado(grado: string): string {
    return this.cursos.find((curso) => curso.id === grado)?.nombre ?? grado;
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
      ? `Configuración Gemini guardada (${this.gemini.apiVersion()}/${this.gemini.model()}).`
      : `Configuración guardada. Sin API key (se intentará Firebase AI). Modelo: ${this.gemini.model()}.`);
  }

  private extraerHtmlPdc(respuesta: string): string {
    let html = (respuesta || '').trim();
    html = html.replace(/^```(?:html)?\s*/i, '').replace(/\s*```$/i, '').trim();

    const cuerpo = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    if (cuerpo) {
      html = cuerpo[1].trim();
    } else {
      html = html
        .replace(/<!doctype html>/i, '')
        .replace(/<\/?(?:html|head|body)\b[^>]*>/gi, '')
        .trim();
    }

    if (!/<table\b[\s\S]*<\/table>/i.test(html)) {
      throw new Error('La IA no devolvió el PDC en formato de tabla HTML. Intenta generar nuevamente.');
    }
    if (![1, 2, 3, 4].every((semana) => new RegExp(`SEMANA\\s*${semana}`, 'i').test(html))) {
      throw new Error('La respuesta de la IA no contiene las cuatro semanas del PDC.');
    }
    return html;
  }

  private completarDatosLocales(html: string, datos: Record<string, string>): string {
    let salida = html;
    for (const [marcador, valor] of Object.entries(datos)) {
      salida = salida.split(marcador).join(escaparHTML(valor || '[Completar]'));
    }
    return salida;
  }

  private normalizarEtiquetasSemanales(html: string): string {
    return html.replace(
      /(?:<(?:strong|b)\b[^>]*>\s*)?semana\s*([1-4])\s*:(?:\s*<\/(?:strong|b)>)?/gi,
      (_etiqueta, numero: string) => `<strong>semana ${numero}:</strong>`
    );
  }

  protected guardarAprendizajeIa(): void {
    const nota = this.notaAprendizajeInput().trim();
    if (!nota) {
      this.avisos.error('Escribe una regla o corrección para que la IA la aprenda.');
      return;
    }
    this.gemini.guardarAprendizaje(nota);
    this.notaAprendizajeInput.set('');
    this.avisos.ok('Regla guardada. La IA la aplicará en las próximas generaciones.');
  }

  protected limpiarAprendizajeIa(): void {
    this.gemini.limpiarMemoria();
    this.avisos.ok('Memoria de aprendizaje de IA limpiada.');
  }

  private async cargarDesdeNube(): Promise<void> {
    const uid = this.auth.uid();
    if (!uid) return;
    try {
      const doc = await this.planificadorFs.obtenerPorUid(uid);
      if (doc?.estado) {
        const requiereMigracion = Number(doc.estado.version) < ESTADO_VERSION;
        this.storage.estado.set(sanearEstado(doc.estado));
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
        if (requiereMigracion) void this.guardarEnNube();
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
    } catch (error) {
      console.warn('Error al sincronizar el estado con Firebase:', error);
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
      gestion: datos['gestion'] || '2027',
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

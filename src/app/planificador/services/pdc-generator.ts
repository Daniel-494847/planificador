// Generación del documento Plan de Desarrollo Curricular.
// Port a TypeScript de las funciones de generación de js/app.js (sin DOM).
import {
  AREAS_META,
  bancosIndicadores,
  patData,
} from '../data/pat.data';
import { normalizarTexto } from './classifier';
import { escaparHTML, nombreGestion, nombreUnidadCorto } from './util';
import type { Indicadores, Momentos, TemaManual } from '../../core/models';

export interface DatosDocumento {
  distrito: string;
  unidad: string;
  curso: string;
  docente: string;
  gestion: string;
  proyecto: string;
}

export interface PdcEntrada {
  /** '1' | '2' | '3' */
  trimestre: string;
  /** 'sin_adaptaciones' | 'significativa' | 'no_significativa' | 'acceso' */
  adaptacion: string;
  mes: string;
  fechaIni: string;
  fechaFin: string;
  numeroPDC: string;
  datos: DatosDocumento;
  /** Contenidos por área, ya con temas manuales incluidos y sin duplicados. */
  seleccionados: Record<string, string[]>;
  /** Temas manuales del trimestre: trimestre -> área -> temas. */
  manual: Record<string, Record<string, TemaManual[]>>;
}

export interface PdcResultado {
  html: string;
  problemas: string[];
}

interface AdaptacionArea {
  dificultad: string;
  adaptacion: string;
  criterios: Indicadores;
}

/** Plantilla de momentos metodológicos por área (4 variantes por tipo). */
interface PlantillaMomentos {
  practica: string[];
  teoria: string[];
  produccion: string[];
  valoracion: string[];
}

function generarMomentosEspecificos(area: string, contenido: string, semana: number): Momentos {
            const plantillas: Record<string, PlantillaMomentos> = {
                "Comunicación y Lenguajes": {
                    practica: [
                        `Realizamos una lluvia de ideas sobre situaciones donde existen opiniones opuestas relacionadas con: {contenido}.`,
                        `Observamos un video o escuchamos un audio de un debate/entrevista infantil para identificar cómo defienden sus ideas.`,
                        `Leemos un texto (entrevista, artículo o poesía) relacionado con el tema y compartimos primeras impresiones.`,
                        `Realizamos juegos de roles asumiendo el papel de entrevistador y entrevistado o debatientes.`
                    ],
                    teoria: [
                        `Conceptualizamos el debate/entrevista y las características del lenguaje formal en contextos académicos y comunitarios.`,
                        `Analizamos la estructura de la argumentación (tesis, base y conclusión) y las reglas de acentuación correspondientes.`,
                        `Estudiamos las partes del texto y las reglas ortográficas y gramaticales vinculadas al contenido.`,
                        `Explicamos los modos verbales y su uso adecuado dentro de la expresión oral y escrita.`
                    ],
                    produccion: [
                        `Elaboramos un guion básico de debate o cuestionario de entrevista sobre temas del contexto escolar y comunitario.`,
                        `Realizamos un simulacro de debate aplicando argumentos sólidos y lenguaje formal.`,
                        `Redactamos un cuestionario o producimos un texto escrito aplicando las reglas estudiadas.`,
                        `Ejecutamos entrevistas reales o debates y grabamos los resultados para su análisis posterior.`
                    ],
                    valoracion: [
                        `Reflexionamos sobre la importancia del respeto a la opinión ajena y el uso de la palabra como puente de comunicación.`,
                        `Valoramos la argumentación como herramienta para evitar la violencia y construir consensos.`,
                        `Apreciamos la lectura y la escritura como medios para conocer trayectorias y expresar ideas con claridad.`,
                        `Reflexionamos sobre el uso del lenguaje formal y la escucha activa en la convivencia comunitaria.`
                    ]
                },
                "Ciencias Sociales": {
                    practica: [
                        `Observamos un mapa histórico y dialogamos sobre los primeros contactos y las pérdidas territoriales de Bolivia.`,
                        `Escuchamos relatos o leyendas sobre la resistencia cultural de nuestros ancestros.`,
                        `Realizamos un sociodrama breve representando situaciones de la época colonial o de lucha.`,
                        `Visitamos de forma virtual o mediante imágenes un sitio histórico o museo relacionado con el tema.`
                    ],
                    teoria: [
                        `Investigamos y sistematizamos las causas y consecuencias de la invasión española y las pérdidas territoriales.`,
                        `Analizamos los mecanismos de imposición cultural, religiosa y económica de la colonia.`,
                        `Estudiamos el funcionamiento de la mita, la encomienda y el sistema de tributos coloniales.`,
                        `Conceptualizamos la ruptura de los sistemas de producción comunitaria y la importancia de la soberanía.`
                    ],
                    produccion: [
                        `Elaboramos un cuadro comparativo sobre la vida antes y después del contacto inicial o de las pérdidas territoriales.`,
                        `Realizamos un mural creativo que rescate elementos culturales que sobrevivieron a la colonia.`,
                        `Dibujamos diagramas sobre el flujo de riquezas o elaboramos mapas conceptuales históricos.`,
                        `Redactamos un ensayo breve sobre la importancia de la soberanía económica y cultural hoy en día.`
                    ],
                    valoracion: [
                        `Reflexionamos sobre el derecho fundamental a la vida, la libertad y la soberanía de los pueblos.`,
                        `Apreciamos la riqueza de la identidad pluricultural y lingüística actual de Bolivia.`,
                        `Evaluamos críticamente cómo el extractivismo y la explotación afectaron a las comunidades.`,
                        `Reflexionamos sobre la importancia de recuperar prácticas económicas y culturales comunitarias sostenibles.`
                    ]
                },
                "Artes Plásticas y Visuales": {
                    practica: [
                        `Observamos diferentes objetos del entorno y trazamos líneas simples usando las escuadras.`,
                        `Medimos nuestras hojas de trabajo y marcamos puntos guía para el uso de instrumentos geométricos.`,
                        `Exploramos imágenes de petroglifos y pictogramas hallados en Bolivia y comentamos sus formas.`,
                        `Diseñamos un boceto que combine estructuras lineales técnicas con figuras de petroglifos o motivos locales.`
                    ],
                    teoria: [
                        `Definimos las funciones de la escuadra y el cartabón en el trazado de paralelas y perpendiculares.`,
                        `Conceptualizamos la importancia del formato, el margen y la organización visual en el dibujo técnico.`,
                        `Investigamos el origen y la función comunicativa de los diseños decorativos ancestrales.`,
                        `Sistematizamos el proceso de composición artística integrando técnica y creatividad.`
                    ],
                    produccion: [
                        `Elaboramos una lámina de práctica con diversos ángulos y tramas lineales precisas.`,
                        `Realizamos el rotulado y trazado de márgenes estandarizados en nuestros cuadernos.`,
                        `Dibujamos una serie de pictogramas tradicionales respetando sus proporciones originales.`,
                        `Elaboramos un cuadro decorativo final que represente una escena inspirada en el pasado o en la prevención de la violencia.`
                    ],
                    valoracion: [
                        `Reflexionamos sobre la importancia de la precisión en el dibujo para diversas profesiones y oficios.`,
                        `Apreciamos el orden y la estética en la organización de nuestros materiales de estudio.`,
                        `Analizamos el valor de estas expresiones como base de nuestra identidad cultural.`,
                        `Dialogamos sobre cómo el arte actual puede rescatar saberes de nuestros ancestros.`
                    ]
                },
                "Ciencias Naturales": {
                    practica: [
                        `Partimos de un recorrido por las inmediaciones de la unidad educativa para identificar la gestión de residuos y el acceso al agua.`,
                        `Realizamos ejercicios de respiración consciente para observar el movimiento del tórax y dialogamos sobre el aire que respiramos.`,
                        `Observamos videos o láminas que muestran la diferencia entre un pulmón sano y uno afectado por contaminación o tabaco.`,
                        `Investigamos sobre las fuentes de contaminación del aire o erosión en nuestra comunidad y compartimos hallazgos.`
                    ],
                    teoria: [
                        `Conceptualizamos el saneamiento básico (agua, alcantarillado, basura) y su relación con la prevención de enfermedades.`,
                        `Analizamos la anatomía del sistema respiratorio y su funcionamiento en el intercambio gaseoso.`,
                        `Conceptualizamos las sustancias tóxicas del cigarrillo y las enfermedades respiratorias asociadas.`,
                        `Analizamos cómo la contaminación del aire y la erosión afectan a los sistemas de vida y los métodos de prevención.`
                    ],
                    produccion: [
                        `Elaboramos un mapa de riesgos sanitarios de nuestro barrio o comunidad.`,
                        `Construimos un modelo mecánico de pulmones utilizando botellas de plástico y globos.`,
                        `Elaboramos mensajes preventivos y afiches creativos contra el consumo de tabaco y la contaminación.`,
                        `Redactamos un decálogo de acciones para reducir riesgos sanitarios y ambientales en la comunidad.`
                    ],
                    valoracion: [
                        `Reflexionamos sobre nuestra responsabilidad individual y colectiva en el mantenimiento de la limpieza pública.`,
                        `Valoramos la importancia del aire puro y del cuidado del cuerpo para el correcto funcionamiento del organismo.`,
                        `Asumimos una postura crítica frente a las presiones sociales y el consumo de sustancias nocivas.`,
                        `Reflexionamos sobre el derecho a vivir en un medio ambiente sano y libre de contaminantes.`
                    ]
                },
                "Matemática": {
                    practica: [
                        `Partimos de la repartición de alimentos locales (frutas u objetos) para identificar fracciones y proporciones.`,
                        `Observamos y medimos las puertas, ventanas o canchas del aula y la escuela (cuadriláteros).`,
                        `Identificamos líneas paralelas y perpendiculares en el diseño de las canchas deportivas o del edificio.`,
                        `Jugamos a "ubicar el tesoro" o figuras usando coordenadas en el patio o en una cuadrícula grande.`
                    ],
                    teoria: [
                        `Conceptualizamos las fracciones simples y complejas y los algoritmos de resolución de problemas fraccionarios.`,
                        `Clasificamos los paralelogramos y analizamos sus propiedades, fórmulas de perímetro y área.`,
                        `Definimos paralelismo y perpendicularidad en figuras y cuerpos geométricos.`,
                        `Conceptualizamos el sistema de ejes coordenados y la ubicación de puntos en el plano cartesiano.`
                    ],
                    produccion: [
                        `Elaboramos un recetario o problemas contextualizados con cantidades fraccionarias.`,
                        `Realizamos maquetas de figuras planas utilizando cartón reciclado y calculamos sus medidas.`,
                        `Dibujamos planos arquitectónicos sencillos aplicando trazos geométricos precisos.`,
                        `Representamos figuras geométricas complejas dentro del plano cartesiano.`
                    ],
                    valoracion: [
                        `Reflexionamos sobre la importancia de la equidad en la distribución de recursos y la precisión matemática.`,
                        `Valoramos la utilidad de la geometría en las construcciones y el diseño de nuestra comunidad.`,
                        `Reflexionamos sobre la precisión geométrica en el arte, la arquitectura y la vida cotidiana.`,
                        `Apreciamos el uso de la tecnología y los mapas para la ubicación espacial y la resolución de problemas.`
                    ]
                },
                "Técnica Tecnológica": {
                    practica: [
                        `Observamos motores reciclados de juguetes antiguos y componentes electrónicos básicos.`,
                        `Manipulamos transformadores o pilas en desuso para ver su estructura interna (con seguridad).`,
                        `Comprobamos el voltaje de diferentes pilas con un tester o de forma segura.`,
                        `Ensamblamos la estructura del robot o mecanismo usando material del entorno.`
                    ],
                    teoria: [
                        `Conceptualizamos la función del motor y de los componentes electrónicos básicos.`,
                        `Analizamos la diferencia entre corriente continua y alterna y las normas de seguridad.`,
                        `Estudiamos la composición y capacidad de las baterías y el uso de fuentes de energía.`,
                        `Definimos la lógica de movimiento, tracción y ensamblaje de un juguete robot móvil.`
                    ],
                    produccion: [
                        `Elaboramos un circuito simple de prueba o un mecanismo básico funcional.`,
                        `Esquematizamos el funcionamiento de un transformador o conexión básica.`,
                        `Instalamos portapilas y conectamos fuentes de energía en nuestras bases de trabajo.`,
                        `Finalizamos la construcción del juguete robot móvil o mecanismo funcional.`
                    ],
                    valoracion: [
                        `Reflexionamos sobre la importancia del reciclaje electrónico y el uso responsable de la energía.`,
                        `Reflexionamos sobre el uso seguro de la energía eléctrica en el hogar y la escuela.`,
                        `Valoramos el impacto ambiental de las pilas y el uso de alternativas recargables.`,
                        `Apreciamos la capacidad creativa para resolver problemas técnicos con materiales del entorno.`
                    ]
                }
            };

            // Default genérico si no hay plantilla específica
            const def = {
                practica: [`Partimos de los saberes previos y experiencias cotidianas relacionadas con: {contenido}.`],
                teoria: [`Conceptualizamos de forma colectiva el contenido: {contenido}, utilizando ejemplos del contexto local.`],
                produccion: [`Aplicamos lo aprendido mediante actividades productivas y creativas vinculadas a {contenido}.`],
                valoracion: [`Reflexionamos de manera comunitaria sobre lo aprendido y su aporte a la convivencia pacífica y al PSP.`]
            };

            const p = plantillas[area] || def;
            // Variamos el índice para que no siempre sea el mismo orden
            const base = (semana - 1) % 4;
            const idx = (base + Math.floor(Math.random() * 2)) % 4;
            const contenidoTxt = (contenido || 'el contenido del mes');
            const reemplazar = (txt: string) => String(txt || '').replace(/\{contenido\}/g, contenidoTxt);
            const asegurarContenido = (txt: string) => {
                const base = reemplazar(txt);
                const norm = normalizarTexto(base);
                const clave = normalizarTexto(contenidoTxt);
                if (!clave || norm.includes(clave)) return base;
                const limpio = base.trim().replace(/[.]+$/, '');
                return `${limpio}, desarrollando de manera articulada el contenido "${contenidoTxt}".`;
            };
            return {
                practica: asegurarContenido(p.practica[idx] || p.practica[0]),
                teoria: asegurarContenido(p.teoria[idx] || p.teoria[0]),
                produccion: asegurarContenido(p.produccion[idx] || p.produccion[0]),
                valoracion: asegurarContenido(p.valoracion[idx] || p.valoracion[0])
            };
        }

        // ========== HELPERS DE VARIEDAD (cada generación es distinta) ==========
        function shuffle<T>(arr: T[]): T[] {
            const a = [...arr];
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }
        function pick<T>(arr: T[]): T {
            return arr[Math.floor(Math.random() * arr.length)];
        }
        const verbosObjetivo: Record<string, string[]> = {
            "Comunicación y Lenguajes": ["Fortalece", "Desarrolla", "Potencia", "Consolida", "Promueve"],
            "Ciencias Sociales": ["Analiza", "Examina", "Comprende", "Valora", "Interpreta"],
            "Artes Plásticas y Visuales": ["Aplica", "Emplea", "Utiliza", "Desarrolla", "Crea"],
            "Ciencias Naturales": ["Analiza", "Investiga", "Explora", "Comprende", "Explica"],
            "Matemática": ["Aplica", "Resuelve", "Utiliza", "Desarrolla", "Emplea"],
            "Técnica Tecnológica": ["Aplica", "Construye", "Desarrolla", "Emplea", "Implementa"],
            "Educación Física y Deportes": ["Practica", "Ejecuta", "Desarrolla", "Fortalece", "Aplica"],
            "Educación Musical": ["Interpreta", "Valora", "Desarrolla", "Practica", "Expresa"],
            "Valores, Espiritualidades y Religiones": ["Reconoce", "Valora", "Promueve", "Fortalece", "Asume"]
        };
        const verbosSer = ["Demuestra", "Manifiesta", "Practica", "Asume", "Evidencia", "Muestra"];
        const verbosSaber = ["Identifica", "Explica", "Reconoce", "Describe", "Comprende", "Diferencia", "Clasifica", "Relaciona"];
        const verbosHacer = ["Elabora", "Produce", "Participa", "Construye", "Redacta", "Ejecuta", "Realiza", "Aplica"];

        export function variarIndicadores(indBase: Indicadores): Indicadores {
            // Mezcla y cambia verbos para que cada generación sea distinta
            const ser = shuffle(indBase.ser).map(txt => {
                const resto = txt.replace(/^(Demuestra|Manifiesta|Practica|Asume|Evidencia|Muestra)\s+/i, '');
                return pick(verbosSer) + " " + resto;
            });
            const saber = shuffle(indBase.saber).map(txt => {
                const resto = txt.replace(/^(Identifica|Explica|Reconoce|Describe|Comprende|Diferencia|Clasifica|Relaciona)\s+/i, '');
                return pick(verbosSaber) + " " + resto;
            });
            const hacer = shuffle(indBase.hacer).map(txt => {
                const resto = txt.replace(/^(Elabora|Produce|Participa|Construye|Redacta|Ejecuta|Realiza|Aplica)\s+/i, '');
                return pick(verbosHacer) + " " + resto;
            });
            return { ser, saber, hacer };
        }

        export function generarObjetivoArea(area: string, contenidos: string[]): string {
            const v = pick(verbosObjetivo[area] || ["Desarrolla"]);
            const temas = contenidos.slice(0, 3).join(', ');
            const temas2 = contenidos.slice(0, 2).join(' y ');
            
            const plantillas: Record<string, string[]> = {
                "Comunicación y Lenguajes": [
                    `${v} las capacidades comunicativas de expresión oral y producción escrita mediante el estudio de ${temas}, aplicando correctamente las reglas de acentuación y modos verbales, para promover el uso del lenguaje formal y la argumentación crítica en la comunidad educativa.`,
                    `${v} la expresión oral y la producción escrita a partir de ${temas2}, fortaleciendo el lenguaje formal, la argumentación y el respeto en la comunicación comunitaria.`,
                    `${v} habilidades de lectura comprensiva, escritura creativa y expresión oral relacionadas con ${temas}, orientadas al diálogo respetuoso y a la construcción de consensos.`
                ],
                "Ciencias Sociales": [
                    `${v} críticamente ${temas2}, promoviendo el respeto a la diversidad cultural y la valoración de la soberanía nacional para consolidar la identidad del Estado Plurinacional.`,
                    `${v} las consecuencias históricas de ${temas2}, fortaleciendo la conciencia crítica y el sentido de pertenencia al Estado Plurinacional.`,
                    `${v} los procesos históricos vinculados a ${temas2}, impulsando el respeto a los pueblos originarios y la valoración de la soberanía.`
                ],
                "Artes Plásticas y Visuales": [
                    `${v} el manejo de instrumentos geométricos y la simbología de los pueblos originarios en la creación de diseños decorativos relacionados con ${temas2}, fortaleciendo la precisión técnica y la valoración de nuestra identidad cultural.`,
                    `${v} técnicas de dibujo y composición inspiradas en ${temas2}, desarrollando la creatividad y el aprecio por los saberes ancestrales.`,
                    `${v} diseños decorativos y composiciones artísticas a partir de ${temas2}, integrando precisión técnica e identidad cultural.`
                ],
                "Ciencias Naturales": [
                    `${v} ${temas2}, promoviendo hábitos de vida saludable y el cuidado del medio ambiente para prevenir riesgos en la salud comunitaria.`,
                    `${v} la estructura y función relacionadas con ${temas2}, impulsando prácticas de cuidado del cuerpo y del entorno.`,
                    `${v} procesos naturales vinculados a ${temas2}, fortaleciendo la conciencia ambiental y los hábitos saludables.`
                ],
                "Matemática": [
                    `${v} propiedades geométricas y resolución de problemas fraccionarios en situaciones de la vida cotidiana relacionadas con ${temas2}, para fortalecer el pensamiento lógico-matemático.`,
                    `${v} operaciones con fracciones y conceptos geométricos vinculados a ${temas2}, resolviendo problemas del contexto comunitario.`,
                    `${v} el pensamiento lógico-matemático mediante ${temas2}, aplicados a situaciones reales de la vida cotidiana.`
                ],
                "Técnica Tecnológica": [
                    `${v} conocimientos sobre ${temas2} mediante la construcción de mecanismos básicos y juguetes robóticos para promover la innovación tecnológica en la comunidad.`,
                    `${v} componentes electrónicos y fuentes de energía en la elaboración de mecanismos relacionados con ${temas2}, impulsando la creatividad tecnológica.`,
                    `${v} soluciones tecnológicas a partir de ${temas2}, fortaleciendo la innovación y el trabajo colaborativo.`
                ],
                "Educación Física y Deportes": [
                    `${v} ${temas2} fortaleciendo hábitos de nutrición, hidratación e higiene y la convivencia cooperativa en igualdad de género.`,
                    `${v} habilidades motrices y deportivas vinculadas a ${temas2}, promoviendo el juego limpio y la salud integral.`,
                    `${v} actividades físicas y deportivas relacionadas con ${temas2}, impulsando la cooperación y los hábitos saludables.`
                ],
                "Educación Musical": [
                    `${v} ${temas2}, desarrollando la sensibilidad musical y el sentido de pertenencia a través de la práctica coral e instrumental.`,
                    `${v} la práctica musical a partir de ${temas2}, fortaleciendo la expresión artística y la identidad cultural.`,
                    `${v} himnos, ritmos y danzas vinculados a ${temas2}, promoviendo la valoración de la diversidad musical boliviana.`
                ],
                "Valores, Espiritualidades y Religiones": [
                    `${v} ${temas2}, fortaleciendo la convivencia pacífica, la justicia social y el bienestar común en la comunidad educativa.`,
                    `${v} principios de justicia, dualidad y bienestar común relacionados con ${temas2}, impulsando la paz y el respeto a la diversidad.`,
                    `${v} la práctica de valores sociocomunitarios a partir de ${temas2}, orientada a la prevención de la violencia y la armonía comunitaria.`
                ]
            };
            const opciones = plantillas[area] || [`${v} ${temas}, desarrollando los contenidos del mes.`];
            return pick(opciones);
        }

        export function generarAdaptacionArea(area: string, contenidos: string[], tipo: string): AdaptacionArea {
            const contTexto = contenidos.slice(0, 2).join(' y ');
            const contCorto = contenidos[0] || "el contenido del mes";

            // Dificultades específicas por área
            const dificultades: Record<string, string[]> = {
                "Comunicación y Lenguajes": [
                    "Dificultad en la expresión oral fluida y en la organización de ideas al argumentar o entrevistar",
                    "Dificultad en la lectoescritura y en la aplicación de reglas ortográficas durante la producción de textos",
                    "Dificultad para estructurar un debate o entrevista de forma coherente"
                ],
                "Ciencias Sociales": [
                    "Dificultad para comprender secuencias históricas y relacionar causas-consecuencias",
                    "Dificultad en la comprensión de conceptos abstractos de la época colonial y la soberanía",
                    "Dificultad para ubicar hechos históricos en el tiempo y en el espacio (mapa)"
                ],
                "Artes Plásticas y Visuales": [
                    "Dificultad en el manejo fino de instrumentos geométricos y en la precisión del trazo",
                    "Dificultad para coordinar el uso de escuadras, regla y transportador en diseños",
                    "Dificultad en la composición visual y en la reproducción de proporciones de pictogramas"
                ],
                "Ciencias Naturales": [
                    "Dificultad para comprender procesos abstractos del cuerpo humano y del medio ambiente",
                    "Dificultad en la memorización de estructuras anatómicas y su función",
                    "Dificultad para relacionar hábitos cotidianos con la prevención de riesgos sanitarios"
                ],
                "Matemática": [
                    "Dificultad en el razonamiento lógico-matemático y en la resolución de problemas fraccionarios",
                    "Dificultad para comprender propiedades de figuras geométricas y ubicar puntos en el plano",
                    "Dificultad en el cálculo de perímetros, áreas y operaciones con fracciones"
                ],
                "Técnica Tecnológica": [
                    "Dificultad en la coordinación motriz fina al ensamblar componentes electrónicos",
                    "Dificultad para seguir secuencias de armado de circuitos o mecanismos",
                    "Dificultad en la comprensión de conceptos de energía y conexiones eléctricas básicas"
                ],
                "Educación Física y Deportes": [
                    "Dificultad en la coordinación motriz gruesa y en la ejecución de desplazamientos",
                    "Dificultad para seguir reglas de juego y secuencias de movimientos deportivos",
                    "Dificultad en el control del equilibrio y la orientación espacial en cancha"
                ],
                "Educación Musical": [
                    "Dificultad en la discriminación auditiva y en la entonación de melodías",
                    "Dificultad para seguir el ritmo y los compases en la práctica coral o instrumental",
                    "Dificultad en la lectura de figuras rítmicas básicas"
                ],
                "Valores, Espiritualidades y Religiones": [
                    "Dificultad para interiorizar conceptos abstractos de justicia, dualidad y bienestar común",
                    "Dificultad en la expresión de ideas sobre diversidad religiosa y resolución de conflictos",
                    "Dificultad para relacionar valores con situaciones concretas de la convivencia diaria"
                ]
            };
            let dificultad = pick(dificultades[area] || ["Dificultad general de aprendizaje / ritmo de aprendizaje diferente"]);

            // Adaptaciones ESPECÍFICAS por área y tipo
            const adaptacionesPorArea: Record<string, Record<string, string[]>> = {
                "Comunicación y Lenguajes": {
                    significativa: [
                        `Priorizamos la expresión oral sobre la escritura. Se utilizan imágenes, pictogramas y plantillas prediseñadas para organizar el debate o la entrevista. Se reduce la extensión de los textos escritos y se permite responder con palabras clave. Tiempo adicional y evaluación centrada en la participación oral. Contenidos prioritarios: ${contTexto}.`,
                        `Se simplifica la estructura del debate/entrevista a 3 preguntas básicas con apoyo visual. Uso de grabaciones cortas y roles dramatizados. La producción escrita se limita a completar esquemas. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo para la planificación del debate y la redacción de la entrevista. Trabajo en pareja con compañero monitor. Uso de organizadores gráficos y ejemplos de entrevistas reales del contexto. Se mantienen los objetivos esenciales. Contenidos: ${contTexto}.`,
                        `Reducción de la cantidad de preguntas del cuestionario y apoyo con modelos de lenguaje formal. Se prioriza la práctica oral con retroalimentación inmediata. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Material impreso ampliado de las partes de la entrevista y del debate. Ubicación preferente cerca del docente. Apoyo auditivo con grabaciones y tiempo adicional para la expresión oral y escrita. Contenidos: ${contTexto}.`
                    ]
                },
                "Ciencias Sociales": {
                    significativa: [
                        `Uso intensivo de mapas, imágenes históricas y videos cortos. Se simplifica el vocabulario técnico (mita, encomienda, soberanía) y se permite expresar aprendizajes mediante dibujos o selección de imágenes. Evaluación centrada en la identificación visual de hechos y personajes. Contenidos prioritarios: ${contTexto}.`,
                        `Se trabaja con líneas de tiempo ilustradas y sociodramas breves. Respuestas orales o de opción múltiple en lugar de ensayos. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo para la lectura de textos históricos. Uso de mapas conceptuales simplificados y trabajo en pareja. Ejemplos contextualizados a nuestra comunidad y Bolivia. Se mantienen los objetivos esenciales. Contenidos: ${contTexto}.`,
                        `Reducción de la cantidad de hechos a memorizar; se priorizan causas y consecuencias principales con apoyo de láminas. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Mapas y láminas en tamaño ampliado. Ubicación preferente. Tiempo adicional para ubicar hechos en el mapa y para la producción de esquemas. Contenidos: ${contTexto}.`
                    ]
                },
                "Artes Plásticas y Visuales": {
                    significativa: [
                        `Se prioriza el trazo guiado y el uso de plantillas de escuadras y ángulos. Se reduce la complejidad de los diseños de pictogramas/petroglifos a formas básicas. Evaluación centrada en el esfuerzo y la participación más que en la precisión técnica. Contenidos prioritarios: ${contTexto}.`,
                        `Uso de material pre-dibujado para completar y colorear. Apoyo mano sobre mano en el manejo de escuadras cuando sea necesario. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo para el trazado de márgenes y diseños. Trabajo en pareja para el uso de escuadras. Modelos paso a paso de pictogramas. Se mantienen los objetivos de precisión y valoración cultural. Contenidos: ${contTexto}.`,
                        `Reducción del número de ejercicios de trazo; se prioriza un diseño final bien logrado con apoyo de guías visuales. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Instrumentos de trazo con mango grueso si se requiere. Hojas con márgenes premarcados. Tiempo adicional y espacio de trabajo amplio. Contenidos: ${contTexto}.`
                    ]
                },
                "Ciencias Naturales": {
                    significativa: [
                        `Sustitución de lecturas densas por esquemas e imágenes del sistema respiratorio / saneamiento. Construcción de modelos concretos (pulmones con botella). Evaluación oral o mediante señalización de partes. Contenidos prioritarios: ${contTexto}.`,
                        `Se trabaja con maquetas y clasificación física de desechos. Respuestas mediante selección de imágenes. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo en la construcción de modelos y en la elaboración de afiches preventivos. Trabajo con compañero monitor. Ejemplos del contexto de nuestra comunidad (quema de chacos, basura). Se mantienen los objetivos esenciales. Contenidos: ${contTexto}.`,
                        `Reducción de la cantidad de órganos o etapas a memorizar; se priorizan las funciones principales con apoyo visual. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Láminas ampliadas del cuerpo humano y del ciclo del agua. Tiempo adicional para experimentos y recorridos. Apoyo visual y auditivo. Contenidos: ${contTexto}.`
                    ]
                },
                "Matemática": {
                    significativa: [
                        `Uso de material concreto (fichas, frutas, cartones) para representar fracciones y figuras. Se priorizan fracciones con denominadores comunes y cálculo de perímetro por suma de lados en objetos reales. Evaluación con material manipulativo. Contenidos prioritarios: ${contTexto}.`,
                        `Plano cartesiano reducido (3x3 o 5x5). Problemas de un solo paso. Apoyo con dibujos y regletas. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo y cantidad de ejercicios de fracciones y geometría. Trabajo en pareja. Uso de material concreto y ejemplos del aula (puertas, ventanas, canchas). Se mantienen los objetivos esenciales. Contenidos: ${contTexto}.`,
                        `Reducción del número de problemas; se prioriza la comprensión del procedimiento con apoyo de esquemas. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Material concreto y hojas con cuadrículas amplias. Tiempo adicional para cálculos y construcciones. Ubicación preferente. Contenidos: ${contTexto}.`
                    ]
                },
                "Técnica Tecnológica": {
                    significativa: [
                        `Se simplifica el circuito a una conexión directa (pila-motor) sin componentes intermedios. Armado por pasos muy cortos con modelos físicos. Evaluación centrada en la participación y el logro del movimiento básico. Contenidos prioritarios: ${contTexto}.`,
                        `Uso de piezas de encaje o conexiones prearmadas. Apoyo directo del docente en el ensamblaje. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo para el ensamblaje del robot o mecanismo. Trabajo en pareja. Guías visuales paso a paso. Se mantienen los objetivos de construcción y comprensión de energía. Contenidos: ${contTexto}.`,
                        `Reducción de la complejidad del mecanismo; se prioriza un circuito funcional simple. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Herramientas de mango grueso si se requiere. Espacio de trabajo amplio y tiempo adicional. Apoyo visual de diagramas ampliados. Contenidos: ${contTexto}.`
                    ]
                },
                "Educación Física y Deportes": {
                    significativa: [
                        `Se adaptan las distancias, el tamaño del implemento y las reglas del mini deporte. Se priorizan desplazamientos básicos y juegos cooperativos. Evaluación centrada en la participación y el respeto a las reglas simples. Contenidos prioritarios: ${contTexto}.`,
                        `Secuencias de movimiento más cortas y con demostración constante. Apoyo de un compañero guía. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo en las estaciones de práctica. Trabajo en parejas o tríos. Demostraciones previas y correcciones individuales. Se mantienen los objetivos de habilidad y cooperación. Contenidos: ${contTexto}.`,
                        `Reducción del número de gestos técnicos a ejecutar; se prioriza la calidad sobre la cantidad. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Espacio despejado y señalizado. Implementos adaptados si se requiere. Tiempo adicional para el calentamiento y la ejecución. Contenidos: ${contTexto}.`
                    ]
                },
                "Educación Musical": {
                    significativa: [
                        `Se prioriza la imitación auditiva y el movimiento corporal sobre la lectura de partituras. Fragmentos cortos de himnos o ritmos. Evaluación centrada en la participación y el seguimiento del pulso. Contenidos prioritarios: ${contTexto}.`,
                        `Uso de gestos y colores para representar figuras rítmicas. Canto en grupo con apoyo del docente. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo para la práctica coral e instrumental. Trabajo en pequeños grupos. Apoyo con audios de referencia. Se mantienen los objetivos de entonación y ritmo. Contenidos: ${contTexto}.`,
                        `Reducción de la extensión de las piezas; se priorizan frases musicales cortas. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Ubicación cerca de la fuente de sonido. Partituras o letras ampliadas. Tiempo adicional para ensayos. Contenidos: ${contTexto}.`
                    ]
                },
                "Valores, Espiritualidades y Religiones": {
                    significativa: [
                        `Se trabajan los valores a través de situaciones concretas de la escuela y la familia (imágenes, cuentos cortos, dramatizaciones). Respuestas orales o mediante dibujos. Evaluación centrada en actitudes observables. Contenidos prioritarios: ${contTexto}.`,
                        `Uso de ejemplos cotidianos de justicia, respeto y resolución de conflictos. Apoyo visual permanente. Contenidos: ${contCorto}.`
                    ],
                    no_significativa: [
                        `Ajuste de tiempo en las reflexiones y diálogos. Trabajo en círculo con apoyo de un compañero. Ejemplos del contexto comunitario. Se mantienen los objetivos de valoración y convivencia. Contenidos: ${contTexto}.`,
                        `Reducción de la complejidad de los conceptos; se priorizan acciones concretas de bienestar común. Contenidos: ${contCorto}.`
                    ],
                    acceso: [
                        `Material visual ampliado sobre ceremonias, dualidad y resolución de conflictos. Tiempo adicional para la expresión de ideas. Contenidos: ${contTexto}.`
                    ]
                }
            };

            const tipoKey = tipo === "significativa" ? "significativa" : (tipo === "no_significativa" ? "no_significativa" : "acceso");
            const opcionesAdapt = (adaptacionesPorArea[area] && adaptacionesPorArea[area][tipoKey])
                ? adaptacionesPorArea[area][tipoKey]
                : [`Adaptación según el tipo seleccionado para el contenido: ${contTexto}.`];
            let adaptacion = pick(opcionesAdapt);

            // Criterios base + específicos por área
            let criterios = {
                ser: [
                    "Participa con entusiasmo en actividades grupales y prácticas",
                    "Respeta el turno de palabra y los materiales de trabajo de sus compañeros"
                ],
                saber: [
                    `Identifica oralmente o visualmente los elementos básicos de ${contTexto}`,
                    "Reconoce mediante imágenes o ejemplos concretos los conceptos prioritarios",
                    "Nombra partes o características principales del contenido con apoyo visual",
                    "Relaciona el contenido con situaciones de la vida diaria mediante ejemplos",
                    "Diferencia elementos clave del tema usando apoyos visuales o concretos",
                    "Identifica al menos dos ideas centrales del contenido trabajado"
                ],
                hacer: [
                    "Expresa sus ideas de forma clara de manera oral o con apoyos",
                    "Realiza una producción sencilla (dibujo, esquema o texto corto) del tema",
                    "Participa en la actividad práctica con apoyo del maestro o compañero monitor"
                ]
            };

            if (area === "Matemática") {
                criterios.saber = [
                    "Reconoce gráficamente las partes de una fracción simple utilizando dibujos o material concreto",
                    "Identifica objetos del entorno que tienen forma de cuadrado o rectángulo",
                    "Nombra los elementos básicos de una figura geométrica (lados y vértices)",
                    "Diferencia entre una línea recta paralela y una secante mediante ejemplos físicos",
                    "Ubica coordenadas simples en un plano cartesiano reducido con apoyo del maestro",
                    "Resuelve problemas fraccionarios sencillos con material concreto"
                ];
                criterios.hacer = [
                    "Representa fracciones sencillas utilizando material concreto y didáctico",
                    "Construye cuadriláteros básicos empleando reglas o material del entorno",
                    "Mide longitudes de objetos pequeños del aula de forma aproximada"
                ];
            } else if (area === "Ciencias Naturales") {
                criterios.saber = [
                    "Identifica visualmente y nombra los órganos principales del sistema respiratorio o elementos del saneamiento",
                    "Explica el proceso de respiración (entrar y salir aire) de forma oral o mediante señas",
                    "Reconoce la relación entre basura/contaminación y enfermedad mediante la selección de imágenes",
                    "Señala al menos una consecuencia de la contaminación del aire o de la falta de saneamiento",
                    "Identifica acciones de cuidado del cuerpo y del medio ambiente",
                    "Relaciona el contenido con hábitos de vida saludable del contexto local"
                ];
            } else if (area === "Comunicación y Lenguajes") {
                criterios.saber = [
                    "Identifica oralmente qué es un debate o una entrevista",
                    "Reconoce visualmente los signos de interrogación y exclamación",
                    "Nombra partes básicas de una entrevista mediante imágenes",
                    "Relaciona acciones (verbos) con imágenes de la vida diaria",
                    "Diferencia entre preguntar y responder",
                    "Identifica al entrevistador o debatiente en un video o dramatización"
                ];
                criterios.hacer = [
                    "Expresa sus ideas de forma clara en el debate o entrevista oral",
                    "Realiza una entrevista corta de tres preguntas usando apoyo visual",
                    "Escribe palabras clave del tema con ayuda de plantillas"
                ];
            } else if (area === "Artes Plásticas y Visuales") {
                criterios.saber = [
                    "Identifica la escuadra y el cartabón y su uso básico",
                    "Reconoce formas simples de pictogramas o petroglifos",
                    "Nombra los instrumentos de trazo utilizados en clase",
                    "Diferencia una línea paralela de una perpendicular con apoyo visual",
                    "Señala márgenes y cajetines en una hoja modelo",
                    "Relaciona el diseño decorativo con elementos de su contexto"
                ];
                criterios.hacer = [
                    "Realiza trazos guiados con escuadra o plantilla",
                    "Completa un diseño sencillo de pictograma con apoyo",
                    "Colorea o entinta respetando los límites del dibujo"
                ];
            }

            criterios = variarIndicadores(criterios);
            return { dificultad, adaptacion, criterios };
        }


export function validarSintaxisPDC(html: string): string[] {
            const problemas = [];
            if (!html || !html.trim()) {
                problemas.push('El PDC generado está vacío.');
                return problemas;
            }
            if (/\{contenido\}/.test(html)) {
                problemas.push('Quedan marcadores {contenido} sin reemplazar en el texto.');
            }
            if (/\[object Object\]/.test(html)) {
                problemas.push('Se detectó un objeto sin convertir a texto ([object Object]).');
            }
            if (/\bundefined\b/.test(html)) {
                problemas.push('Se detectó el valor "undefined" en el contenido generado.');
            }
            if (/\$\{/.test(html)) {
                problemas.push('Quedan expresiones ${...} sin interpolar en el HTML.');
            }
            const tablasAbiertas = (html.match(/<table\b/gi) || []).length;
            const tablasCerradas = (html.match(/<\/table\s*>/gi) || []).length;
            if (tablasAbiertas !== tablasCerradas) {
                problemas.push(`Estructura de tablas inconsistente (${tablasAbiertas} abiertas vs ${tablasCerradas} cerradas).`);
            }
            return problemas;
        }

        /**
         * Equilibra las etiquetas <table> del HTML generado por la IA.
         *
         * Gemini suele omitir el cierre de la última tabla (o escribirlo con
         * espacios, p. ej. `</table >`). El navegador corrige eso al renderizar,
         * pero la validación lo rechazaba y bloqueaba la generación. Aquí se
         * añaden los cierres que faltan o se quitan los sobrantes antes de
         * validar/guardar el documento.
         */
        export function repararTablasPDC(html: string): string {
            if (!html) return html;

            const abiertas = (html.match(/<table\b/gi) || []).length;
            const cerradas = (html.match(/<\/table\s*>/gi) || []).length;
            if (abiertas === cerradas) return html;

            if (abiertas > cerradas) {
                // Faltan cierres: se añaden al final (la tabla sin cerrar es la última).
                return html + '\n' + '</table>\n'.repeat(abiertas - cerradas);
            }

            // Sobran cierres: se eliminan los excedentes contando desde el final.
            const quitar = cerradas - abiertas;
            const partes = html.split(/(<\/table\s*>)/gi);
            let quitados = 0;
            for (let i = partes.length - 1; i >= 0 && quitados < quitar; i--) {
                if (/^<\/table\s*>$/i.test(partes[i])) {
                    partes[i] = '';
                    quitados++;
                }
            }
            return partes.join('');
        }

        
function construirPDC(
    trim: string,
    adapt: string,
    mes: string,
    fechaIni: string,
    fechaFin: string,
    numeroPDC: string,
    seleccionados: Record<string, string[]>,
    datosDoc: DatosDocumento,
    manual: Record<string, TemaManual[]>
): PdcResultado {
            const dataTrim = patData[trim];
            const datos = datosDoc;
            const areasSeleccionadas = Object.keys(seleccionados);
            const tipoAdaptTxt = {
                'acceso': 'Adaptación de Acceso',
                'no_significativa': 'Adaptación No Significativa',
                'significativa': 'Adaptación Significativa'
            }[adapt] || 'Sin adaptaciones';

            let html = '';

            // PORTADA / DATOS REFERENCIALES (formato igual al ejemplo)
            html += `
            <h2 style="text-align:center;color:#000;margin-bottom:1rem;">PLAN DE DESARROLLO CURRICULAR Nº ${escaparHTML(numeroPDC)}</h2>
            
            <h3 style="color:#000;margin:1rem 0 0.5rem;">1. DATOS REFERENCIALES</h3>
            <table class="datos-table">
                <tr>
                    <td>Distrito educativo</td>
                    <td>${escaparHTML(datos.distrito)}</td>
                    <td style="font-weight:600;">Unidad educativa</td>
                    <td>${escaparHTML(datos.unidad)}</td>
                </tr>
                <tr>
                    <td>Nivel</td>
                    <td>Primaria Comunitaria Vocacional</td>
                    <td style="font-weight:600;">Año de escolaridad</td>
                    <td>${escaparHTML(datos.curso)}</td>
                </tr>
                <tr>
                    <td>Maestro</td>
                    <td colspan="3">${escaparHTML(datos.docente)}</td>
                </tr>
                <tr>
                    <td>Áreas</td>
                    <td colspan="3">${areasSeleccionadas.map(escaparHTML).join(' / ')}</td>
                </tr>
                <tr>
                    <td>Trimestre</td>
                    <td>${trim === '1' ? 'Primero' : trim === '2' ? 'Segundo' : 'Tercero'}</td>
                    <td style="font-weight:600;">Tipo de adaptación</td>
                    <td>${escaparHTML(tipoAdaptTxt)}</td>
                </tr>
                <tr>
                    <td>Tiempo</td>
                    <td colspan="3"><strong>Del:</strong> ${escaparHTML(fechaIni)} &nbsp;&nbsp;&nbsp; <strong>Al:</strong> ${escaparHTML(fechaFin)}</td>
                </tr>
            </table>

            <h3 style="color:#000;margin:1.5rem 0 0.5rem;">2. DESARROLLO</h3>
            <p style="font-weight:600;margin-bottom:0.4rem;color:#000;">Objetivo holístico de nivel</p>
            <div class="obj-box">
                Fortalecemos la práctica de valores sociocomunitarios y principios ético-morales, en el desarrollo del pensamiento crítico; lectura comprensiva, escritura creativa; el pensamiento lógico matemático, resolución de problemas; a través de la convivencia comunitaria biocéntrica; la sensibilidad en las manifestaciones culturales de arte, música, danza, deporte; el uso adecuado de las Tecnologías de Información y Comunicación, la exploración, experimentación e investigación para contribuir a la educación intracultural, intercultural y plurilingüe del Estado Plurinacional, en complementariedad, diálogo de saberes, conocimientos propios y universales.
            </div>
            `;

            // POR CADA ÁREA
            for (const area of areasSeleccionadas) {
                const contenidos = seleccionados[area];
                const objetivoArea = generarObjetivoArea(area, contenidos);
                const indBase = bancosIndicadores[area] || bancosIndicadores["Comunicación y Lenguajes"];
                const ind = variarIndicadores(indBase); // Cada generación usa verbos e indicadores distintos
                
                // Distribuir contenidos en 4 semanas respetando la semana elegida
                // en los temas personalizados.
                const semanasCont: string[][] = [[], [], [], []];
                const semanaManual: Record<string, number> = {};
                for (const [areaManual, lista] of Object.entries(manual || {})) {
                    if (areaManual !== area || !Array.isArray(lista)) continue;
                    for (const t of lista) {
                        if (t && t.texto && t.semana >= 1 && t.semana <= 4) {
                            semanaManual[normalizarTexto(t.texto)] = t.semana;
                        }
                    }
                }
                let auto = 0;
                contenidos.forEach((c) => {
                    const semana = semanaManual[normalizarTexto(c)];
                    if (semana) semanasCont[semana - 1].push(c);
                    else { semanasCont[auto % 4].push(c); auto++; }
                });
                // Asegurar que no queden semanas vacías. Si el docente asignó
                // un tema a una semana concreta, las demás se completan con
                // actividades de refuerzo (sin duplicar el tema).
                for (let s = 0; s < 4; s++) {
                    if (semanasCont[s].length === 0) {
                        semanasCont[s].push('Actividades de refuerzo y consolidación');
                    }
                }

                // Periodos por defecto según la metadata única de áreas
                const periodos = (AREAS_META[area] && AREAS_META[area].periodos) || 2;

                html += `<div class="area-title">Área de saberes y conocimiento: ${escaparHTML(area)}</div>`;
                
                html += `
                <table>
                    <thead>
                        <tr>
                            <th style="width:18%">Objetivo de aprendizaje</th>
                            <th style="width:18%">Contenidos</th>
                            <th style="width:32%">Momentos del proceso de aprendizaje</th>
                            <th style="width:14%">Recursos</th>
                            <th style="width:6%">Periodos</th>
                            <th style="width:12%">Criterios de evaluación</th>
                        </tr>
                    </thead>
                    <tbody>
                `;

                // Primera fila con objetivo y criterios (rowspan)
                const momentos1 = generarMomentosEspecificos(area, semanasCont[0].join('; '), 1);
                html += `
                    <tr>
                        <td rowspan="4" style="vertical-align:top; color:#000;">
                            ${escaparHTML(objetivoArea)}
                        </td>
                        <td><strong>SEMANA 1:</strong><br>${semanasCont[0].map(escaparHTML).join('. ')}</td>
                        <td>
                            <div class="momento"><strong>Práctica</strong><br>${escaparHTML(momentos1.practica)}</div>
                            <div class="momento"><strong>Teoría</strong><br>${escaparHTML(momentos1.teoria)}</div>
                            <div class="momento"><strong>Producción</strong><br>${escaparHTML(momentos1.produccion)}</div>
                            <div class="momento"><strong>Valoración</strong><br>${escaparHTML(momentos1.valoracion)}</div>
                        </td>
                        <td>Textos de apoyo, papelógrafos, marcadores, material del contexto, recursos TIC según disponibilidad.</td>
                        <td style="text-align:center;">${periodos}</td>
                        <td rowspan="4" style="vertical-align:top; font-size:11pt; color:#000;">
                            <strong>SER:</strong><br>
                            ${ind.ser.map(i => '- ' + escaparHTML(i)).join('<br>')}<br><br>
                            <strong>SABER:</strong><br>
                            ${ind.saber.map(i => '- ' + escaparHTML(i)).join('<br>')}<br><br>
                            <strong>HACER:</strong><br>
                            ${ind.hacer.map(i => '- ' + escaparHTML(i)).join('<br>')}
                        </td>
                    </tr>
                `;

                for (let s = 1; s < 4; s++) {
                    const momentos = generarMomentosEspecificos(area, semanasCont[s].join('; '), s + 1);
                    html += `
                    <tr>
                        <td><strong>SEMANA ${s + 1}:</strong><br>${semanasCont[s].map(escaparHTML).join('. ')}</td>
                        <td>
                            <div class="momento"><strong>Práctica</strong><br>${escaparHTML(momentos.practica)}</div>
                            <div class="momento"><strong>Teoría</strong><br>${escaparHTML(momentos.teoria)}</div>
                            <div class="momento"><strong>Producción</strong><br>${escaparHTML(momentos.produccion)}</div>
                            <div class="momento"><strong>Valoración</strong><br>${escaparHTML(momentos.valoracion)}</div>
                        </td>
                        <td>Material concreto, textos, recursos visuales, cuadernos, material del entorno.</td>
                        <td style="text-align:center;">${periodos}</td>
                    </tr>
                    `;
                }

                html += `</tbody></table>`;

                // ADAPTACIONES (solo si no es "Sin adaptaciones")
                if (adapt !== 'sin_adaptaciones') {
                    const adaptData = generarAdaptacionArea(area, contenidos, adapt);
                    html += `
                <div class="adapt-title">ADAPTACIONES CURRICULARES ${tipoAdaptTxt.toUpperCase()}</div>
                <table>
                    <thead>
                        <tr>
                            <th style="width:20%">Contenidos</th>
                            <th style="width:18%">Dificultad de aprendizaje</th>
                            <th style="width:32%">Adaptación</th>
                            <th style="width:30%">Criterio de evaluación</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>${contenidos.slice(0, 3).map(escaparHTML).join('. ')}</td>
                            <td>${escaparHTML(adaptData.dificultad)}</td>
                            <td>${escaparHTML(adaptData.adaptacion)}</td>
                            <td style="font-size:11pt;">
                                <strong>SER:</strong><br>
                                ${adaptData.criterios.ser.map(i => '- ' + escaparHTML(i)).join('<br>')}<br><br>
                                <strong>SABER:</strong><br>
                                ${adaptData.criterios.saber.map(i => '- ' + escaparHTML(i)).join('<br>')}<br><br>
                                <strong>HACER:</strong><br>
                                ${adaptData.criterios.hacer.map(i => '- ' + escaparHTML(i)).join('<br>')}
                            </td>
                        </tr>
                    </tbody>
                </table>
                `;
                }
            }

            html += `
            <div style="margin-top:2rem; text-align:center; font-size:11pt; color:#000; border-top:1px solid #ccc; padding-top:1rem;">
                <p><strong>Proyecto Socio-Productivo:</strong> “${escaparHTML(datos.proyecto)}”</p>
                <p style="margin-top:0.4rem;">Documento generado a partir del Plan Anual Trimestralizado · ${escaparHTML(nombreUnidadCorto(datos.unidad))} · ${escaparHTML(datos.distrito)} · ${escaparHTML(nombreGestion(datos.gestion))}</p>
            </div>
            `;

const problemas = validarSintaxisPDC(html);
            if (problemas.length > 0) {
                console.warn('PDC con problemas de sintaxis:', problemas);
            }
            return { html, problemas };
        }


/**
 * Genera el HTML completo del PDC a partir de la entrada de la página.
 * Devuelve el documento y los problemas de sintaxis detectados.
 */
export function generarPdc(entrada: PdcEntrada): PdcResultado {
  const manual = entrada.manual[entrada.trimestre] ?? {};
  return construirPDC(
    entrada.trimestre,
    entrada.adaptacion,
    entrada.mes,
    entrada.fechaIni,
    entrada.fechaFin,
    entrada.numeroPDC,
    entrada.seleccionados,
    entrada.datos,
    manual
  );
}

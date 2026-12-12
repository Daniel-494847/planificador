// ===================== GENERADOR Y UI =====================
        function escaparHTML(texto) {
            return String(texto == null ? '' : texto).replace(/[&<>"']/g, (c) => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[c]));
        }

        function obtenerDatosDocumento() {
            const valor = (id, defecto) => {
                const el = document.getElementById(id);
                const v = el ? String(el.value).trim() : '';
                return v || defecto;
            };
            return {
                distrito: valor('distrito', 'Bermejo'),
                unidad: valor('unidadEducativa', 'Oscar Alfaro'),
                curso: valor('curso', 'Quinto B'),
                docente: valor('docente', 'Lic. Daniel Llanos Pallares'),
                gestion: valor('gestion', '2026'),
                proyecto: valor('proyectoSP', 'Prevención de la violencia física, psicológica y emocional de los estudiantes para garantizar una vida saludable al interior de la comunidad educativa')
            };
        }

        function nombreUnidadLargo(unidad) {
            const texto = String(unidad || '').trim();
            return /^(unidad educativa|u\.?e\.?)(\s|$)/i.test(texto) ? texto : 'Unidad Educativa ' + texto;
        }

        function nombreUnidadCorto(unidad) {
            const texto = String(unidad || '').trim();
            if (/^unidad educativa\s+/i.test(texto)) return 'UE ' + texto.replace(/^unidad educativa\s+/i, '');
            if (/^u\.?e\.?\s+/i.test(texto)) return 'UE ' + texto.replace(/^u\.?e\.?\s+/i, '');
            return 'UE ' + texto;
        }

        function nombreGestion(gestion) {
            const texto = String(gestion || '').trim();
            return /^gesti[oó]n\b/i.test(texto) ? texto : 'Gestión ' + texto;
        }

        function actualizarEncabezado() {
            const datos = obtenerDatosDocumento();
            const partes = [
                ['header-unidad', nombreUnidadLargo(datos.unidad)],
                ['header-nivel', 'Primaria Comunitaria Vocacional'],
                ['header-curso', datos.curso],
                ['header-gestion', nombreGestion(datos.gestion)],
                ['header-distrito', datos.distrito]
            ];
            for (const [id, texto] of partes) {
                const el = document.getElementById(id);
                if (el) el.textContent = texto;
            }
        }

        function generarMomentosEspecificos(area, contenido, semana) {
            const plantillas = {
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
            const reemplazar = (txt) => String(txt || '').replace(/\{contenido\}/g, contenidoTxt);
            return {
                practica: reemplazar(p.practica[idx] || p.practica[0]),
                teoria: reemplazar(p.teoria[idx] || p.teoria[0]),
                produccion: reemplazar(p.produccion[idx] || p.produccion[0]),
                valoracion: reemplazar(p.valoracion[idx] || p.valoracion[0])
            };
        }

        // ========== HELPERS DE VARIEDAD (cada generación es distinta) ==========
        function shuffle(arr) {
            const a = [...arr];
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }
        function pick(arr) {
            return arr[Math.floor(Math.random() * arr.length)];
        }
        const verbosObjetivo = {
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

        function variarIndicadores(indBase) {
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

        function generarObjetivoArea(area, contenidos) {
            const v = pick(verbosObjetivo[area] || ["Desarrolla"]);
            const temas = contenidos.slice(0, 3).join(', ');
            const temas2 = contenidos.slice(0, 2).join(' y ');
            
            const plantillas = {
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

        function generarAdaptacionArea(area, contenidos, tipo) {
            const contTexto = contenidos.slice(0, 2).join(' y ');
            const contCorto = contenidos[0] || "el contenido del mes";

            // Dificultades específicas por área
            const dificultades = {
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
            const adaptacionesPorArea = {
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

// ===================== VALIDACIÓN DE SINTAXIS DEL PDC =====================
        function validarSintaxisPDC(html) {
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
            const tablasAbiertas = (html.match(/<table/g) || []).length;
            const tablasCerradas = (html.match(/<\/table>/g) || []).length;
            if (tablasAbiertas !== tablasCerradas) {
                problemas.push(`Estructura de tablas inconsistente (${tablasAbiertas} abiertas vs ${tablasCerradas} cerradas).`);
            }
            return problemas;
        }

        // ===================== DESCARGAR EN WORD =====================
        function descargarWord() {
            const contenido = document.getElementById('contenido-pdc');
            if (!contenido || !contenido.innerHTML.trim()) {
                alert("Primero genere el PDC.");
                return;
            }
            const problemasSintaxis = validarSintaxisPDC(contenido.innerHTML);
            if (problemasSintaxis.length > 0) {
                alert("No se puede generar el documento final. Corrija la sintaxis del PDC:\n- " + problemasSintaxis.join("\n- "));
                return;
            }
            const datos = obtenerDatosDocumento();
            descargarDocx(contenido.innerHTML, {
                numero: document.getElementById('numeroPDC').value || '4',
                mes: document.getElementById('mes').value || 'Mayo',
                gestion: datos.gestion,
                curso: datos.curso,
                unidad: datos.unidad
            });
        }

        // ===================== FUNCIONES DE UI =====================
        function slugArea(area) {
            return String(area).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '');
        }

        function cargarContenidos() {
            const trim = document.getElementById('trimestre').value;
            const container = document.getElementById('contenidos-container');
            const areasDiv = document.getElementById('areas-checkboxes');
            if (!trim) {
                container.style.display = 'none';
                areasDiv.innerHTML = '';
                return;
            }
            container.style.display = 'block';
            areasDiv.innerHTML = '';
            const areas = patData[trim].areas;
            const guardados = obtenerSeleccionGuardada(trim);

            for (const [area, contenidos] of Object.entries(areas)) {
                const areaId = slugArea(area);
                const box = document.createElement('div');
                box.className = 'area-box';

                const titulo = document.createElement('h3');
                titulo.textContent = area;
                box.appendChild(titulo);

                const selectAll = document.createElement('div');
                selectAll.className = 'checkbox-item';
                const cbTodos = document.createElement('input');
                cbTodos.type = 'checkbox';
                cbTodos.id = 'all-' + areaId;
                cbTodos.addEventListener('change', () => toggleAll(areaId, cbTodos.checked));
                const lblTodos = document.createElement('label');
                lblTodos.htmlFor = cbTodos.id;
                lblTodos.innerHTML = '<strong>Seleccionar todos</strong>';
                selectAll.appendChild(cbTodos);
                selectAll.appendChild(lblTodos);
                box.appendChild(selectAll);

                const seleccionArea = guardados[area] || [];
                contenidos.forEach((cont, idx) => {
                    const id = 'cont-' + trim + '-' + areaId + '-' + idx;
                    const item = document.createElement('div');
                    item.className = 'checkbox-item';
                    const cb = document.createElement('input');
                    cb.type = 'checkbox';
                    cb.className = 'cont-' + areaId;
                    cb.id = id;
                    cb.value = cont;
                    cb.dataset.area = area;
                    cb.checked = seleccionArea.includes(cont);
                    cb.addEventListener('change', () => sincronizarSeleccionGuardada(trim));
                    const label = document.createElement('label');
                    label.htmlFor = id;
                    label.textContent = cont;
                    item.appendChild(cb);
                    item.appendChild(label);
                    box.appendChild(item);
                });

                box.appendChild(crearSeccionTemasManuales(trim, area, areaId));
                areasDiv.appendChild(box);
            }

            actualizarEstadoAreas();
            sincronizarTodos();
        }

        function sincronizarTodos() {
            document.querySelectorAll('#areas-checkboxes .area-box').forEach(box => {
                const todos = box.querySelector('input[id^="all-"]');
                if (!todos) return;
                const areaId = todos.id.slice(4);
                const cbs = Array.from(box.querySelectorAll('input.cont-' + areaId));
                const marcados = cbs.filter(cb => cb.checked).length;
                todos.checked = cbs.length > 0 && marcados === cbs.length;
                todos.indeterminate = marcados > 0 && marcados < cbs.length;
            });
        }

        function crearSeccionTemasManuales(trim, area, areaId) {
            const wrap = document.createElement('div');
            wrap.className = 'manual-topics';

            const titulo = document.createElement('h4');
            titulo.textContent = 'Temas personalizados';
            wrap.appendChild(titulo);

            const ayuda = document.createElement('p');
            ayuda.className = 'manual-hint';
            ayuda.textContent = 'Agrega temas propios de tu planificación. Se incluirán junto a los del PAT.';
            wrap.appendChild(ayuda);

            const lista = document.createElement('div');
            lista.className = 'manual-list';
            lista.id = 'manual-list-' + areaId;
            wrap.appendChild(lista);

            const fila = document.createElement('div');
            fila.className = 'manual-input-row';
            const input = document.createElement('input');
            input.type = 'text';
            input.id = 'manual-input-' + areaId;
            input.maxLength = 260;
            input.placeholder = 'Ej: Fracciones en situaciones cotidianas';
            input.setAttribute('aria-label', 'Nuevo tema para ' + area);
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = 'btn btn-small';
            boton.textContent = '+ Agregar';
            const agregar = () => {
                const texto = input.value.trim();
                if (!texto) return;
                if (registrarTemaManual(trim, area, texto, 0)) {
                    input.value = '';
                    input.focus();
                } else {
                    mostrarAviso('Ese tema ya existe en ' + area + '.', 'info');
                }
            };
            boton.addEventListener('click', agregar);
            input.addEventListener('keydown', (evento) => {
                if (evento.key === 'Enter') { evento.preventDefault(); agregar(); }
            });
            fila.appendChild(input);
            fila.appendChild(boton);
            wrap.appendChild(fila);

            renderizarTemasManuales(trim, area, areaId, lista);
            return wrap;
        }

        function renderizarTemasManuales(trim, area, areaId, listaEl) {
            const lista = listaEl || document.getElementById('manual-list-' + (areaId || slugArea(area)));
            if (!lista) return;
            lista.innerHTML = '';
            const temas = manualDe(trim, area);

            if (!temas.length) {
                const vacio = document.createElement('span');
                vacio.className = 'manual-empty';
                vacio.textContent = 'Sin temas personalizados.';
                lista.appendChild(vacio);
                return;
            }

            for (const tema of temas) {
                const chip = document.createElement('span');
                chip.className = 'manual-chip';

                const texto = document.createElement('span');
                texto.className = 'manual-chip-texto';
                texto.textContent = tema.texto;
                chip.appendChild(texto);

                const select = document.createElement('select');
                select.className = 'manual-semana';
                select.setAttribute('aria-label', 'Semana del tema ' + tema.texto);
                select.innerHTML = '<option value="0">Auto</option>' +
                    [1, 2, 3, 4].map(n => '<option value="' + n + '">S' + n + '</option>').join('');
                select.value = String(tema.semana || 0);
                select.addEventListener('change', () => {
                    tema.semana = Number(select.value) || 0;
                    guardarTemasManuales(trim, area, temas);
                });
                chip.appendChild(select);

                const quitar = document.createElement('button');
                quitar.type = 'button';
                quitar.className = 'manual-chip-quitar';
                quitar.title = 'Eliminar tema';
                quitar.setAttribute('aria-label', 'Eliminar tema ' + tema.texto);
                quitar.textContent = '×';
                quitar.addEventListener('click', () => eliminarTemaManual(trim, area, tema.id));
                chip.appendChild(quitar);

                lista.appendChild(chip);
            }
        }

        function nuevoIdTema() {
            if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
            return 'tema-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
        }

        function registrarTemaManual(trim, area, texto, semana, silencioso) {
            const limpio = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, 260);
            if (!limpio) return false;
            const temas = manualDe(trim, area);
            const clave = normalizarTexto(limpio);
            if (temas.some(t => normalizarTexto(t.texto) === clave)) return false;

            temas.push({ id: nuevoIdTema(), texto: limpio, semana: Number(semana) || 0 });
            guardarTemasManuales(trim, area, temas);
            const areaId = slugArea(area);
            renderizarTemasManuales(trim, area, areaId);
            actualizarEstadoAreas();
            if (!silencioso) mostrarAviso('Tema agregado a ' + area + '.', 'ok', 2200);
            return true;
        }

        function eliminarTemaManual(trim, area, id) {
            const temas = manualDe(trim, area);
            const restantes = temas.filter(t => t.id !== id);
            guardarTemasManuales(trim, area, restantes);
            renderizarTemasManuales(trim, area, slugArea(area));
            actualizarEstadoAreas();
        }

        function sincronizarSeleccionGuardada(trim) {
            const seleccionados = {};
            document.querySelectorAll('#areas-checkboxes input[type="checkbox"]:checked').forEach(cb => {
                if (cb.id.startsWith('all-')) return;
                const area = cb.dataset.area;
                if (!area) return;
                if (!seleccionados[area]) seleccionados[area] = [];
                seleccionados[area].push(cb.value);
            });
            guardarSeleccionActual(trim, seleccionados);
            actualizarEstadoAreas();
            sincronizarTodos();
        }

        function actualizarEstadoAreas() {
            const trim = document.getElementById('trimestre') ? document.getElementById('trimestre').value : '';
            const total = document.querySelectorAll('#areas-checkboxes input[type="checkbox"]:checked:not([id^="all-"])').length;
            const manuales = Object.values((estado.manual && estado.manual[trim]) || {})
                .reduce((suma, lista) => suma + (Array.isArray(lista) ? lista.length : 0), 0);
            const el = document.getElementById('resumen-contenidos');
            if (el) {
                el.textContent = total + ' contenido(s) del PAT y ' + manuales + ' tema(s) personalizado(s).';
            }
        }

        function toggleAll(areaId, checked) {
            document.querySelectorAll('.cont-' + areaId).forEach(cb => cb.checked = checked);
            const trim = document.getElementById('trimestre').value;
            if (trim) sincronizarSeleccionGuardada(trim);
        }

        function limpiarFormulario() {
            document.getElementById('trimestre').value = '';
            document.getElementById('contenidos-container').style.display = 'none';
            document.getElementById('resultado').style.display = 'none';
            const areasDiv = document.getElementById('areas-checkboxes');
            if (areasDiv) areasDiv.innerHTML = '';
            capturarDatosFormulario();
            guardarEstado();
        }

        function obtenerSeleccionados() {
            const trim = document.getElementById('trimestre').value;
            const seleccionados = {};
            document.querySelectorAll('#areas-checkboxes input[type="checkbox"]:checked').forEach(cb => {
                if (cb.id.startsWith('all-')) return;
                const area = cb.dataset.area;
                if (!area) return;
                if (!seleccionados[area]) seleccionados[area] = [];
                seleccionados[area].push(cb.value);
            });

            // Incorporar temas personalizados (siempre se incluyen).
            if (trim) {
                for (const [area, lista] of Object.entries((estado.manual && estado.manual[trim]) || {})) {
                    if (!Array.isArray(lista) || !lista.length) continue;
                    if (!seleccionados[area]) seleccionados[area] = [];
                    for (const tema of lista) {
                        if (tema && tema.texto) seleccionados[area].push(tema.texto);
                    }
                }
            }

            // Evitar que un tema personalizado repetido con un contenido del PAT
            // aparezca dos veces en el documento.
            for (const area of Object.keys(seleccionados)) {
                const vistos = new Set();
                seleccionados[area] = seleccionados[area].filter((texto) => {
                    const clave = normalizarTexto(texto);
                    if (!clave || vistos.has(clave)) return false;
                    vistos.add(clave);
                    return true;
                });
            }
            return seleccionados;
        }

        function generarPDC(usarIA) {
            const trim = document.getElementById('trimestre').value;
            const adapt = document.getElementById('adaptacion').value;
            const mes = document.getElementById('mes').value;
            const fechaIni = document.getElementById('fechaIni').value;
            const fechaFin = document.getElementById('fechaFin').value;
            const numeroPDC = document.getElementById('numeroPDC').value || '4';
            const datosDoc = obtenerDatosDocumento();

            if (!trim) { mostrarAviso('Selecciona el trimestre.', 'error'); return; }

            const seleccionados = obtenerSeleccionados();
            if (Object.keys(seleccionados).length === 0) {
                mostrarAviso('Selecciona al menos un contenido o agrega un tema personalizado.', 'error');
                return;
            }

            sincronizarSeleccionGuardada(trim);
            capturarDatosFormulario();
            guardarEstado();

            const resultadoDiv = document.getElementById('resultado');
            const contenidoDiv = document.getElementById('contenido-pdc');
            resultadoDiv.style.display = 'block';

            if (usarIA) {
                contenidoDiv.innerHTML = '<div class="loading"><div class="spinner"></div>Generando una variante del PDC...<br><small>Construyendo tablas por área, momentos metodológicos e indicadores específicos...</small></div>';
                setTimeout(() => construirPDC(trim, adapt, mes, fechaIni, fechaFin, numeroPDC, seleccionados, true, datosDoc), 500);
            } else {
                construirPDC(trim, adapt, mes, fechaIni, fechaFin, numeroPDC, seleccionados, false, datosDoc);
            }
        }

        function construirPDC(trim, adapt, mes, fechaIni, fechaFin, numeroPDC, seleccionados, conIA, datosDoc) {
            const dataTrim = patData[trim];
            const datos = datosDoc || obtenerDatosDocumento();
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
                const semanasCont = [[], [], [], []];
                const semanaManual = {};
                for (const [areaManual, lista] of Object.entries((estado.manual && estado.manual[trim]) || {})) {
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

const problemasSintaxis = validarSintaxisPDC(html);
            window.__pdcProblemasSintaxis = problemasSintaxis;
            if (problemasSintaxis.length > 0) {
                console.warn('PDC con problemas de sintaxis:', problemasSintaxis);
            }

            document.getElementById('contenido-pdc').innerHTML = html;
            window.scrollTo({ top: document.getElementById('resultado').offsetTop - 20, behavior: 'smooth' });
        }

// ===================== REVISIÓN LOCAL E INICIALIZACIÓN =====================
    function revisarRedaccionPDC() {
        const textarea = document.getElementById('texto-revision-pdc');
        const div = document.getElementById('resultado-revision-pdc');
        if (!textarea || !div) return;
        const texto = textarea.value.trim();

        div.innerHTML = '';
        if (!texto) {
            div.textContent = 'Escribe o pega un texto para revisarlo.';
            return;
        }

        const problemas = revisarTextoLocal(texto);
        if (!problemas.length) {
            div.innerHTML = '<span class="revision-ok">No se encontraron observaciones básicas. Revisa igualmente la redacción final.</span>';
            return;
        }

        const titulo = document.createElement('strong');
        titulo.textContent = 'Se encontraron ' + problemas.length + ' posible(s) observación(es):';
        div.appendChild(titulo);

        const lista = document.createElement('ul');
        lista.className = 'revision-lista';
        for (const problema of problemas) {
            const item = document.createElement('li');
            item.textContent = problema.mensaje + (problema.sugerencia ? ' ' + problema.sugerencia : '') +
                (problema.contexto ? ' Contexto: “' + problema.contexto + '”' : '');
            lista.appendChild(item);
        }
        div.appendChild(lista);
        const nota = document.createElement('p');
        nota.className = 'revision-nota';
        nota.textContent = 'Revisión local y sin internet. No sustituye una corrección humana.';
        div.appendChild(nota);
    }

    function revisarRedaccion() {
        // Compatibilidad con versiones anteriores: usa la revisión local.
        const alterno = document.getElementById('texto-revision');
        if (alterno && document.getElementById('texto-revision-pdc')) {
            document.getElementById('texto-revision-pdc').value = alterno.value;
        }
        revisarRedaccionPDC();
    }

    function inicializarAplicacion() {
        inicializarPersistencia();
        actualizarEncabezado();

        for (const id of ['unidadEducativa', 'distrito', 'gestion', 'curso']) {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', actualizarEncabezado);
        }

        const trimestre = document.getElementById('trimestre');
        if (trimestre && trimestre.value) cargarContenidos();

        if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('sw.js').catch(error => {
                    console.warn('No se pudo activar el modo sin conexión:', error);
                });
            });
        }
    }

    inicializarAplicacion();

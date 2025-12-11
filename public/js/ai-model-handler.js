/**
 * ReadFocus - AI Model Handler
 * Maneja la carga y predicción con modelos de Teachable Machine
 */

const AIModelHandler = {
    // Estado
    model: null,
    modelLoaded: false,
    modelMetadata: null,

    // URLs del modelo (se actualizan después de entrenar)
    modelURL: 'https://teachablemachine.withgoogle.com/models/85Lcm4Ntr/model.json',
    metadataURL: 'https://teachablemachine.withgoogle.com/models/85Lcm4Ntr/metadata.json',

    /**
     * Carga el modelo de Teachable Machine
     */
    async loadModel() {
        console.log('🤖 Cargando modelo de IA...');

        try {
            // Cargar TensorFlow.js y tm-image si no están cargados
            if (typeof tmImage === 'undefined') {
                await this.loadTMLibrary();
            }

            // Cargar modelo
            this.model = await tmImage.load(this.modelURL, this.metadataURL);
            this.modelMetadata = await fetch(this.metadataURL).then(r => r.json());
            this.modelLoaded = true;

            console.log('✅ Modelo cargado correctamente');
            console.log('Clases:', this.modelMetadata.labels);

            return true;
        } catch (err) {
            console.error('❌ Error cargando modelo:', err);
            return false;
        }
    },

    /**
     * Carga la librería de Teachable Machine
     */
    async loadTMLibrary() {
        return new Promise((resolve, reject) => {
            const script = document. createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8/dist/tf. min.js';
            script. onload = () => {
                const script2 = document.createElement('script');
                script2.src = 'https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8/dist/teachablemachine-image.min.js';
                script2.onload = resolve;
                script2.onerror = reject;
                document. head.appendChild(script2);
            };
            script.onerror = reject;
            document.head.appendChild(script);
        });
    },

    /**
     * Convierte heatmap a imagen para el modelo
     * @param {Object} heatmapData - Datos del heatmap
     * @returns {HTMLCanvasElement}
     */
    heatmapToImage(heatmapData) {
        const canvas = document.createElement('canvas');
        canvas.width = 224;  // Teachable Machine usa 224x224
        canvas. height = 224;
        const ctx = canvas.getContext('2d');

        // Fondo blanco
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 224, 224);

        if (!heatmapData || ! heatmapData.points || heatmapData.points.length === 0) {
            console.warn('⚠️ No hay datos de heatmap');
            return canvas;
        }

        // Normalizar coordenadas al canvas
        const points = heatmapData.points.map(p => ({
            x: (p.x / heatmapData.width) * 224,
            y: (p.y / heatmapData.height) * 224,
            intensity: p.intensity || 1
        }));

        // Crear heatmap con gradiente
        points.forEach(point => {
            const gradient = ctx.createRadialGradient(
                point. x, point.y, 0,
                point.x, point.y, 20 * point.intensity
            );

            // Color basado en intensidad
            const hue = 240 - (point.intensity * 240); // Azul a Rojo
            gradient.addColorStop(0, `hsla(${hue}, 100%, 50%, ${point.intensity})`);
            gradient.addColorStop(1, `hsla(${hue}, 100%, 50%, 0)`);

            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 224, 224);
        });

        // Añadir puntos de fijación
        ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
        if (heatmapData.fixations) {
            heatmapData.fixations.forEach(fix => {
                const x = (fix.x / heatmapData.width) * 224;
                const y = (fix. y / heatmapData. height) * 224;
                const radius = Math.min(fix.duration_ms / 50, 15);

                ctx.beginPath();
                ctx.arc(x, y, radius, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        return canvas;
    },

    /**
     * Realiza predicción sobre heatmap
     * @param {Object} heatmapData
     * @returns {Array} Predicciones [{className, probability}]
     */
    async predict(heatmapData) {
        if (!this.modelLoaded) {
            console.warn('⚠️ Modelo no cargado, intentando cargar...');
            await this.loadModel();
        }

        if (!this.model) {
            throw new Error('No se pudo cargar el modelo de IA');
        }

        // Convertir heatmap a imagen
        const imageCanvas = this.heatmapToImage(heatmapData);

        // Realizar predicción
        console.log('🔮 Realizando predicción...');
        const predictions = await this.model.predict(imageCanvas);

        // Formatear resultados
        const results = predictions. map(pred => ({
            className: pred. className,
            probability: pred. probability,
            confidence: Math.round(pred.probability * 100) / 100
        })).sort((a, b) => b.probability - a.probability);

        console.log('✅ Predicciones:', results);

        return results;
    },

    /**
     * Interpreta predicciones y genera diagnóstico
     * @param {Array} predictions
     * @returns {Object}
     */
    interpretPredictions(predictions) {
        if (!predictions || predictions.length === 0) {
            return {
                primary_diagnosis: 'NORMAL',
                confidence: 0,
                secondary_conditions: [],
                interpretation: 'No se detectaron patrones atípicos.',
                recommendation: 'Los patrones observados están dentro de los parámetros normales.'
            };
        }

        const primary = predictions[0];
        const secondary = predictions.filter(p => p.probability > 0.2 && p !== primary);

        // Mapeo de clases a condiciones
        const conditionMap = {
            'Normal': {
                code: 'NORMAL',
                name: 'Patrón Normal',
                interpretation: 'Los movimientos oculares muestran patrones típicos sin indicadores de condiciones neurológicas.',
                recommendation: 'No se requieren evaluaciones adicionales en este momento.'
            },
            'Parkinson': {
                code: 'PARKINSON',
                name: 'Indicadores de Parkinson',
                interpretation: 'Se detectaron patrones de movimiento ocular asociados con enfermedad de Parkinson:  temblor en fijaciones, sacadas lentas, dificultad en seguimiento suave.',
                recommendation: '⚠️ Se recomienda evaluación con neurólogo especializado.  Estos son indicadores de cribado, NO un diagnóstico definitivo.'
            },
            'ADHD': {
                code:  'ADHD',
                name: 'Indicadores de TDAH',
                interpretation: 'Patrones compatibles con déficit de atención:  alta frecuencia de sacadas, fijaciones breves, atención dispersa, dificultad para mantener foco.',
                recommendation: 'Se sugiere evaluación con psicólogo o psiquiatra especializado en TDAH. Realizar pruebas neuropsicológicas complementarias.'
            },
            'Dyslexia': {
                code: 'DYSLEXIA',
                name: 'Indicadores de Dislexia',
                interpretation:  'Patrones de lectura atípicos: excesivas regresiones, sacadas irregulares, fijaciones prolongadas, dificultad en seguimiento de líneas.',
                recommendation: 'Evaluación psicopedagógica recomendada. Considerar intervención de lectoescritura.'
            },
            'Tremor': {
                code: 'TREMOR',
                name: 'Temblor Detectado',
                interpretation: 'Se observa inestabilidad en la fijación visual con oscilaciones de alta frecuencia, compatible con temblor esencial o parkinsoniano.',
                recommendation: 'Consulta neurológica recomendada para evaluación de trastornos del movimiento.'
            },
            'Visual_Attention_Deficit': {
                code:  'VISUAL_ATTN',
                name: 'Déficit Atencional Visual',
                interpretation: 'Patrones de atención visual dispersa, baja concentración en áreas de interés, alta variabilidad en fijaciones.',
                recommendation: 'Evaluación oftalmológica y neuropsicológica.  Descartar problemas visuales primarios.'
            }
        };

        const primaryCondition = conditionMap[primary.className] || conditionMap['Normal'];
        const confidence = Math.round(primary.probability * 100);

        return {
            primary_diagnosis: primaryCondition. code,
            diagnosis_name: primaryCondition.name,
            confidence:  confidence,
            confidence_level: confidence > 80 ? 'Alta' : (confidence > 60 ? 'Media' : 'Baja'),
            secondary_conditions: secondary.map(s => ({
                code: conditionMap[s.className]?.code || s.className,
                name: conditionMap[s.className]?.name || s. className,
                probability: Math.round(s.probability * 100)
            })),
            interpretation:  primaryCondition.interpretation,
            recommendation: primaryCondition.recommendation,
            requires_professional:  primary.className !== 'Normal',
            severity:  this.calculateSeverity(primary.probability, secondary),
            timestamp: new Date().toISOString()
        };
    },

    /**
     * Calcula severidad basada en probabilidades
     */
    calculateSeverity(primaryProb, secondaryPreds) {
        if (primaryProb < 0.5) return 'LEVE';
        if (primaryProb < 0.75) return 'MODERADO';
        if (secondaryPreds.length > 1) return 'SEVERO';
        return 'MODERADO-SEVERO';
    },

    /**
     * Analiza múltiples tests y combina resultados
     * @param {Array} testHeatmaps - Array de heatmaps de diferentes tests
     * @returns {Object}
     */
    async analyzeMultipleTests(testHeatmaps) {
        const allPredictions = [];

        for (const testData of testHeatmaps) {
            const predictions = await this. predict(testData. heatmap);
            allPredictions.push({
                test_name: testData.test_name,
                test_type: testData.test_type,
                predictions: predictions
            });
        }

        // Combinar predicciones (promedio ponderado)
        const combinedScores = {};

        allPredictions.forEach(test => {
            test.predictions.forEach(pred => {
                if (!combinedScores[pred.className]) {
                    combinedScores[pred.className] = {
                        total: 0,
                        count:  0,
                        tests: []
                    };
                }
                combinedScores[pred.className]. total += pred.probability;
                combinedScores[pred.className].count += 1;
                combinedScores[pred.className].tests.push(test. test_name);
            });
        });

        // Calcular promedios
        const finalPredictions = Object.keys(combinedScores).map(className => ({
            className: className,
            probability: combinedScores[className].total / combinedScores[className].count,
            detectedInTests: combinedScores[className]. tests,
            consistency: combinedScores[className].count / allPredictions.length
        })).sort((a, b) => b.probability - a.probability);

        return {
            individual_tests: allPredictions,
            combined_analysis: finalPredictions,
            diagnosis:  this.interpretPredictions(finalPredictions)
        };
    }
};

// Exportar para uso global
window.AIModelHandler = AIModelHandler;
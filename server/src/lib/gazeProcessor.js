/**
 * ReadFocus MVP - Procesador de Gaze Data
 *
 * Implementa algoritmos para:
 * - Suavizado de gaze points (filtro exponencial)
 * - Detección de fijaciones (I-DT - Identification by Dispersion Threshold)
 * - Detección de regresiones
 * - Detección de omisiones
 * - Cálculo de métricas de lectura
 * - Indicadores diagnósticos (modo diagnóstico)
 */

// ===========================================
// Constantes y configuración
// ===========================================

const CONFIG = {
    // Suavizado
    SMOOTH_ALPHA: 0.3, // Factor de suavizado (0-1, menor = más suave)

    // Detección de fijaciones (I-DT)
    FIXATION_DISPERSION_THRESHOLD: 50, // píxeles
    FIXATION_MIN_DURATION: 120, // ms

    // Detección de regresiones
    REGRESSION_MIN_DURATION: 150, // ms

    // Detección de omisiones
    OMISSION_LINE_SKIP_THRESHOLD: 1, // líneas saltadas
    OMISSION_REVISIT_WINDOW: 2000, // ms para considerar revisita

    // Área de texto (valores por defecto, deberían venir de calibración)
    TEXT_AREA: {
        x: 100,
        y: 100,
        width: 800,
        height: 500
    }
};

// ===========================================
// Suavizado de Gaze Points
// ===========================================

/**
 * Aplica filtro exponencial simple para suavizar gaze points
 * @param {Array} gazePoints - Array de { x, y, timestamp_ms, ...  }
 * @returns {Array} - Gaze points suavizados
 */
function smoothGaze(gazePoints) {
    if (! gazePoints || gazePoints.length === 0) return [];

    const alpha = CONFIG.SMOOTH_ALPHA;
    const smoothed = [];

    let prevX = gazePoints[0].x;
    let prevY = gazePoints[0].y;

    for (const point of gazePoints) {
        const smoothX = alpha * point.x + (1 - alpha) * prevX;
        const smoothY = alpha * point.y + (1 - alpha) * prevY;

        smoothed.push({
            ... point,
            x: Math.round(smoothX),
            y: Math.round(smoothY),
            raw_x: point.x,
            raw_y: point.y
        });

        prevX = smoothX;
        prevY = smoothY;
    }

    return smoothed;
}

// ===========================================
// Detección de Fijaciones (I-DT)
// ===========================================

/**
 * Detecta fijaciones usando el algoritmo I-DT (Identification by Dispersion Threshold)
 * Una fijación ocurre cuando los puntos están dentro de un área pequeña por tiempo suficiente
 * @param {Array} gazePoints - Gaze points suavizados
 * @returns {Array} - Array de fijaciones detectadas
 */
function detectFixations(gazePoints) {
    if (!gazePoints || gazePoints.length < 2) return [];

    const fixations = [];
    let windowStart = 0;

    while (windowStart < gazePoints. length) {
        let windowEnd = windowStart;

        // Expandir ventana mientras la dispersión sea menor al umbral
        while (windowEnd < gazePoints.length) {
            const windowPoints = gazePoints.slice(windowStart, windowEnd + 1);
            const dispersion = calculateDispersion(windowPoints);

            if (dispersion <= CONFIG.FIXATION_DISPERSION_THRESHOLD) {
                windowEnd++;
            } else {
                break;
            }
        }

        // Verificar si la ventana cumple con la duración mínima
        if (windowEnd > windowStart) {
            const windowPoints = gazePoints.slice(windowStart, windowEnd);
            const startTime = windowPoints[0].timestamp_ms;
            const endTime = windowPoints[windowPoints.length - 1].timestamp_ms;
            const duration = endTime - startTime;

            if (duration >= CONFIG.FIXATION_MIN_DURATION) {
                // Calcular centroide de la fijación
                const centroid = calculateCentroid(windowPoints);

                // Determinar línea basada en posición Y
                const lineIndex = estimateLineIndex(centroid. y);

                fixations.push({
                    start_ms: startTime,
                    end_ms: endTime,
                    duration_ms: duration,
                    x: centroid.x,
                    y: centroid.y,
                    line_index: lineIndex,
                    point_count: windowPoints.length,
                    confidence: calculateFixationConfidence(windowPoints)
                });

                windowStart = windowEnd;
            } else {
                windowStart++;
            }
        } else {
            windowStart++;
        }
    }

    return fixations;
}

/**
 * Calcula la dispersión (max-min) de un grupo de puntos
 */
function calculateDispersion(points) {
    if (points.length === 0) return 0;

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    for (const p of points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
    }

    return Math.max(maxX - minX, maxY - minY);
}

/**
 * Calcula el centroide de un grupo de puntos
 */
function calculateCentroid(points) {
    if (points.length === 0) return { x: 0, y: 0 };

    let sumX = 0, sumY = 0;
    for (const p of points) {
        sumX += p.x;
        sumY += p.y;
    }

    return {
        x: Math.round(sumX / points. length),
        y: Math. round(sumY / points.length)
    };
}

/**
 * Estima el índice de línea basado en posición Y
 * Asume líneas de ~30px de altura comenzando en y=100
 */
function estimateLineIndex(y, lineHeight = 30, startY = 100) {
    const relativeY = y - startY;
    if (relativeY < 0) return 0;
    return Math.floor(relativeY / lineHeight);
}

/**
 * Calcula confianza de la fijación basada en dispersión y cantidad de puntos
 */
function calculateFixationConfidence(points) {
    const dispersion = calculateDispersion(points);
    const pointCount = points. length;

    // Más puntos y menor dispersión = mayor confianza
    const dispersionScore = Math.max(0, 1 - dispersion / CONFIG. FIXATION_DISPERSION_THRESHOLD);
    const countScore = Math.min(1, pointCount / 20);

    return Math.round((dispersionScore * 0.7 + countScore * 0.3) * 100) / 100;
}

// ===========================================
// Detección de Regresiones
// ===========================================

/**
 * Detecta regresiones (movimientos hacia atrás en el texto)
 * Una regresión ocurre cuando hay una fijación en una línea anterior
 * @param {Array} fixations - Array de fijaciones
 * @returns {Array} - Array de regresiones detectadas
 */
function detectRegressions(fixations) {
    if (!fixations || fixations.length < 2) return [];

    const regressions = [];

    for (let i = 1; i < fixations.length; i++) {
        const prev = fixations[i - 1];
        const curr = fixations[i];

        // Regresión a línea anterior
        if (curr.line_index < prev.line_index) {
            // Verificar duración mínima
            if (curr. duration_ms >= CONFIG.REGRESSION_MIN_DURATION) {
                regressions.push({
                    timestamp_ms: curr.start_ms,
                    from_line: prev.line_index,
                    to_line: curr.line_index,
                    lines_back: prev.line_index - curr.line_index,
                    duration_ms: curr.duration_ms,
                    fixation_index: i
                });
            }
        }

        // Regresión dentro de la misma línea (movimiento hacia la izquierda significativo)
        if (curr. line_index === prev.line_index && curr.x < prev.x - 100) {
            if (curr.duration_ms >= CONFIG.REGRESSION_MIN_DURATION) {
                regressions. push({
                    timestamp_ms: curr.start_ms,
                    from_line: prev.line_index,
                    to_line: curr.line_index,
                    lines_back: 0,
                    horizontal_back: prev.x - curr.x,
                    duration_ms: curr.duration_ms,
                    fixation_index: i,
                    type: 'intra-line'
                });
            }
        }
    }

    return regressions;
}

// ===========================================
// Detección de Omisiones
// ===========================================

/**
 * Detecta omisiones (líneas saltadas sin lectura)
 * @param {Array} fixations - Array de fijaciones
 * @returns {Array} - Array de omisiones detectadas
 */
function detectOmissions(fixations) {
    if (!fixations || fixations.length < 2) return [];

    const omissions = [];
    const lineVisits = new Map(); // line_index -> timestamps de visita

    // Registrar todas las visitas a cada línea
    for (const fix of fixations) {
        if (!lineVisits.has(fix.line_index)) {
            lineVisits.set(fix. line_index, []);
        }
        lineVisits.set(fix.line_index, [... lineVisits.get(fix. line_index), fix.start_ms]);
    }

    // Buscar saltos de más de 1 línea
    for (let i = 1; i < fixations.length; i++) {
        const prev = fixations[i - 1];
        const curr = fixations[i];

        const lineJump = curr.line_index - prev.line_index;

        if (lineJump > CONFIG.OMISSION_LINE_SKIP_THRESHOLD) {
            // Verificar líneas saltadas
            for (let skippedLine = prev.line_index + 1; skippedLine < curr.line_index; skippedLine++) {
                // Verificar si hubo revisita dentro de la ventana de tiempo
                const visits = lineVisits.get(skippedLine) || [];
                const revisitedWithinWindow = visits.some(
                    visitTime => visitTime > curr.start_ms && visitTime < curr.start_ms + CONFIG.OMISSION_REVISIT_WINDOW
                );

                if (! revisitedWithinWindow) {
                    omissions.push({
                        timestamp_ms: curr.start_ms,
                        skipped_line: skippedLine,
                        from_line: prev.line_index,
                        to_line: curr.line_index,
                        revisited_later: visits.some(v => v > curr.start_ms)
                    });
                }
            }
        }
    }

    return omissions;
}

// ===========================================
// Cálculo de Métricas de Lectura
// ===========================================

/**
 * Calcula métricas generales de lectura
 * @param {Object} data - { gazePoints, fixations, regressions, omissions, wordsCount, durationSeconds }
 * @returns {Object} - Métricas calculadas
 */
function computeReadingMetrics({ gazePoints, fixations, regressions, omissions, wordsCount, durationSeconds }) {
    const totalFixations = fixations.length;
    const totalRegressions = regressions.length;
    const totalOmissions = omissions.length;

    // Regresiones por 100 palabras
    const regressionsPerHundred = wordsCount > 0
        ? Math.round((totalRegressions / wordsCount) * 100 * 100) / 100
        : 0;

    // Porcentaje de atención dentro del área de texto
    const pointsInsideText = gazePoints.filter(p => isInsideTextArea(p)).length;
    const pctAttentionInside = gazePoints.length > 0
        ? Math.round((pointsInsideText / gazePoints. length) * 100) / 100
        : 0;

    // Palabras por minuto
    const wordsPerMinute = durationSeconds > 0
        ? Math.round((wordsCount / durationSeconds) * 60)
        : 0;

    // Duración media de fijación
    const avgFixationDuration = totalFixations > 0
        ? Math.round(fixations.reduce((sum, f) => sum + f.duration_ms, 0) / totalFixations)
        : 0;

    return {
        total_fixations: totalFixations,
        total_regressions: totalRegressions,
        regressions_per_100_words: regressionsPerHundred,
        total_omissions: totalOmissions,
        pct_attention_inside_text: pctAttentionInside,
        words_per_minute: wordsPerMinute,
        avg_fixation_duration_ms: avgFixationDuration,
        total_gaze_points: gazePoints. length
    };
}

/**
 * Verifica si un punto está dentro del área de texto
 */
function isInsideTextArea(point) {
    const area = CONFIG.TEXT_AREA;
    return point.x >= area.x &&
        point.x <= area. x + area.width &&
        point.y >= area.y &&
        point.y <= area.y + area.height;
}

// ===========================================
// Indicadores Diagnósticos
// ===========================================

/**
 * Calcula indicadores diagnósticos adicionales (solo para modo diagnóstico)
 * IMPORTANTE: Estos son indicadores de cribado, NO diagnóstico médico
 * @param {Object} data - { gazePoints, fixations, durationSeconds }
 * @returns {Object} - Indicadores diagnósticos
 */
function computeDiagnosticIndicators({ gazePoints, fixations, durationSeconds }) {
    // Variabilidad de fijación (desviación estándar de duraciones)
    const fixationDurations = fixations.map(f => f.duration_ms);
    const fixationVariability = calculateStandardDeviation(fixationDurations);

    // Latencia de sacadas (tiempo entre fijaciones)
    const saccadeLatencies = [];
    for (let i = 1; i < fixations.length; i++) {
        const latency = fixations[i].start_ms - fixations[i-1].end_ms;
        if (latency > 0 && latency < 500) { // filtrar valores atípicos
            saccadeLatencies.push(latency);
        }
    }
    const meanSaccadeLatency = calculateMean(saccadeLatencies);

    // Episodios de atención (fixaciones consecutivas en la misma zona)
    const attentionBouts = detectAttentionBouts(fixations);
    const meanAttentionBoutDuration = attentionBouts.length > 0
        ? calculateMean(attentionBouts. map(b => b.duration_ms)) / 1000 // en segundos
        : 0;

    // Índice de impulsividad (basado en sacadas muy rápidas y fijaciones cortas)
    const impulsivityIndex = calculateImpulsivityIndex(fixations, saccadeLatencies);

    // Score de riesgo TDAH (combinación ponderada, NO ES DIAGNÓSTICO)
    // Este es un valor relativo para cribado inicial
    const adhdRiskScore = calculateADHDRiskScore({
        fixationVariability,
        meanSaccadeLatency,
        meanAttentionBoutDuration,
        impulsivityIndex
    });

    return {
        fixation_variability: Math.round(fixationVariability * 100) / 100,
        mean_saccade_latency_ms: Math.round(meanSaccadeLatency),
        attention_bout_mean_s: Math.round(meanAttentionBoutDuration * 10) / 10,
        impulsivity_index: Math.round(impulsivityIndex * 100) / 100,
        adhd_risk_score: Math. round(adhdRiskScore * 100) / 100,
        _disclaimer: 'Estos indicadores son para cribado inicial únicamente.  NO constituyen diagnóstico médico.  Consulte a un profesional de salud para evaluación clínica.'
    };
}

/**
 * Detecta episodios de atención sostenida
 */
function detectAttentionBouts(fixations, maxLineDistance = 2) {
    const bouts = [];
    let boutStart = 0;

    for (let i = 1; i < fixations.length; i++) {
        const lineDistance = Math.abs(fixations[i]. line_index - fixations[i-1].line_index);

        if (lineDistance > maxLineDistance) {
            // Fin del bout actual
            if (i > boutStart) {
                const boutFixations = fixations.slice(boutStart, i);
                const duration = boutFixations[boutFixations.length-1].end_ms - boutFixations[0].start_ms;
                bouts.push({
                    start_ms: boutFixations[0]. start_ms,
                    end_ms: boutFixations[boutFixations.length-1].end_ms,
                    duration_ms: duration,
                    fixation_count: boutFixations.length
                });
            }
            boutStart = i;
        }
    }

    // Último bout
    if (fixations.length > boutStart) {
        const boutFixations = fixations.slice(boutStart);
        if (boutFixations.length > 0) {
            const duration = boutFixations[boutFixations. length-1].end_ms - boutFixations[0].start_ms;
            bouts.push({
                start_ms: boutFixations[0].start_ms,
                end_ms: boutFixations[boutFixations.length-1].end_ms,
                duration_ms: duration,
                fixation_count: boutFixations.length
            });
        }
    }

    return bouts;
}

/**
 * Calcula índice de impulsividad
 */
function calculateImpulsivityIndex(fixations, saccadeLatencies) {
    // Fijaciones muy cortas (< 100ms)
    const shortFixations = fixations.filter(f => f. duration_ms < 100). length;
    const shortFixationRatio = fixations.length > 0 ?  shortFixations / fixations.length : 0;

    // Sacadas muy rápidas (< 50ms)
    const fastSaccades = saccadeLatencies.filter(l => l < 50).length;
    const fastSaccadeRatio = saccadeLatencies.length > 0 ? fastSaccades / saccadeLatencies.length : 0;

    return (shortFixationRatio * 0.6 + fastSaccadeRatio * 0.4);
}

/**
 * Calcula score de riesgo TDAH (solo para cribado)
 */
function calculateADHDRiskScore({ fixationVariability, meanSaccadeLatency, meanAttentionBoutDuration, impulsivityIndex }) {
    // Normalizar valores a escala 0-1
    const varScore = Math.min(fixationVariability / 200, 1); // Alta variabilidad = mayor riesgo
    const latencyScore = meanSaccadeLatency < 100 ? 0.7 : (meanSaccadeLatency < 150 ? 0.4 : 0.2);
    const attentionScore = meanAttentionBoutDuration < 3 ? 0.8 : (meanAttentionBoutDuration < 6 ? 0.4 : 0.1);

    // Combinación ponderada
    return (varScore * 0.25 + latencyScore * 0.2 + attentionScore * 0.3 + impulsivityIndex * 0.25);
}

// ===========================================
// Utilidades Matemáticas
// ===========================================

function calculateMean(arr) {
    if (! arr || arr.length === 0) return 0;
    return arr.reduce((sum, val) => sum + val, 0) / arr.length;
}

function calculateStandardDeviation(arr) {
    if (!arr || arr.length < 2) return 0;
    const mean = calculateMean(arr);
    const squareDiffs = arr.map(val => Math.pow(val - mean, 2));
    return Math.sqrt(calculateMean(squareDiffs));
}

// ===========================================
// Exports
// ===========================================

module. exports = {
    smoothGaze,
    detectFixations,
    detectRegressions,
    detectOmissions,
    computeReadingMetrics,
    computeDiagnosticIndicators,
    CONFIG
};
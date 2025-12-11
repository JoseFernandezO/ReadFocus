/**
 * ReadFocus - AI Analyzer (Server-Side)
 * Procesa datos de gaze y prepara para análisis de IA
 */

const { detectFixations, smoothGaze } = require('./gazeProcessor');

/**
 * Genera heatmap data desde gaze points para el modelo de IA
 */
function generateHeatmapForAI(gazePoints, width = 1920, height = 1080) {
    if (!gazePoints || gazePoints.length === 0) {
        return {
            width: width,
            height: height,
            points: [],
            fixations: [],
            metadata: {
                total_points: 0,
                duration_ms: 0
            }
        };
    }

    // Suavizar datos
    const smoothed = smoothGaze(gazePoints);

    // Detectar fijaciones
    const fixations = detectFixations(smoothed);

    // Crear grid de densidad
    const gridSize = 20; // 20x20 grid
    const cellWidth = width / gridSize;
    const cellHeight = height / gridSize;
    const densityGrid = Array(gridSize).fill(0).map(() => Array(gridSize).fill(0));

    // Calcular densidad
    smoothed.forEach(point => {
        const gridX = Math.min(Math.floor(point.x / cellWidth), gridSize - 1);
        const gridY = Math.min(Math.floor(point.y / cellHeight), gridSize - 1);
        if (gridX >= 0 && gridY >= 0) {
            densityGrid[gridY][gridX]++;
        }
    });

    // Normalizar densidad
    const maxDensity = Math.max(... densityGrid. flat());

    // Convertir a puntos con intensidad
    const heatmapPoints = [];
    for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
            if (densityGrid[y][x] > 0) {
                heatmapPoints.push({
                    x: (x + 0.5) * cellWidth,
                    y: (y + 0.5) * cellHeight,
                    intensity: densityGrid[y][x] / maxDensity,
                    count: densityGrid[y][x]
                });
            }
        }
    }

    // Calcular duración
    const startTime = gazePoints[0].timestamp_ms;
    const endTime = gazePoints[gazePoints. length - 1].timestamp_ms;

    return {
        width: width,
        height: height,
        points: heatmapPoints,
        fixations: fixations. map(f => ({
            x: f.x,
            y: f.y,
            duration_ms: f. duration_ms,
            confidence: f.confidence
        })),
        metadata: {
            total_points: gazePoints.length,
            total_fixations: fixations.length,
            duration_ms: endTime - startTime,
            avg_point_density: gazePoints.length / ((endTime - startTime) / 1000)
        }
    };
}

/**
 * Genera features adicionales para análisis
 */
function extractMovementFeatures(gazePoints) {
    if (!gazePoints || gazePoints.length < 10) {
        return null;
    }

    const smoothed = smoothGaze(gazePoints);
    const fixations = detectFixations(smoothed);

    // Calcular velocidades (sacadas)
    const velocities = [];
    for (let i = 1; i < smoothed.length; i++) {
        const dx = smoothed[i].x - smoothed[i-1].x;
        const dy = smoothed[i].y - smoothed[i-1].y;
        const dt = (smoothed[i].timestamp_ms - smoothed[i-1].timestamp_ms) / 1000; // segundos

        if (dt > 0) {
            const distance = Math.sqrt(dx * dx + dy * dy);
            const velocity = distance / dt; // px/s
            velocities.push(velocity);
        }
    }

    // Detectar sacadas (velocidad > 30 px/frame)
    const saccades = velocities.filter(v => v > 100).length;

    // Calcular variabilidad de fijación (jitter)
    let fixationVariability = 0;
    if (fixations.length > 0) {
        const durations = fixations.map(f => f.duration_ms);
        const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
        const variance = durations. reduce((sum, d) => sum + Math.pow(d - mean, 2), 0) / durations.length;
        fixationVariability = Math.sqrt(variance);
    }

    // Calcular estabilidad de fijación (dispersión)
    let fixationStability = 0;
    fixations.forEach(fix => {
        // Obtener puntos de esta fijación
        const fixPoints = smoothed.filter(p =>
            Math.abs(p. x - fix.x) < 50 &&
            Math.abs(p. y - fix.y) < 50 &&
            p.timestamp_ms >= fix.start_ms &&
            p.timestamp_ms <= fix.end_ms
        );

        if (fixPoints.length > 0) {
            const dispersion = calculateDispersion(fixPoints);
            fixationStability += dispersion;
        }
    });
    fixationStability = fixations.length > 0 ? fixationStability / fixations.length : 0;

    return {
        total_fixations: fixations.length,
        avg_fixation_duration: fixations.length > 0
            ? fixations.reduce((sum, f) => sum + f.duration_ms, 0) / fixations.length
            : 0,
        fixation_variability: fixationVariability,
        fixation_stability: fixationStability,
        total_saccades: saccades,
        saccade_frequency: saccades / (smoothed.length / 60), // sacadas por segundo (asumiendo 60fps)
        avg_velocity: velocities.reduce((a, b) => a + b, 0) / velocities.length,
        max_velocity: Math.max(...velocities),
        path_length: velocities.length
    };
}

/**
 * Calcula dispersión de puntos
 */
function calculateDispersion(points) {
    if (points.length === 0) return 0;

    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;

    points.forEach(p => {
        minX = Math.min(minX, p. x);
        maxX = Math.max(maxX, p. x);
        minY = Math.min(minY, p. y);
        maxY = Math.max(maxY, p. y);
    });

    return Math.max(maxX - minX, maxY - minY);
}

/**
 * Clasifica tipo de test y sugiere condiciones a evaluar
 */
function classifyTestType(testType) {
    const testMapping = {
        'fixation_stability': {
            conditions: ['PARKINSON', 'TREMOR'],
            weight: 1.0,
            features: ['fixation_stability', 'fixation_variability']
        },
        'smooth_pursuit': {
            conditions:  ['PARKINSON'],
            weight: 0.9,
            features: ['avg_velocity', 'path_length']
        },
        'prosaccade': {
            conditions: ['ADHD', 'VISUAL_ATTN'],
            weight: 0.8,
            features: ['saccade_frequency', 'avg_velocity']
        },
        'antisaccade': {
            conditions:  ['ADHD'],
            weight: 0.7,
            features: ['saccade_frequency', 'fixation_variability']
        },
        'reading':  {
            conditions: ['DYSLEXIA', 'ADHD'],
            weight: 1.0,
            features: ['total_fixations', 'saccade_frequency']
        }
    };

    return testMapping[testType] || {
        conditions: [],
        weight: 0.5,
        features: []
    };
}

module.exports = {
    generateHeatmapForAI,
    extractMovementFeatures,
    classifyTestType
};
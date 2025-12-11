/**
 * ReadFocus MVP - Cliente WebGazer
 *
 * Maneja:
 * - Inicialización de WebGazer. js
 * - Calibración
 * - Batching de gaze points
 * - Comunicación con API del servidor
 *
 * Modo DEV: Si DEV_MODE = true, guarda en localStorage sin enviar al servidor
 */

// ===========================================
// Configuración
// ===========================================

const ReadFocusClient = {
    // Configuración
    config: {
        DEV_MODE: false, // true = guarda en localStorage, no hace requests al servidor
        BATCH_SIZE: 200, // Enviar cada N puntos
        CALIBRATION_POINTS: 5, // Número de puntos de calibración
        CALIBRATION_SAMPLES_PER_POINT: 30, // Muestras por punto (~500ms a 60fps)
        TEXT_AREA: { x: 100, y: 150, width: 800, height: 450 }, // Área del texto
        LINE_HEIGHT: 30, // Altura estimada de línea en px
        TEXT_START_Y: 150 // Y inicial del texto
    },

    // Estado
    state: {
        sessionId: null,
        mode: 'monitor', // 'monitor' | 'diagnostic'
        isTracking: false,
        isPaused: false,
        gazeBuffer: [],
        calibrationData: [],
        calibrationTransform: { offset_x: 0, offset_y: 0, scale_x: 1, scale_y: 1 },
        startedAt: null,
        totalPointsSent: 0
    },

    // Referencias DOM
    dom: {
        video: null,
        gazeIndicator: null,
        statusText: null
    }
};

// ===========================================
// Inicialización
// ===========================================

/**
 * Inicializa WebGazer y configura el sistema
 */
ReadFocusClient.init = async function() {
    console.log('🚀 Inicializando ReadFocus Client...');

    // Verificar si WebGazer está disponible
    if (typeof webgazer === 'undefined') {
        console. error('❌ WebGazer no está cargado');
        this.showError('WebGazer no está disponible. Por favor recarga la página.');
        return false;
    }

    try {
        // Configurar WebGazer
        webgazer.setGazeListener(this.onGaze. bind(this));
        webgazer.setRegression('ridge'); // Algoritmo de regresión

        // Mostrar/ocultar elementos de video según preferencia
        webgazer. showVideoPreview(true)
            .showPredictionPoints(true)
            .showFaceOverlay(false)
            . showFaceFeedbackBox(false);

        // Iniciar WebGazer
        await webgazer.begin();

        console.log('✅ WebGazer inicializado');
        this.updateStatus('WebGazer listo.  Comenzando calibración...');

        return true;

    } catch (err) {
        console.error('❌ Error inicializando WebGazer:', err);
        this. showError('Error al acceder a la cámara. Por favor permite el acceso.');
        return false;
    }
};

/**
 * Pausa el tracking
 */
ReadFocusClient.pause = function() {
    this.state.isPaused = true;
    webgazer.pause();
    this.updateStatus('Tracking pausado');
};

/**
 * Reanuda el tracking
 */
ReadFocusClient.resume = function() {
    this.state.isPaused = false;
    webgazer.resume();
    this.updateStatus('Tracking activo');
};

/**
 * Detiene WebGazer completamente
 */
ReadFocusClient.stop = async function() {
    this.state.isTracking = false;
    webgazer.end();
    console.log('🛑 WebGazer detenido');
};

// ===========================================
// Calibración
// ===========================================

/**
 * Inicia el proceso de calibración
 * @param {Function} onComplete - Callback cuando termina
 */
ReadFocusClient.startCalibration = async function(onComplete) {
    console.log('🎯 Iniciando calibración...');
    this.updateStatus('Mira cada punto durante 2 segundos');

    const points = this.getCalibrationPoints();
    const calibrationResults = [];

    for (let i = 0; i < points. length; i++) {
        const point = points[i];
        this.showCalibrationPoint(point, i + 1, points.length);

        // Recoger muestras para este punto
        const samples = await this.collectCalibrationSamples(point);
        calibrationResults.push({
            target: point,
            samples: samples,
            avgPrediction: this.calculateAverage(samples)
        });

        await this.sleep(300); // Pausa entre puntos
    }

    // Calcular transformación
    this.state.calibrationTransform = this. calculateCalibrationTransform(calibrationResults);
    this.hideCalibrationPoint();

    console.log('✅ Calibración completada:', this. state.calibrationTransform);
    this.updateStatus('Calibración completada');

    if (onComplete) onComplete(this.state.calibrationTransform);
};

/**
 * Genera los puntos de calibración en la pantalla
 */
ReadFocusClient.getCalibrationPoints = function() {
    const w = window.innerWidth;
    const h = window. innerHeight;
    const margin = 100;

    return [
        { x: margin, y: margin },                    // Top-left
        { x: w - margin, y: margin },                // Top-right
        { x: w / 2, y: h / 2 },                      // Center
        { x: margin, y: h - margin },                // Bottom-left
        { x: w - margin, y: h - margin }             // Bottom-right
    ];
};

/**
 * Muestra un punto de calibración
 */
ReadFocusClient.showCalibrationPoint = function(point, current, total) {
    let dot = document.getElementById('calibration-dot');

    if (! dot) {
        dot = document.createElement('div');
        dot.id = 'calibration-dot';
        dot.style. cssText = `
      position: fixed;
      width: 30px;
      height: 30px;
      background: #007bff;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      z-index: 10000;
      box-shadow: 0 0 20px rgba(0,123,255,0.5);
      transition: all 0.3s ease;
    `;
        document.body.appendChild(dot);
    }

    dot.style. left = point.x + 'px';
    dot.style. top = point.y + 'px';
    dot.style. display = 'block';

    // Mostrar contador
    let counter = document.getElementById('calibration-counter');
    if (!counter) {
        counter = document.createElement('div');
        counter.id = 'calibration-counter';
        counter.style.cssText = `
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0,0,0,0.8);
      color: white;
      padding: 10px 20px;
      border-radius: 20px;
      z-index: 10000;
    `;
        document.body.appendChild(counter);
    }
    counter.textContent = `Punto ${current} de ${total}`;
};

/**
 * Oculta el punto de calibración
 */
ReadFocusClient.hideCalibrationPoint = function() {
    const dot = document.getElementById('calibration-dot');
    const counter = document.getElementById('calibration-counter');
    if (dot) dot.style.display = 'none';
    if (counter) counter.remove();
};

/**
 * Recoge muestras de predicción para un punto de calibración
 */
ReadFocusClient.collectCalibrationSamples = function(targetPoint) {
    return new Promise((resolve) => {
        const samples = [];
        const samplesNeeded = this.config. CALIBRATION_SAMPLES_PER_POINT;

        const collectSample = () => {
            const prediction = webgazer.getCurrentPrediction();
            if (prediction) {
                samples.push({ x: prediction.x, y: prediction.y });
            }

            if (samples.length < samplesNeeded) {
                setTimeout(collectSample, 16); // ~60fps
            } else {
                resolve(samples);
            }
        };

        // Esperar un momento para que el usuario mire al punto
        setTimeout(collectSample, 500);
    });
};

/**
 * Calcula la transformación de calibración (offset + scale)
 */
ReadFocusClient.calculateCalibrationTransform = function(results) {
    let totalOffsetX = 0, totalOffsetY = 0;
    let validPoints = 0;

    for (const result of results) {
        if (result.avgPrediction && result.avgPrediction.x !== null) {
            totalOffsetX += result.target.x - result.avgPrediction.x;
            totalOffsetY += result.target.y - result.avgPrediction. y;
            validPoints++;
        }
    }

    if (validPoints === 0) {
        return { offset_x: 0, offset_y: 0, scale_x: 1, scale_y: 1 };
    }

    return {
        offset_x: Math.round(totalOffsetX / validPoints),
        offset_y: Math.round(totalOffsetY / validPoints),
        scale_x: 1, // Por simplicidad, no calculamos scale en este MVP
        scale_y: 1
    };
};

/**
 * Aplica la transformación de calibración a un punto
 */
ReadFocusClient.applyCalibration = function(x, y) {
    const t = this.state.calibrationTransform;
    return {
        x: Math.round((x + t.offset_x) * t.scale_x),
        y: Math.round((y + t.offset_y) * t. scale_y)
    };
};

// ===========================================
// Tracking de Gaze
// ===========================================

/**
 * Callback llamado por WebGazer con cada predicción de gaze
 */
ReadFocusClient.onGaze = function(data, timestamp) {
    if (! data || !this.state.isTracking || this.state.isPaused) return;

    // Aplicar calibración
    const calibrated = this.applyCalibration(data.x, data.y);

    // Determinar índice de línea
    const lineIndex = this.getLineIndex(calibrated. y);

    // Crear punto de gaze
    const gazePoint = {
        ts: timestamp || Date.now(),
        x: calibrated.x,
        y: calibrated.y,
        confidence: data.confidence || 0.5,
        line_index: lineIndex
    };

    // Agregar al buffer
    this.state.gazeBuffer.push(gazePoint);

    // Actualizar indicador visual (opcional)
    this.updateGazeIndicator(calibrated.x, calibrated.y);

    // Si el buffer está lleno, enviar batch
    if (this.state. gazeBuffer.length >= this. config.BATCH_SIZE) {
        this.sendBatch();
    }
};

/**
 * Calcula el índice de línea basado en posición Y
 */
ReadFocusClient.getLineIndex = function(y) {
    const relativeY = y - this.config.TEXT_START_Y;
    if (relativeY < 0) return 0;
    return Math.floor(relativeY / this.config.LINE_HEIGHT);
};

/**
 * Inicia el tracking de gaze
 */
ReadFocusClient. startTracking = function(sessionId, mode = 'monitor') {
    this.state.sessionId = sessionId;
    this.state.mode = mode;
    this.state.isTracking = true;
    this.state.startedAt = new Date().toISOString();
    this.state.gazeBuffer = [];
    this.state.totalPointsSent = 0;

    console.log(`👁️ Tracking iniciado - Sesión: ${sessionId}, Modo: ${mode}`);
    this.updateStatus('Tracking activo - Lee el texto normalmente');
};

/**
 * Detiene el tracking y finaliza la sesión
 */
ReadFocusClient.stopTracking = async function(wordsCount = 200) {
    this.state. isTracking = false;

    // Enviar cualquier dato restante en el buffer
    if (this. state.gazeBuffer.length > 0) {
        await this.sendBatch();
    }

    // Finalizar sesión
    const endedAt = new Date().toISOString();

    try {
        const response = await this.finalizeSession({
            words_count: wordsCount,
            started_at: this.state.startedAt,
            ended_at: endedAt
        });

        console.log('✅ Sesión finalizada:', response);
        return response;

    } catch (err) {
        console.error('❌ Error finalizando sesión:', err);
        throw err;
    }
};

// ===========================================
// Comunicación con API
// ===========================================

/**
 * Envía un batch de gaze points al servidor
 */
ReadFocusClient.sendBatch = async function() {
    if (this.state.gazeBuffer. length === 0) return;

    const batch = [... this.state.gazeBuffer];
    this.state.gazeBuffer = [];

    // En modo DEV, guardar en localStorage
    if (this.config.DEV_MODE) {
        this.saveToLocalStorage(batch);
        return;
    }

    try {
        const response = await fetch('/api/batch-gaze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                session_id: this. state.sessionId,
                gaze: batch
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();
        this.state.totalPointsSent += batch.length;

        console.log(`📤 Batch enviado: ${batch.length} puntos (total: ${this.state.totalPointsSent})`);

    } catch (err) {
        console.error('❌ Error enviando batch:', err);
        // Re-agregar al buffer para reintentar
        this.state. gazeBuffer = [...batch, ...this.state.gazeBuffer];
    }
};

/**
 * Crea una nueva sesión en el servidor
 */
ReadFocusClient.createSession = async function(data) {
    if (this.config.DEV_MODE) {
        const fakeSessionId = 'dev-' + Date.now();
        console.log('🔧 DEV MODE: Sesión simulada:', fakeSessionId);
        return { session_id: fakeSessionId };
    }

    const response = await fetch('/api/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Error creando sesión');
    }

    return response.json();
};

/**
 * Finaliza la sesión y obtiene el reporte
 */
ReadFocusClient.finalizeSession = async function(summary) {
    if (this.config.DEV_MODE) {
        console.log('🔧 DEV MODE: Finalizando sesión simulada');
        return this.generateDevReport(summary);
    }

    const response = await fetch('/api/finalize-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            session_id: this.state.sessionId,
            summary: summary
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error. error || 'Error finalizando sesión');
    }

    return response.json();
};

// ===========================================
// Modo DEV (localStorage)
// ===========================================

/**
 * Guarda datos en localStorage (modo DEV)
 */
ReadFocusClient.saveToLocalStorage = function(batch) {
    const key = `readfocus_dev_${this.state.sessionId}`;
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    const updated = [...existing, ...batch];
    localStorage.setItem(key, JSON.stringify(updated));

    this.state.totalPointsSent += batch.length;
    console.log(`💾 DEV: Guardado en localStorage (${updated.length} puntos total)`);
};

/**
 * Genera un reporte simulado (modo DEV)
 */
ReadFocusClient.generateDevReport = function(summary) {
    const key = `readfocus_dev_${this.state.sessionId}`;
    const gazeData = JSON.parse(localStorage.getItem(key) || '[]');

    return {
        success: true,
        report: {
            session_id: this.state.sessionId,
            mode: this.state.mode,
            started_at: this.state.startedAt,
            ended_at: summary.ended_at,
            duration_seconds: Math.round((new Date(summary.ended_at) - new Date(this.state.startedAt)) / 1000),
            words_count: summary.words_count,
            metrics: {
                total_fixations: Math.floor(gazeData.length / 20),
                total_regressions: Math.floor(Math.random() * 5),
                regressions_per_100_words: Math.round(Math.random() * 3 * 100) / 100,
                total_omissions: Math.floor(Math. random() * 3),
                pct_attention_inside_text: Math.round((0.7 + Math.random() * 0.25) * 100) / 100,
        words_per_minute: Math.floor(80 + Math.random() * 40),
        total_gaze_points: gazeData. length
},
    heatmap: { by_line: [] },
    notes: '📋 Reporte generado en modo DEV (simulado)'
},
    redirect_url: `/report? session_id=${this.state. sessionId}`
};
};

// ===========================================
// UI Helpers
// ===========================================

/**
 * Actualiza el indicador visual de gaze
 */
ReadFocusClient.updateGazeIndicator = function(x, y) {
    let indicator = document.getElementById('gaze-indicator');

    if (!indicator) {
        indicator = document.createElement('div');
        indicator.id = 'gaze-indicator';
        indicator.style.cssText = `
      position: fixed;
      width: 20px;
      height: 20px;
      background: rgba(255, 0, 0, 0.3);
      border: 2px solid red;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 9999;
      transition: all 0.05s ease-out;
    `;
        document.body.appendChild(indicator);
    }

    indicator. style.left = x + 'px';
    indicator.style. top = y + 'px';
};

/**
 * Actualiza el texto de estado
 */
ReadFocusClient.updateStatus = function(message) {
    const statusEl = document.getElementById('status-text');
    if (statusEl) {
        statusEl.textContent = message;
    }
    console.log('📢 Estado:', message);
};

/**
 * Muestra un error al usuario
 */
ReadFocusClient.showError = function(message) {
    const errorEl = document.getElementById('error-message');
    if (errorEl) {
        errorEl.textContent = message;
        errorEl. style.display = 'block';
    }
    console.error('❌', message);
};

/**
 * Calcula el promedio de un array de puntos
 */
ReadFocusClient.calculateAverage = function(points) {
    if (! points || points.length === 0) return { x: null, y: null };

    let sumX = 0, sumY = 0;
    for (const p of points) {
        sumX += p.x;
        sumY += p.y;
    }

    return {
        x: Math.round(sumX / points. length),
        y: Math. round(sumY / points.length)
    };
};

/**
 * Utilidad de sleep
 */
ReadFocusClient.sleep = function(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
};

// ===========================================
// Exportar para uso global
// ===========================================

window. ReadFocusClient = ReadFocusClient;
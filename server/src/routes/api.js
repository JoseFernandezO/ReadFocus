/**
 * ReadFocus v2 - API Routes con soporte para IA
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const supabase = require('../lib/supabaseClient');
const {
    smoothGaze,
    detectFixations,
    detectRegressions,
    detectOmissions,
    computeReadingMetrics,
    computeDiagnosticIndicators
} = require('../lib/gazeProcessor');

const {
    generateHeatmapForAI,
    extractMovementFeatures,
    classifyTestType
} = require('../lib/aiAnalyzer');

const upload = multer({
    dest: path.join(__dirname, '../uploads/'),
    limits: { fileSize: 10 * 1024 * 1024 }
});

// ============================================
// Validadores
// ============================================

function validateCreateSession(body) {
    const errors = [];

    if (!body. mode || !['monitor', 'diagnostic']. includes(body.mode)) {
        errors.push('mode debe ser "monitor" o "diagnostic"');
    }

    if (!body.consent) {
        errors.push('consent es requerido');
    }

    if (!body.child || !body.child.name) {
        errors.push('child. name es requerido');
    }

    return errors;
}

// ============================================
// ENDPOINTS
// ============================================

/**
 * POST /api/create-session
 */
router.post('/create-session', async (req, res) => {
    try {
        const validationErrors = validateCreateSession(req.body);
        if (validationErrors.length > 0) {
            return res.status(400).json({ error: 'Validación fallida', details:  validationErrors });
        }

        const { mode, child, adult, consent, calibration } = req.body;
        const sessionId = uuidv4();

        const meta = {
            calibration_transform: calibration || null,
            user_agent: req.headers['user-agent'],
            created_from_ip: req.ip
        };

        const { data, error } = await supabase
            .from('sessions')
            .insert({
                id: sessionId,
                mode:  mode,
                child_name: child. name,
                child_age:  child.age || null,
                consent_by_adult: consent,
                consent_camera: false,
                adult_name: adult?. name || null,
                adult_email: adult?.email || null,
                meta: meta,
                status: 'active',
                started_at: new Date().toISOString()
            })
            .select()
            .single();

        if (error) {
            console. error('Error creando sesión:', error);
            return res.status(500).json({ error: 'Error al crear sesión', details: error.message });
        }

        console.log(`✅ Sesión creada: ${sessionId} (modo: ${mode})`);

        res.status(201).json({
            success: true,
            session_id: sessionId,
            redirect_url: `/camera-permission? session_id=${sessionId}&mode=${mode}`
        });

    } catch (err) {
        console.error('Error en create-session:', err);
        res.status(500).json({ error: 'Error interno', message: err.message });
    }
});

/**
 * POST /api/update-camera-permission
 */
router. post('/update-camera-permission', async (req, res) => {
    try {
        const { session_id, camera_granted, camera_info } = req.body;

        if (!session_id) {
            return res.status(400).json({ error: 'session_id requerido' });
        }

        const { error } = await supabase
            .from('sessions')
            .update({
                consent_camera:  camera_granted,
                camera_permissions: camera_info || {}
            })
            .eq('id', session_id);

        if (error) {
            console.error('Error actualizando permisos:', error);
            return res.status(500).json({ error: 'Error al actualizar' });
        }

        console. log(`✅ Permisos de cámara actualizados para ${session_id.slice(0, 8)}...`);

        res.json({ success: true });

    } catch (err) {
        console.error('Error en update-camera-permission:', err);
        res.status(500).json({ error: 'Error interno' });
    }
});

/**
 * POST /api/batch-gaze
 */
router.post('/batch-gaze', async (req, res) => {
    try {
        const { session_id, gaze } = req.body;

        if (!session_id || !gaze) {
            return res.status(400).json({ error: 'Datos incompletos' });
        }

        const { data:  session } = await supabase
            . from('sessions')
            .select('id, status')
            .eq('id', session_id)
            .single();

        if (!session || session.status !== 'active') {
            return res.status(404).json({ error: 'Sesión no encontrada o inactiva' });
        }

        const gazePoints = gaze.map(point => ({
            session_id: session_id,
            timestamp_ms:  point.ts,
            x: point.x,
            y: point.y,
            confidence: point.confidence || 0,
            line_index: point.line_index ??  null
        }));

        const { error } = await supabase
            .from('gaze_points')
            .insert(gazePoints);

        if (error) {
            console.error('Error insertando gaze points:', error);
            return res.status(500).json({ error: 'Error al guardar' });
        }

        res.json({ success: true, points_received: gaze.length });

    } catch (err) {
        console.error('Error en batch-gaze:', err);
        res.status(500).json({ error: 'Error interno' });
    }
});

/**
 * POST /api/save-diagnostic-test
 */
router.post('/save-diagnostic-test', async (req, res) => {
    try {
        const { session_id, test_type, test_name, started_at, ended_at, duration_ms, gaze_data, analysis_type } = req.body;

        if (!session_id || !test_type) {
            return res.status(400).json({ error: 'Datos incompletos' });
        }

        const heatmapData = generateHeatmapForAI(gaze_data || [], 1920, 1080);
        const movementFeatures = extractMovementFeatures(gaze_data || []);

        const { error } = await supabase
            .from('diagnostic_tests')
            .insert({
                session_id: session_id,
                test_type:  test_type,
                test_name: test_name,
                started_at: started_at,
                ended_at: ended_at,
                duration_ms:  duration_ms,
                raw_data: {
                    gaze_count: gaze_data?.length || 0,
                    analysis_type: analysis_type
                },
                processed_metrics: movementFeatures,
                heatmap_data: heatmapData
            });

        if (error) {
            console.error('Error guardando test:', error);
            return res. status(500).json({ error: 'Error al guardar test' });
        }

        console.log(`✅ Test guardado: ${test_type} para sesión ${session_id.slice(0, 8)}...`);

        res.json({ success: true });

    } catch (err) {
        console.error('Error en save-diagnostic-test:', err);
        res.status(500).json({ error: 'Error interno' });
    }
});

/**
 * POST /api/analyze-with-ai
 */
router.post('/analyze-with-ai', async (req, res) => {
    try {
        const { session_id } = req.body;

        if (!session_id) {
            return res.status(400).json({ error: 'session_id requerido' });
        }

        const { data: tests, error:  testsError } = await supabase
            .from('diagnostic_tests')
            .select('*')
            .eq('session_id', session_id);

        if (testsError) {
            console.error('Error obteniendo tests:', testsError);
            return res.status(500).json({ error: 'Error al obtener tests' });
        }

        if (! tests || tests.length === 0) {
            return res.status(400).json({ error: 'No hay tests para analizar' });
        }

        const testsForAI = tests.map(test => ({
            test_id: test.id,
            test_name: test.test_name,
            test_type: test.test_type,
            heatmap:  test.heatmap_data,
            features: test.processed_metrics
        }));

        console.log(`🤖 Preparando ${tests.length} tests para análisis de IA`);

        res.json({
            success: true,
            tests: testsForAI,
            session_id: session_id,
            message: 'Tests listos para análisis de IA en cliente'
        });

    } catch (err) {
        console.error('Error en analyze-with-ai:', err);
        res.status(500).json({ error: 'Error interno' });
    }
});

/**
 * POST /api/save-ai-analysis
 */
router.post('/save-ai-analysis', async (req, res) => {
    try {
        const { session_id, model_version, predictions, diagnosis, confidence, metadata } = req.body;

        if (!session_id || !predictions) {
            return res.status(400).json({ error: 'Datos incompletos' });
        }

        const { error } = await supabase
            . from('ai_analysis')
            .insert({
                session_id: session_id,
                model_version: model_version || 'teachable-machine-v1',
                model_type: 'teachable_machine',
                input_data: metadata?. input_data || {},
                predictions: predictions,
                primary_diagnosis: diagnosis,
                confidence_score: confidence,
                processing_time_ms: metadata?.processing_time || 0,
                model_metadata: metadata || {}
            });

        if (error) {
            console.error('Error guardando análisis IA:', error);
            return res.status(500).json({ error: 'Error al guardar análisis' });
        }

        console. log(`🤖 Análisis IA guardado para sesión ${session_id.slice(0, 8)}...`);

        res.json({ success: true });

    } catch (err) {
        console.error('Error en save-ai-analysis:', err);
        res.status(500).json({ error: 'Error interno' });
    }
});

/**
 * POST /api/finalize-session
 */
router.post('/finalize-session', async (req, res) => {
    try {
        const { session_id, summary } = req.body;

        if (!session_id) {
            return res.status(400).json({ error: 'session_id requerido' });
        }

        const { data: session } = await supabase
            .from('sessions')
            .select('*')
            .eq('id', session_id)
            .single();

        if (!session) {
            return res.status(404).json({ error: 'Sesión no encontrada' });
        }

        const { data: aiAnalysis } = await supabase
            . from('ai_analysis')
            .select('*')
            .eq('session_id', session_id)
            .single();

        const { data: gazePoints } = await supabase
            .from('gaze_points')
            .select('*')
            .eq('session_id', session_id)
            .order('timestamp_ms', { ascending: true });

        const smoothedGaze = smoothGaze(gazePoints || []);
        const fixations = detectFixations(smoothedGaze);

        const wordsCount = summary?. words_count || 0;
        const startedAt = summary?.started_at || session.started_at;
        const endedAt = summary?.ended_at || new Date().toISOString();
        const durationSeconds = (new Date(endedAt) - new Date(startedAt)) / 1000;

        const metrics = session.mode === 'monitor'
            ? computeReadingMetrics({
                gazePoints: smoothedGaze,
                fixations,
                regressions: detectRegressions(fixations),
                omissions: detectOmissions(fixations),
                wordsCount,
                durationSeconds
            })
            : computeDiagnosticIndicators({
                gazePoints:  smoothedGaze,
                fixations,
                durationSeconds
            });

        const reportJson = {
            session_id:  session_id,
            mode: session.mode,
            started_at: startedAt,
            ended_at: endedAt,
            duration_seconds: Math.round(durationSeconds),
            words_count: wordsCount,
            metrics: metrics,
            ai_diagnosis: aiAnalysis ?  {
                primary_diagnosis: aiAnalysis.primary_diagnosis,
                confidence:  aiAnalysis.confidence_score,
                predictions: aiAnalysis.predictions,
                model_version: aiAnalysis.model_version
            } : null,
            notes: generateNotes(gazePoints?. length || 0, metrics, aiAnalysis)
        };

        await supabase
            .from('session_reports')
            .upsert({
                session_id: session_id,
                report_json:  reportJson,
                ai_diagnosis: aiAnalysis ? aiAnalysis.predictions : null,
                generated_at: new Date().toISOString()
            });

        await supabase
            .from('sessions')
            .update({
                status: 'completed',
                ended_at: endedAt
            })
            .eq('id', session_id);

        console.log(`✅ Sesión ${session_id.slice(0, 8)}... finalizada con IA`);

        res.json({
            success: true,
            report: reportJson,
            redirect_url: `/report? session_id=${session_id}`
        });

    } catch (err) {
        console.error('Error en finalize-session:', err);
        res.status(500).json({ error: 'Error interno' });
    }
});

/**
 * GET /api/report/: id
 */
router.get('/report/:id', async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('session_reports')
            .select('*')
            .eq('session_id', id)
            .single();

        if (error || !data) {
            return res.status(404).json({ error: 'Reporte no encontrado' });
        }

        res.json({
            success: true,
            report: data. report_json,
            ai_diagnosis: data.ai_diagnosis,
            pdf_url: data.pdf_path
        });

    } catch (err) {
        res.status(500).json({ error: 'Error interno' });
    }
});

// ============================================
// Funciones auxiliares
// ============================================

function generateNotes(totalPoints, metrics, aiAnalysis) {
    const notes = [];

    if (totalPoints < 100) {
        notes.push('⚠️ Pocos datos de tracking recogidos.');
    }

    if (aiAnalysis) {
        notes.push(`🤖 Análisis de IA: ${aiAnalysis. primary_diagnosis} (${Math.round(aiAnalysis.confidence_score * 100)}% confianza)`);
    }

    notes.push('📋 Este es un análisis de cribado/educativo.  NO constituye diagnóstico médico.');
    notes.push('🏥 Para evaluación profesional, consulte con especialista.');

    return notes.join('\n');
}

module.exports = router;
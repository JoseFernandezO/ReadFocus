/**
 * ReadFocus MVP - Servidor Principal
 * Node v22 + Express + Pug
 *
 * IMPORTANTE: Este servidor maneja las keys de Supabase de forma segura
 * a través de variables de entorno.  NUNCA exponer SERVICE_ROLE_KEY al cliente.
 */

require('dotenv').config();

const express = require('express');
const path = require('path');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

// ===========================================
// Configuración de Middleware
// ===========================================

// Parsear JSON bodies
app.use(express.json({ limit: '10mb' }));

// Parsear URL-encoded bodies
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos desde /public
app.use(express. static(path.join(__dirname, '../../public')));

// Configurar Pug como motor de templates
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, '../../views'));

// ===========================================
// Rutas de Vistas (Server-Side Rendering)
// ===========================================

// Landing / Inicio
app.get('/', (req, res) => {
    res.render('index', {
        title: 'ReadFocus - Inicio',
        pageClass: 'landing'
    });
});

// Consentimiento
app.get('/consent', (req, res) => {
    const mode = req.query.mode || 'monitor';
    res.render('consent', {
        title: 'Consentimiento - ReadFocus',
        mode: mode,
        isDiagnostic: mode === 'diagnostic'
    });
});

// Permisos de cámara
app.get('/camera-permission', (req, res) => {
    const sessionId = req.query.session_id;
    const mode = req.query.mode || 'monitor';

    if (!sessionId) {
        return res.redirect('/');
    }

    res.render('camera-permission', {
        title: 'Permisos de Cámara - ReadFocus',
        sessionId:  sessionId,
        mode: mode,
        pageClass: 'camera-permission-page'
    });
});

// Calibración
app.get('/calibracion', (req, res) => {
    const sessionId = req.query.session_id;
    const mode = req.query.mode || 'monitor';
    res.render('calibracion', {
        title:  'Calibración - ReadFocus',
        sessionId: sessionId,
        mode: mode
    });
});

// Sesión de lectura (modo monitor)
app.get('/read', (req, res) => {
    const sessionId = req.query.session_id;
    const textId = req.query.text_id || 'default';
    res.render('read', {
        title: 'Sesión de Lectura - ReadFocus',
        sessionId: sessionId,
        textId: textId
    });
});

// Sesión diagnóstica
app.get('/diagnostic', (req, res) => {
    const sessionId = req.query.session_id;
    res.render('diagnostic', {
        title: 'Evaluación Diagnóstica - ReadFocus',
        sessionId: sessionId
    });
});

// Reporte
app.get('/report', (req, res) => {
    const sessionId = req.query.session_id;
    res.render('report', {
        title: 'Reporte - ReadFocus',
        sessionId:  sessionId
    });
});

// ===========================================
// Rutas API
// ===========================================
app.use('/api', apiRoutes);

// ===========================================
// Manejo de errores
// ===========================================
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        error: 'Error interno del servidor',
        message: process.env.NODE_ENV === 'development' ? err.message :  undefined
    });
});

// 404
app.use((req, res) => {
    res.status(404).render('index', {
        title: 'Página no encontrada',
        error: 'La página que buscas no existe'
    });
});

// ===========================================
// Iniciar servidor
// ===========================================
app. listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                    ReadFocus MVP                          ║
║                                                           ║
║  Servidor corriendo en:  http://localhost:${PORT}         ║
║  Node version: ${process.version}                         ║
║  Entorno: ${process.env.NODE_ENV || 'development'}        ║
║                                                           ║
║    ADVERTENCIA: RLS deshabilitado para MVP                ║
║  No usar en producción sin habilitar seguridad            ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
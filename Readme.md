# 👁️🤖 ReadFocus v2.0 - Plataforma de Detección de Neurodeficiencias con IA

Sistema avanzado de eye-tracking + inteligencia artificial para cribado de condiciones neurológicas.

---

## 🚀 Características Principales

### 🔬 Evaluaciones Diagnósticas

- **Detección de Parkinson:** Análisis de temblor y estabilidad de fijación
- **Cribado de TDAH:** Patrones de atención y control inhibitorio
- **Detección de Dislexia:** Análisis de patrones de lectura
- **Temblor Esencial:** Caracterización de oscilaciones oculares
- **Déficit Atencional Visual:** Evaluación de procesamiento visual

### 🤖 Inteligencia Artificial

- Modelo entrenado con **Teachable Machine** (TensorFlow.js)
- Análisis automático de heatmaps visuales
- Diagnóstico con nivel de confianza
- Predicciones secundarias
- Validación en tiempo real

### 📊 Reportes Profesionales

- Mapas de calor interactivos
- Métricas técnicas detalladas
- Diagnóstico de IA explicable
- Recomendaciones personalizadas
- Exportación PDF/JSON

### 🔒 Privacidad y Seguridad

- Permisos de cámara explícitos
- No se graba video ni rostros
- Solo coordenadas X,Y derivadas
- Consentimiento parental para menores
- Datos almacenados en Supabase (encriptado)

---

## 📋 Requisitos del Sistema

- **Node.js:** v22.0.0 o superior
- **Navegador:** Chrome, Firefox, Edge (con webcam)
- **Cámara:** 720p mínimo (1080p recomendado)
- **Conexión:** Internet estable
- **Cuenta Supabase:** Gratuita (https://supabase.com)

---

## 🛠️ Instalación Rápida

### 1. Clonar el Repositorio

```bash
git clone <url-repositorio>
cd readfocus
```

### 2. Instalar Dependencias

```bash
npm install
```

### 3. Configurar Supabase

Sigue las instrucciones en `docs/supabase_setup.md`:

1. Crea un proyecto en Supabase
2. Ejecuta el schema SQL (`sql/supabase_schema.sql`)
3. Crea el bucket de storage "reports"
4. Obtén tus credenciales

### 4. Configurar Variables de Entorno

Crea un archivo `.env` en la raíz:

```env
SUPABASE_URL=https://tu-proyecto.supabase. co
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-aqui
PORT=3000
NODE_ENV=development
```

⚠️ **NUNCA** subas el archivo `.env` a Git.

### 5. Entrenar el Modelo de IA

Sigue la guía completa en `docs/teachable-machine-setup.md`:

1. Prepara el dataset de imágenes
2. Entrena en Teachable Machine
3. Exporta el modelo
4. Integra en ReadFocus

### 6. Iniciar el Servidor

```bash
# Modo desarrollo (con auto-reload)
npm run dev

# Modo producción
npm start
```

Abre http://localhost:3000

---

## 📖 Uso de la Plataforma

### Flujo de Evaluación

1. **Inicio:** Selecciona "Modo Diagnóstico"
2. **Consentimiento:** Completa el formulario (incluye consentimiento parental si aplica)
3. **Permisos de Cámara:** Otorga acceso a la webcam
4. **Calibración:** Sigue los puntos en pantalla (3-5 puntos)
5. **Tests Diagnósticos:** Completa 5 pruebas diferentes (~5 minutos):
    - Test de Temblor (20s)
    - Seguimiento Suave (30s)
    - Sacadas Rápidas (25s)
    - Sacadas Anti-automáticas (20s)
    - Análisis de Lectura (40s)
6. **Procesamiento IA:** El sistema analiza automáticamente los heatmaps
7. **Reporte:** Visualiza resultados con diagnóstico de IA y recomendaciones

### Interpretación de Resultados

#### Niveles de Confianza

- **Alta (>75%):** Patrón fuertemente asociado con la condición
- **Media (50-75%):** Indicadores presentes, requiere validación
- **Baja (<50%):** Patrón poco claro o datos insuficientes

#### ⚠️ IMPORTANTE

**Este sistema es una herramienta de CRIBADO, NO un diagnóstico médico.**

- ✅ Útil para detección temprana
- ✅ Guía para derivación a especialistas
- ✅ Seguimiento de evolución
- ❌ NO reemplaza evaluación clínica
- ❌ NO debe usarse para auto-diagnóstico
- ❌ NO sustituye pruebas médicas estándar

---

## 🏥 Cuándo Consultar un Profesional

### Parkinson

- Neurólogo especialista en trastornos del movimiento
- Si confianza >60% + síntomas motores

### TDAH

- Psiquiatra o psicólogo clínico
- Si confianza >50% + dificultades atencionales

### Dislexia

- Psicopedagogo o logopeda
- Si confianza >60% + dificultades de lectura

### Temblor

- Neurólogo
- Si confianza >50% + temblor visible

---

## 🔧 Configuración Avanzada

### Personalizar Tests

Edita `data/diagnostic_tests.json`:

```json
{
  "id": "mi_test_personalizado",
  "name": "Nombre del Test",
  "duration_seconds": 30,
  "instructions": ["Instrucción 1", "Instrucción 2"],
  "analysis_targets": ["CONDICION"]
}
```

### Ajustar Modelo de IA

1. Recolecta más datos reales
2. Re-entrena en Teachable Machine
3. Exporta nueva versión
4. Actualiza URLs en `ai-model-handler.js`

### Configurar Umbrales

Edita `server/src/lib/aiAnalyzer.js`:

```javascript
const CONFIG = {
  CONFIDENCE_THRESHOLD_HIGH: 0.75,
  CONFIDENCE_THRESHOLD_MEDIUM: 0.50,
  // ... otros umbrales
};
```

---

## 📊 API Endpoints

### POST /api/create-session

Crea nueva sesión de evaluación.

**Request:**
```json
{
  "mode": "diagnostic",
  "child":  {"name": "Juan Pérez", "age": 35},
  "adult": {"name":  "María López", "email": "maria@email.com"},
  "consent": true
}
```

**Response:**
```json
{
  "success": true,
  "session_id": "uuid-aqui",
  "redirect_url": "/camera-permission? session_id=uuid&mode=diagnostic"
}
```

### POST /api/save-diagnostic-test

Guarda resultados de un test individual.

**Request:**
```json
{
  "session_id": "uuid",
  "test_type": "fixation_stability",
  "test_name": "Detección de Temblor",
  "duration_ms": 20000,
  "gaze_data": [...]
}
```

### POST /api/analyze-with-ai

Trigger análisis con IA.

**Request:**
```json
{
  "session_id": "uuid"
}
```

**Response:**
```json
{
  "success": true,
  "tests":  [... ],
  "message": "Tests listos para análisis"
}
```

### POST /api/save-ai-analysis

Guarda resultados del análisis de IA.

**Request:**
```json
{
  "session_id": "uuid",
  "predictions": [... ],
  "diagnosis": "PARKINSON",
  "confidence": 0.85
}
```

### GET /api/report/: session_id

Obtiene el reporte completo.

**Response:**
```json
{
  "success": true,
  "report": {... },
  "ai_diagnosis": {...}
}
```

---

## 🧪 Testing

### Modo DEV (Sin Supabase)

Edita `public/js/webgazer-client.js`:

```javascript
config:  {
  DEV_MODE: true,  // Cambiar a true
  ... 
}
```

Los datos se guardarán en `localStorage`.

### Probar IA en Consola

```javascript
// En DevTools Console (F12)
await AIModelHandler.loadModel();

const testHeatmap = {
  width: 1920,
  height: 1080,
  points: [{x: 500, y: 300, intensity: 0.8}],
  fixations: [{x: 500, y: 300, duration_ms: 300}]
};

const predictions = await AIModelHandler.predict(testHeatmap);
console.log(predictions);
```

---

## 📚 Documentación Adicional

- **Configuración de Supabase:** `docs/supabase_setup. md`
- **Setup de Teachable Machine:** `docs/teachable-machine-setup.md`
- **Notas sobre WebGazer:** `docs/webgazer_notes.md`
- **Tests Diagnósticos:** `data/diagnostic_tests.json`
- **Condiciones Neurológicas:** `data/neuro_conditions.json`

---

## 🤝 Contribuir

### Mejorar el Dataset

1. Recolecta sesiones con diagnósticos confirmados
2. Genera heatmaps
3. Etiqueta correctamente
4. Re-entrena el modelo
5. Comparte los resultados (si tienes permisos éticos)

### Reportar Bugs

Abre un issue con:
- Descripción del problema
- Pasos para reproducir
- Screenshots/logs
- Versión de Node y navegador

---

## ⚠️ Avisos Legales

### Disclaimer Médico

ReadFocus es una herramienta de **investigación y cribado educativo**.

- ❌ NO es un dispositivo médico certificado
- ❌ NO ha sido validado clínicamente a gran escala
- ❌ NO sustituye evaluación profesional
- ✅ Resultados deben ser interpretados por especialistas
- ✅ Diseñado para detección temprana y derivación

### Privacidad

- No guardamos video ni imágenes del rostro
- Solo almacenamos coordenadas X,Y derivadas
- Datos encriptados en Supabase
- Cumplimiento con consideraciones de privacidad

### Uso Responsable

Este sistema debe usarse:
- ✅ Como herramienta de cribado inicial
- ✅ Para investigación (con aprobación ética)
- ✅ Bajo supervisión de profesionales de salud

NO debe usarse:
- ❌ Para auto-diagnóstico sin supervisión
- ❌ Como única evidencia para tratamiento
- ❌ En reemplazo de pruebas clínicas estándar

---

## 📞 Soporte

- **Documentación:** Revisa la carpeta `docs/`
- **Issues:** Abre un ticket en GitHub
- **Email:** [tu-email@example.com]

---

## 📄 Licencia

ISC License

---

## 🎓 Créditos

- **WebGazer. js:** Brown University HCI Lab
- **Teachable Machine:** Google Creative Lab
- **TensorFlow.js:** Google Brain Team
- **Supabase:** Supabase Inc.

---

## 🔮 Roadmap Futuro

- [ ] Integración con MediaPipe Face Mesh (mejor tracking facial)
- [ ] Soporte para múltiples idiomas
- [ ] Dashboard para profesionales de salud
- [ ] Exportación a formatos médicos estándar (DICOM)
- [ ] Validación clínica multi-céntrica
- [ ] Aplicación móvil
- [ ] Integración con historias clínicas electrónicas

---

**Desarrollado con ❤️ para mejorar la detección temprana de condiciones neurológicas**

**Versión:** 2.0.0  
**Fecha:** 2024  
**Node:** v22+  
**Stack:** Express + Pug + WebGazer + TensorFlow. js + Supabase
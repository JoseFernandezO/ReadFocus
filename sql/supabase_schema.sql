-- ============================================
-- ReadFocus v2 - Schema con soporte para IA
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- Tabla:  sessions (actualizada)
-- ============================================
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mode VARCHAR(20) NOT NULL CHECK (mode IN ('monitor', 'diagnostic')),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),

    -- Info participante
    child_name VARCHAR(255) NOT NULL,
    child_age INTEGER CHECK (child_age >= 4 AND child_age <= 99),

    -- Consentimiento
    consent_by_adult BOOLEAN NOT NULL DEFAULT FALSE,
    consent_camera BOOLEAN NOT NULL DEFAULT FALSE,
    adult_name VARCHAR(255),
    adult_email VARCHAR(255),

    -- Metadata
    meta JSONB DEFAULT '{}',
    camera_permissions JSONB DEFAULT '{}',

    -- Timestamps
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    ended_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_mode ON sessions(mode);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at DESC);

-- ============================================
-- Tabla: gaze_points (sin cambios)
-- ============================================
CREATE TABLE IF NOT EXISTS gaze_points (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    timestamp_ms BIGINT NOT NULL,
    x INTEGER NOT NULL,
    y INTEGER NOT NULL,
    confidence DECIMAL(4,3) DEFAULT 0,
    line_index INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gaze_points_session_id ON gaze_points(session_id);
CREATE INDEX IF NOT EXISTS idx_gaze_points_session_timestamp ON gaze_points(session_id, timestamp_ms);

-- ============================================
-- Tabla: diagnostic_tests (NUEVA)
-- ============================================
CREATE TABLE IF NOT EXISTS diagnostic_tests (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    test_type VARCHAR(50) NOT NULL, -- 'tremor', 'pursuit', 'saccade', 'attention', 'reading'
    test_name VARCHAR(100) NOT NULL,

    -- Datos del test
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ended_at TIMESTAMP WITH TIME ZONE,
    duration_ms INTEGER,

    -- Resultados
    raw_data JSONB DEFAULT '{}',
    processed_metrics JSONB DEFAULT '{}',

    -- Heatmap del test
    heatmap_data JSONB DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diagnostic_tests_session ON diagnostic_tests(session_id);
CREATE INDEX IF NOT EXISTS idx_diagnostic_tests_type ON diagnostic_tests(test_type);

-- ============================================
-- Tabla: ai_analysis (NUEVA)
-- ============================================
CREATE TABLE IF NOT EXISTS ai_analysis (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,

    -- Modelo usado
    model_version VARCHAR(50) NOT NULL,
    model_type VARCHAR(50) NOT NULL, -- 'teachable_machine', 'custom'

    -- Input del modelo (heatmap procesado)
    input_data JSONB NOT NULL,

    -- Output del modelo
    predictions JSONB NOT NULL, -- Array de { condition:  string, confidence: float }
    primary_diagnosis VARCHAR(100),
    confidence_score DECIMAL(5,4),

    -- Metadata
    processing_time_ms INTEGER,
    model_metadata JSONB DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_analysis_session ON ai_analysis(session_id);
CREATE INDEX IF NOT EXISTS idx_ai_analysis_diagnosis ON ai_analysis(primary_diagnosis);

-- ============================================
-- Tabla: session_reports (actualizada)
-- ============================================
CREATE TABLE IF NOT EXISTS session_reports (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID UNIQUE NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,

    -- Reporte completo
    report_json JSONB NOT NULL,

    -- Diagnóstico de IA
    ai_diagnosis JSONB,

    -- PDF
    pdf_path TEXT,

    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_reports_session ON session_reports(session_id);

-- ============================================
-- Tabla: neuro_conditions (referencia)
-- ============================================
CREATE TABLE IF NOT EXISTS neuro_conditions (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL, -- 'movement', 'attention', 'learning', 'visual'
    description TEXT,
    typical_patterns JSONB DEFAULT '{}',
    severity_levels JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insertar condiciones de referencia
INSERT INTO neuro_conditions (code, name, category, description, typical_patterns) VALUES
('PARKINSON', 'Enfermedad de Parkinson', 'movement', 'Trastorno neurodegenerativo que afecta el movimiento', '{"tremor": true, "saccade_slowness": true, "fixation_instability": true}'),
('ADHD', 'Trastorno por Déficit de Atención e Hiperactividad', 'attention', 'Dificultad para mantener atención sostenida', '{"high_saccade_frequency": true, "short_fixations": true, "attention_variability": true}'),
('DYSLEXIA', 'Dislexia', 'learning', 'Dificultad específica del aprendizaje de la lectura', '{"excessive_regressions": true, "irregular_saccades": true, "long_fixations": true}'),
('TREMOR', 'Temblor Esencial', 'movement', 'Temblor involuntario', '{"gaze_instability": true, "high_frequency_oscillations": true}'),
('VISUAL_ATTN', 'Déficit de Atención Visual', 'visual', 'Dificultad para procesar información visual', '{"scattered_fixations": true, "low_attention_ratio": true}')
ON CONFLICT (code) DO NOTHING;

-- ============================================
-- Triggers
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_sessions_updated_at ON sessions;
CREATE TRIGGER update_sessions_updated_at
    BEFORE UPDATE ON sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_session_reports_updated_at ON session_reports;
CREATE TRIGGER update_session_reports_updated_at
    BEFORE UPDATE ON session_reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
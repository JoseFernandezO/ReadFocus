/**
 * ReadFocus MVP - Cliente Supabase (Server-Side)
 *
 * IMPORTANTE: Este archivo usa SERVICE_ROLE_KEY que SOLO debe usarse
 * en el servidor.  NUNCA exponer esta clave en el frontend.
 *
 * La SERVICE_ROLE_KEY bypasea Row Level Security (RLS) y tiene
 * acceso completo a la base de datos.
 */

const { createClient } = require('@supabase/supabase-js');

// Verificar que las variables de entorno estén configuradas
const supabaseUrl = process. env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
    console.error(`
╔═══════════════════════════════════════════════════════════════╗
║  ❌ ERROR: Variables de entorno de Supabase no configuradas   ║
║                                                               ║
║  Por favor, crea un archivo .env con:                         ║
║  - SUPABASE_URL=https://tu-proyecto.supabase.co              ║
║  - SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key             ║
║                                                               ║
║  Puedes obtener estas claves en:                              ║
║  https://supabase.com/dashboard/project/_/settings/api       ║
╚═══════════════════════════════════════════════════════════════╝
  `);

    // En desarrollo, permitir continuar para testing local
    if (process.env.NODE_ENV !== 'development') {
        process.exit(1);
    }
}

// Crear cliente Supabase con Service Role Key
// Este cliente tiene acceso completo y bypasea RLS
const supabase = createClient(
    supabaseUrl || 'http://localhost:54321', // fallback para dev
    supabaseServiceKey || 'dummy-key-for-dev',
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    }
);

/**
 * ¿Por qué SERVICE_ROLE_KEY solo en el servidor?
 *
 * 1. La SERVICE_ROLE_KEY bypasea todas las políticas de RLS (Row Level Security).
 *    Si se expone en el frontend, cualquiera podría acceder a TODOS los datos.
 *
 * 2. Las claves en el frontend son visibles en el código fuente del navegador,
 *    DevTools, y el tráfico de red.
 *
 * 3. El patrón correcto es:
 *    - Frontend: usa anon key (pública) + RLS para proteger datos
 *    - Backend: usa service_role key para operaciones administrativas
 *
 * 4. En este MVP, RLS está deshabilitado por simplicidad, pero en producción
 *    DEBES habilitar RLS y usar Auth de Supabase.
 */

module.exports = supabase;
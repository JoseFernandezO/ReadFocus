# Configuración de Supabase para ReadFocus MVP

## 1. Crear Proyecto en Supabase

1. Ve a [https://supabase.com](https://supabase.com) y crea una cuenta si no tienes
2. Click en "New Project"
3.  Selecciona tu organización
4. Ingresa:
    - **Name**: `readfocus` (o el nombre que prefieras)
    - **Database Password**: genera una contraseña segura (guárdala)
    - **Region**: selecciona la más cercana a tus usuarios
5. Click en "Create new project" y espera ~2 minutos

## 2.  Ejecutar el Schema SQL

1. En el dashboard de Supabase, ve a **SQL Editor** (menú lateral)
2. Click en **New Query**
3. Copia todo el contenido de `sql/supabase_schema. sql`
4. Pégalo en el editor
5. Click en **Run** (o Ctrl+Enter)
6. Verifica que no haya errores

### Verificar tablas creadas

Ejecuta esta query para confirmar:

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
```

Deberías ver:
- `diagnostic_indicators`
- `gaze_points`
- `session_events`
- `session_reports`
- `sessions`

## 3. Crear Bucket de Storage

1. Ve a **Storage** en el menú lateral
2. Click en **New Bucket**
3. Ingresa:
    - **Name**: `reports`
    - **Public bucket**: ✅ Activar (para acceso a PDFs)
4. Click en **Create bucket**

### Configurar políticas del bucket (opcional para MVP)

Para el MVP con RLS deshabilitado, el bucket público funciona.
En producción, configura políticas apropiadas.

## 4. Obtener las API Keys

1. Ve a **Settings** > **API** (menú lateral)
2.  Encontrarás:

### Project URL
```
https://[tu-proyecto-id].supabase.co
```
Copia este valor para `SUPABASE_URL`

### Service Role Key (secret)
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9... 
```
⚠️ **IMPORTANTE**: Esta es la clave secreta.  SOLO úsala en el servidor.
Copia este valor para `SUPABASE_SERVICE_ROLE_KEY`

### Anon Key (public)
Esta clave es pública y segura para el frontend (con RLS habilitado).
NO la necesitas para este MVP ya que todo pasa por el servidor.

## 5.  Configurar Variables de Entorno

Crea un archivo `.env` en la raíz del proyecto:

```env
SUPABASE_URL=https://tu-proyecto-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
PORT=3000
NODE_ENV=development
```

⚠️ **NUNCA** subas el archivo `.env` a Git. Ya está en `. gitignore`.

## 6. Deshabilitar RLS (Ya está deshabilitado por defecto)

Para este MVP, RLS está **deshabilitado** para simplificar el desarrollo.

### ¿Por qué RLS está deshabilitado?

- **Simplicidad**: No necesitas configurar políticas de seguridad
- **Desarrollo rápido**: Puedes iterar sin preocuparte por permisos
- **Service Role Key**: Al usar esta clave en el servidor, bypaseas RLS de todos modos

### ⚠️ Riesgos de no tener RLS

1. Si alguien obtiene tu `SERVICE_ROLE_KEY`, tiene acceso a TODOS los datos
2. No hay segregación de datos por usuario
3. No es adecuado para producción con datos sensibles

### Cómo habilitar RLS para producción

```sql
-- Habilitar RLS en cada tabla
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE gaze_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE diagnostic_indicators ENABLE ROW LEVEL SECURITY;

-- Ejemplo de política (requiere añadir user_id a las tablas)
CREATE POLICY "Service role has full access" ON sessions
  FOR ALL USING (true) WITH CHECK (true);
```

## 7. Probar la Conexión

Ejecuta el servidor:

```bash
npm run dev
```

Si ves el mensaje de inicio sin errores de Supabase, ¡está funcionando!

## Troubleshooting

### Error: "Invalid API key"
- Verifica que copiaste la `SERVICE_ROLE_KEY` completa (es muy larga)
- Asegúrate de que no hay espacios extra

### Error: "relation does not exist"
- Ejecuta el schema SQL de nuevo
- Verifica que estás en el proyecto correcto

### Error: "permission denied"
- RLS puede estar habilitado accidentalmente
- Ejecuta: `ALTER TABLE nombre_tabla DISABLE ROW LEVEL SECURITY;`

### Error de CORS
- Esto no debería pasar ya que todo va por el servidor
- Si usas el cliente directamente, configura los dominios permitidos en Supabase
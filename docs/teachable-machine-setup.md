# Configuración de Teachable Machine para ReadFocus

## 🤖 ¿Qué es Teachable Machine?

[Teachable Machine](https://teachablemachine.withgoogle. com/) es una herramienta de Google que permite entrenar modelos de machine learning sin programar. Es perfecta para este proyecto porque:

- ✅ No requiere conocimientos profundos de ML
- ✅ Funciona en el navegador
- ✅ Exporta modelos compatibles con TensorFlow. js
- ✅ Gratuita y fácil de usar

---

## 📊 PASO 1: Preparar el Dataset de Imágenes

### 1.1 Crear Heatmaps de Ejemplo

Necesitamos crear imágenes de heatmaps para cada condición.  Hay dos formas:

#### Opción A: Usar datos reales (Recomendado)

1. Ejecuta sesiones diagnósticas con personas que tengan diagnósticos confirmados
2. Genera los heatmaps desde los reportes
3. Captura screenshots o exporta como imágenes

#### Opción B: Generar sintéticamente (Para empezar)

Usa el siguiente script en Node.js:

```javascript
// generate-training-images.js
const { createCanvas } = require('canvas');
const fs = require('fs');

function generateHeatmap(condition, index) {
  const canvas = createCanvas(224, 224);
  const ctx = canvas.getContext('2d');
  
  // Fondo blanco
  ctx.fillStyle = '#FFFFFF';
  ctx. fillRect(0, 0, 224, 224);
  
  // Patrones según condición
  if (condition === 'Normal') {
    // Patrón ordenado, pocas fijaciones concentradas
    for (let i = 0; i < 20; i++) {
      const x = 30 + (i % 10) * 16;
      const y = 50 + Math.floor(i / 10) * 30;
      drawFixation(ctx, x, y, 12, 'blue');
    }
  } else if (condition === 'Parkinson') {
    // Fijaciones inestables, con temblor
    for (let i = 0; i < 25; i++) {
      const x = 112 + Math.random() * 40 - 20;
      const y = 112 + Math.random() * 40 - 20;
      // Añadir micro-sacadas
      for (let j = 0; j < 5; j++) {
        const offsetX = Math.random() * 10 - 5;
        const offsetY = Math.random() * 10 - 5;
        drawFixation(ctx, x + offsetX, y + offsetY, 3, 'red', 0.4);
      }
    }
  } else if (condition === 'ADHD') {
    // Muchas fijaciones dispersas, cortas
    for (let i = 0; i < 50; i++) {
      const x = Math.random() * 200 + 12;
      const y = Math. random() * 200 + 12;
      drawFixation(ctx, x, y, 5, 'orange', 0.6);
    }
  } else if (condition === 'Dyslexia') {
    // Patrón de lectura errático con muchas regresiones
    let y = 30;
    for (let line = 0; line < 6; line++) {
      // Forward
      for (let i = 0; i < 8; i++) {
        drawFixation(ctx, 20 + i * 20, y, 10, 'purple');
      }
      // Regresiones
      for (let i = 0; i < 3; i++) {
        const regX = 20 + Math.random() * 140;
        drawFixation(ctx, regX, y, 8, 'red');
      }
      y += 28;
    }
  } else if (condition === 'Tremor') {
    // Fijación central con oscilaciones
    const centerX = 112;
    const centerY = 112;
    for (let i = 0; i < 50; i++) {
      const angle = (i / 50) * Math.PI * 2 * 3; // 3 ciclos
      const radius = 15 + Math.sin(angle * 2) * 5;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      drawFixation(ctx, x, y, 4, 'red', 0.7);
    }
  } else if (condition === 'Visual_Attention_Deficit') {
    // Muy disperso, sin foco claro
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * 214 + 5;
      const y = Math. random() * 214 + 5;
      drawFixation(ctx, x, y, 3, 'gray', 0.4);
    }
  }
  
  // Guardar
  const buffer = canvas.toBuffer('image/png');
  fs.writeFileSync(`training_data/${condition}/${condition}_${index}.png`, buffer);
}

function drawFixation(ctx, x, y, radius, color, alpha = 0.8) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// Crear directorios
const conditions = ['Normal', 'Parkinson', 'ADHD', 'Dyslexia', 'Tremor', 'Visual_Attention_Deficit'];
conditions.forEach(cond => {
  if (!fs.existsSync(`training_data/${cond}`)) {
    fs.mkdirSync(`training_data/${cond}`, { recursive: true });
  }
});

// Generar 50 imágenes por condición
conditions.forEach(condition => {
  for (let i = 0; i < 50; i++) {
    generateHeatmap(condition, i);
    console.log(`Generado:  ${condition} ${i + 1}/50`);
  }
});

console.log('✅ Dataset generado! ');
```

Ejecuta:
```bash
npm install canvas
node generate-training-images.js
```

### 1.2 Estructura del Dataset

Deberías tener:
```
training_data/
├── Normal/               (50 imágenes)
├── Parkinson/           (50 imágenes)
├── ADHD/                (50 imágenes)
├── Dyslexia/            (50 imágenes)
├── Tremor/              (50 imágenes)
└── Visual_Attention_Deficit/  (50 imágenes)
```

**Mínimo recomendado:** 30-50 imágenes por clase
**Óptimo:** 100+ imágenes por clase

---

## 🎓 PASO 2: Entrenar el Modelo en Teachable Machine

### 2.1 Ir a Teachable Machine

1. Abre https://teachablemachine.withgoogle.com/
2. Click en **"Get Started"**
3. Selecciona **"Image Project"**
4. Selecciona **"Standard image model"**

### 2.2 Crear las Clases

Para cada condición:

1. Click en **"Add a class"** (o renombrar las existentes)
2. Nombra la clase exactamente como:
    - `Normal`
    - `Parkinson`
    - `ADHD`
    - `Dyslexia`
    - `Tremor`
    - `Visual_Attention_Deficit`

⚠️ **IMPORTANTE:** Los nombres deben coincidir exactamente con el código.

### 2.3 Subir Imágenes

Para cada clase:

1. Click en **"Upload"**
2. Selecciona todas las imágenes de esa carpeta
3. Click en **"Choose images from files"**
4. Espera a que se suban todas

### 2.4 Entrenar el Modelo

1. Click en **"Train Model"**
2. Configuración recomendada:
    - **Epochs:** 50 (más = mejor, pero más lento)
    - **Batch size:** 16
    - **Learning rate:** 0.001
3. Click en **"Train Model"** y espera (puede tardar 5-15 minutos)

### 2.5 Probar el Modelo

1. En la sección "Preview", prueba con imágenes de ejemplo
2. Verifica que las predicciones sean razonables
3. Si la precisión es < 70%, considera:
    - Añadir más imágenes
    - Reentrenar con más epochs
    - Revisar la calidad de las imágenes

---

## 💾 PASO 3: Exportar el Modelo

### 3.1 Exportar para Web

1. Click en **"Export Model"**
2. Selecciona la pestaña **"TensorFlow.js"**
3. Selecciona **"Upload (shareable link)"**
4. Click en **"Upload my model"**
5. Espera a que se suba (obtendrás un link)

### 3.2 Opción Alternativa: Descargar

Si prefieres hospearlo tú mismo:

1. Selecciona **"Download"**
2. Descarga el archivo `.zip`
3. Extrae los archivos:
    - `model.json`
    - `metadata.json`
    - `weights.bin`

---

## 🔗 PASO 4: Integrar en ReadFocus

### 4.1 Si usaste "Upload (shareable link)"

Copia el link que te dio Teachable Machine.  Se verá así:
```
https://teachablemachine.withgoogle.com/models/ABC123XYZ/
```

Edita `public/js/ai-model-handler.js`:

```javascript
const AIModelHandler = {
  // URLs del modelo
  modelURL: 'https://teachablemachine.withgoogle.com/models/ABC123XYZ/model.json',
  metadataURL: 'https://teachablemachine.withgoogle.com/models/ABC123XYZ/metadata.json',
  
  // ...  resto del código
```

### 4.2 Si descargaste el modelo

1. Crea la carpeta `public/models/` en tu proyecto
2. Copia los archivos descargados ahí:
   ```
   public/models/
   ├── model. json
   ├── metadata. json
   └── weights.bin
   ```

3. Edita `public/js/ai-model-handler.js`:

```javascript
const AIModelHandler = {
  // URLs locales
  modelURL: '/models/model.json',
  metadataURL: '/models/metadata.json',
  
  // ...  resto del código
```

---

## 🧪 PASO 5: Probar la Integración

### 5.1 Probar en Consola del Navegador

1. Inicia el servidor:  `npm run dev`
2. Abre http://localhost:3000
3. Abre DevTools (F12) → Console
4. Ejecuta:

```javascript
// Cargar modelo
await AIModelHandler.loadModel();

// Crear heatmap de prueba
const testHeatmap = {
  width: 1920,
  height: 1080,
  points: [
    {x: 500, y: 300, intensity: 0.8},
    {x: 520, y: 305, intensity: 0.7},
    {x: 510, y: 310, intensity:  0.9}
  ],
  fixations: [
    {x: 510, y: 305, duration_ms: 300}
  ]
};

// Hacer predicción
const predictions = await AIModelHandler.predict(testHeatmap);
console.log('Predicciones:', predictions);
```

Deberías ver algo como:
```javascript
[
  {className: "Normal", probability: 0.75, confidence: 0.75},
  {className: "ADHD", probability: 0.15, confidence: 0.15},
  {className: "Parkinson", probability: 0.05, confidence: 0.05},
  ... 
]
```

### 5.2 Probar Flujo Completo

1. Completa una evaluación diagnóstica
2. En el reporte, verifica que aparezca la sección "Análisis de Inteligencia Artificial"
3. Debe mostrar el diagnóstico predicho y su confianza

---

## 📈 PASO 6: Mejorar el Modelo (Iteración)

### 6.1 Recoger Datos Reales

Una vez que tengas sesiones reales:

1. Guarda los heatmaps generados
2. Si tienes confirmación médica del diagnóstico, añádelos al dataset
3. Reentrena el modelo con más datos

### 6.2 Re-entrenar

1. Vuelve a Teachable Machine
2. Añade las nuevas imágenes
3. Re-entrena con más epochs (100-200)
4. Exporta la nueva versión
5. Actualiza las URLs en el código

### 6.3 Validación

Idealmente, deberías validar el modelo con un dataset de prueba separado (20% de tus datos que NO usaste para entrenar).

---

## ⚠️ Limitaciones y Consideraciones

### Precisión Esperada

- **Dataset sintético:** 60-75% de precisión
- **Dataset real (50+ imágenes/clase):** 75-85%
- **Dataset real grande (200+ imágenes/clase):** 85-92%

### Factores que Afectan la Precisión

1. **Calidad de los datos:** Garbage in, garbage out
2. **Variabilidad:** Más diversidad de casos = mejor generalización
3. **Balance de clases:** Igual número de ejemplos por clase
4. **Condiciones superpuestas:** Algunas condiciones comparten síntomas

### ¿Qué hacer si la precisión es baja?

1. ✅ Añadir más imágenes de entrenamiento
2. ✅ Asegurar que las imágenes sean representativas
3. ✅ Aumentar epochs de entrenamiento
4. ✅ Usar data augmentation (rotar, voltear, cambiar brillo)
5. ✅ Validar con profesionales médicos

---

## 🔬 PASO 7: Validación Clínica (Crítico)

### 7.1 ¿Por qué es necesaria?

Un modelo de ML **NO es válido clínicamente** hasta que:

1. Sea validado con datos de pacientes reales con diagnósticos confirmados
2. Se calcule sensibilidad y especificidad en población independiente
3. Se publique o revise por pares médicos

### 7.2 Proceso de Validación

1. **Recoger casos confirmados:**
    - Parkinson:  Pacientes con diagnóstico neurológico
    - TDAH: Pacientes con evaluación psiquiátrica
    - Dislexia: Evaluación psicopedagógica

2. **Calcular métricas:**
   ```
   Sensibilidad = VP / (VP + FN)
   Especificidad = VN / (VN + FP)
   Precisión = (VP + VN) / Total
   ```

3. **Comparar con gold standard:**
    - ¿El modelo coincide con el diagnóstico médico?
    - ¿Cuál es la tasa de falsos positivos/negativos?

4. **Iterar:**
    - Ajustar umbrales de confianza
    - Mejorar el modelo con casos mal clasificados

---

## 📚 Recursos Adicionales

- [Teachable Machine Docs](https://teachablemachine.withgoogle.com/faq)
- [TensorFlow.js Guide](https://www.tensorflow.org/js/guide)
- [Eye Tracking Research Papers](https://scholar.google.com/scholar?q=eye+tracking+parkinson+diagnosis)

---

## 🆘 Troubleshooting

### Problema: "Model not found"

**Solución:** Verifica que las URLs en `ai-model-handler.js` sean correctas. Prueba abriendo la URL del modelo directamente en el navegador.

### Problema:  Predicciones siempre iguales

**Solución:** El modelo no está entrenado correctamente. Reentrena con más imágenes y más epochs.

### Problema: Error de CORS

**Solución:** Si hospedas el modelo localmente, asegúrate de que esté en la carpeta `public/` para que Express lo sirva.

### Problema: Modelo tarda mucho en cargar

**Solución:** Normal en la primera carga.  Considera implementar un loading screen o pre-cargar el modelo al inicio.

---

## ✅ Checklist Final

- [ ] Dataset creado (mínimo 30 imágenes/clase)
- [ ] Modelo entrenado en Teachable Machine
- [ ] Modelo exportado (link o descargado)
- [ ] URLs configuradas en `ai-model-handler.js`
- [ ] Probado en consola del navegador
- [ ] Flujo completo funciona (evaluación → reporte con IA)
- [ ] Disclaimers médicos presentes en la UI
- [ ] Documentación para actualizar el modelo

---

**🎉 ¡Listo!  Tu sistema ReadFocus ahora tiene capacidades de IA para análisis de patrones neurológicos.**

Recuerda:  Esto es una herramienta de **cribado**, NO un sustituto del diagnóstico médico profesional. 
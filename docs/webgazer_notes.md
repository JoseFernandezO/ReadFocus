# Notas sobre WebGazer. js

## ¿Qué es WebGazer?

[WebGazer.js](https://webgazer.cs.brown.edu/) es una biblioteca de eye-tracking en tiempo real que funciona en el navegador usando solo la webcam. Desarrollada por Brown University.

## Limitaciones Importantes

### Precisión
- **No es tan preciso** como eye-trackers dedicados (Tobii, EyeLink, etc.)
- Precisión típica: 100-200 píxeles de error
- Mejor para detección de zonas generales que puntos exactos

### Requisitos
- Buena iluminación (luz frontal, evitar contraluz)
- Cámara de calidad razonable (720p mínimo)
- Usuario relativamente quieto
- Calibración frecuente para mejores resultados

### Rendimiento
- Consume recursos de CPU/GPU
- Puede afectar el rendimiento en dispositivos antiguos
- Recomendado: procesador moderno, 8GB+ RAM

## Configuración en ReadFocus

### Algoritmo de regresión
```javascript
webgazer.setRegression('ridge');
```
Opciones:
- `ridge` - Ridge regression (recomendado, balance precisión/velocidad)
- `weightedRidge` - Más preciso pero más lento
- `threadedRidge` - Usa Web Workers (experimental)

### Modelo de detección facial
WebGazer usa TensorFlow.js con el modelo de detección facial.

## Calibración

### Por qué es importante
- WebGazer necesita aprender la relación entre posición de ojos y punto de mirada
- Cada persona tiene características faciales diferentes
- La posición relativa a la cámara afecta las predicciones

### Estrategia en ReadFocus
1. Mostramos 5 puntos en diferentes posiciones
2. Recogemos ~30 muestras por punto (~500ms)
3. Calculamos offset promedio entre predicción y objetivo
4. Aplicamos corrección simple (offset)

### Mejoras posibles
- Más puntos de calibración (9-13)
- Recalibración durante la sesión
- Validación post-calibración

## Procesamiento de Datos

### Suavizado
Usamos filtro exponencial simple:
```javascript
smoothX = alpha * currentX + (1 - alpha) * previousX
```
- `alpha = 0.3` (valor bajo = más suave, más lag)

### Detección de fijaciones (I-DT)
- Identificación por umbral de dispersión
- Umbral: 50px
- Duración mínima: 120ms

## Privacidad

### Lo que WebGazer procesa
- Video de la cámara en tiempo real
- Modelo de la cara (landmarks)
- Posición de los ojos

### Lo que ReadFocus almacena
- ✅ Coordenadas X, Y derivadas
- ✅ Timestamps
- ✅ Confianza de predicción
- ❌ NO almacenamos video
- ❌ NO almacenamos imágenes del rostro
- ❌ NO enviamos datos a terceros

## Referencias

- [WebGazer Paper](https://webgazer.cs.brown.edu/webgazer.pdf)
- [GitHub Repository](https://github.com/brownhci/WebGazer)
- [API Documentation](https://webgazer. cs.brown.edu/#documentation)

## Alternativas

Si necesitas mayor precisión:
- **Tobii Eye Tracker** - Hardware dedicado, muy preciso
- **Pupil Labs** - Open source, hardware asequible
- **GazeRecorder** - Servicio cloud de eye-tracking
- **RealEye** - Similar, basado en webcam pero con procesamiento cloud
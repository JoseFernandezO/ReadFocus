/**
 * Generador de Dataset Sintético para ReadFocus
 * Crea imágenes de heatmaps simulados para entrenar Teachable Machine
 */

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

// ===========================================
// Configuración
// ===========================================

const CONFIG = {
    IMAGE_SIZE: 224, // Teachable Machine usa 224x224
    IMAGES_PER_CLASS: 60, // Número de imágenes a generar por condición
    OUTPUT_DIR: 'training_data'
};

const CONDITIONS = [
    'Normal',
    'Parkinson',
    'ADHD',
    'Dyslexia',
    'Tremor',
    'Visual_Attention_Deficit'
];

// ===========================================
// Funciones de Dibujo
// ===========================================

/**
 * Dibuja una fijación (punto de mirada)
 */
function drawFixation(ctx, x, y, radius, color, alpha = 0.8) {
    // Crear gradiente radial
    const gradient = ctx. createRadialGradient(x, y, 0, x, y, radius * 2);

    // Convertir color a RGB si es necesario
    let rgbColor = color;
    if (color === 'blue') rgbColor = '0, 123, 255';
    else if (color === 'red') rgbColor = '220, 53, 69';
    else if (color === 'orange') rgbColor = '255, 193, 7';
    else if (color === 'purple') rgbColor = '111, 66, 193';
    else if (color === 'green') rgbColor = '40, 167, 69';
    else if (color === 'gray') rgbColor = '108, 117, 125';

    gradient.addColorStop(0, `rgba(${rgbColor}, ${alpha})`);
    gradient.addColorStop(0.5, `rgba(${rgbColor}, ${alpha * 0.5})`);
    gradient.addColorStop(1, `rgba(${rgbColor}, 0)`);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = gradient;
    ctx. beginPath();
    ctx.arc(x, y, radius * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

/**
 * Dibuja una línea de conexión entre puntos
 */
function drawConnection(ctx, x1, y1, x2, y2, color, alpha = 0.3) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
}

// ===========================================
// Generadores de Patrones por Condición
// ===========================================

/**
 * Patrón NORMAL:  Lectura ordenada, pocas regresiones
 */
function generateNormalPattern(canvas, index) {
    const ctx = canvas.getContext('2d');
    const size = CONFIG.IMAGE_SIZE;

    // Fondo blanco
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Simular lectura línea por línea
    const numLines = 6;
    const lineHeight = 30;
    const startY = 30;

    for (let line = 0; line < numLines; line++) {
        const y = startY + line * lineHeight;
        const numFixations = 8 + Math.floor(Math.random() * 4);

        for (let i = 0; i < numFixations; i++) {
            const x = 20 + (i * (size - 40) / numFixations) + (Math.random() - 0.5) * 10;
            const fixY = y + (Math.random() - 0.5) * 8;
            const radius = 6 + Math.random() * 3;

            drawFixation(ctx, x, fixY, radius, 'blue', 0.7);
        }
    }

    // Algunas regresiones mínimas (10-15%)
    const numRegressions = Math.floor(Math.random() * 3);
    for (let i = 0; i < numRegressions; i++) {
        const line = Math.floor(Math.random() * numLines);
        const y = startY + line * lineHeight;
        const x = 20 + Math.random() * 100;
        drawFixation(ctx, x, y, 5, 'green', 0.5);
    }
}

/**
 * Patrón PARKINSON: Temblor en fijaciones, sacadas lentas
 */
function generateParkinsonPattern(canvas, index) {
    const ctx = canvas. getContext('2d');
    const size = CONFIG.IMAGE_SIZE;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Fijación central con temblor
    const centerX = size / 2;
    const centerY = size / 2;

    // Temblor de 4-6 Hz (múltiples micro-sacadas)
    const numTremorPoints = 40 + Math.floor(Math.random() * 20);

    for (let i = 0; i < numTremorPoints; i++) {
        // Dispersión aumentada por temblor
        const angle = (i / numTremorPoints) * Math.PI * 2 * 2; // 2 ciclos
        const tremorRadius = 12 + Math.sin(angle * 3) * 5;
        const x = centerX + Math.cos(angle) * tremorRadius + (Math.random() - 0.5) * 8;
        const y = centerY + Math.sin(angle) * tremorRadius + (Math.random() - 0.5) * 8;

        drawFixation(ctx, x, y, 3, 'red', 0.5 + Math.random() * 0.3);
    }

    // Sacadas hipométricas (cortas, múltiples para llegar al objetivo)
    const numSaccades = 5 + Math.floor(Math. random() * 3);
    let currentX = 50;
    let currentY = 50;

    for (let i = 0; i < numSaccades; i++) {
        const targetX = 50 + Math.random() * 120;
        const targetY = 50 + Math.random() * 120;

        // Múltiples sacadas pequeñas para llegar
        const steps = 3 + Math.floor(Math.random() * 3);
        for (let step = 0; step < steps; step++) {
            const interpX = currentX + (targetX - currentX) * (step / steps);
            const interpY = currentY + (targetY - currentY) * (step / steps);
            drawFixation(ctx, interpX, interpY, 4, 'orange', 0.6);
        }

        currentX = targetX;
        currentY = targetY;
    }
}

/**
 * Patrón ADHD:  Muchas sacadas, fijaciones breves, disperso
 */
function generateADHDPattern(canvas, index) {
    const ctx = canvas. getContext('2d');
    const size = CONFIG.IMAGE_SIZE;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Muchísimas fijaciones cortas por toda la pantalla
    const numFixations = 60 + Math.floor(Math. random() * 30);

    for (let i = 0; i < numFixations; i++) {
        const x = 15 + Math.random() * (size - 30);
        const y = 15 + Math. random() * (size - 30);
        const radius = 2 + Math.random() * 3; // Fijaciones pequeñas

        drawFixation(ctx, x, y, radius, 'orange', 0.5 + Math.random() * 0.3);
    }

    // Patrón de escaneo errático (conectar algunos puntos)
    const numConnections = 10;
    for (let i = 0; i < numConnections; i++) {
        const x1 = 20 + Math.random() * (size - 40);
        const y1 = 20 + Math.random() * (size - 40);
        const x2 = 20 + Math.random() * (size - 40);
        const y2 = 20 + Math.random() * (size - 40);

        drawConnection(ctx, x1, y1, x2, y2, '#FFA500', 0.2);
    }

    // Algunos clusters de atención breve
    const numClusters = 3;
    for (let c = 0; c < numClusters; c++) {
        const clusterX = 30 + Math.random() * (size - 60);
        const clusterY = 30 + Math.random() * (size - 60);

        for (let i = 0; i < 8; i++) {
            const x = clusterX + (Math.random() - 0.5) * 25;
            const y = clusterY + (Math.random() - 0.5) * 25;
            drawFixation(ctx, x, y, 4, 'red', 0.7);
        }
    }
}

/**
 * Patrón DYSLEXIA:  Muchas regresiones, fijaciones largas
 */
function generateDyslexiaPattern(canvas, index) {
    const ctx = canvas.getContext('2d');
    const size = CONFIG.IMAGE_SIZE;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Simular lectura con muchas regresiones
    const numLines = 6;
    const lineHeight = 32;
    const startY = 25;

    for (let line = 0; line < numLines; line++) {
        const y = startY + line * lineHeight;
        const numFixations = 10 + Math.floor(Math. random() * 5);

        // Forward pass (lectura)
        for (let i = 0; i < numFixations; i++) {
            const x = 15 + (i * (size - 30) / numFixations);
            const fixY = y + (Math.random() - 0.5) * 10;
            const radius = 7 + Math.random() * 4; // Fijaciones más largas

            drawFixation(ctx, x, fixY, radius, 'purple', 0.7);
        }

        // Regresiones (30-40% de las fijaciones)
        const numRegressions = Math.floor(numFixations * (0.3 + Math.random() * 0.2));
        for (let i = 0; i < numRegressions; i++) {
            const regX = 15 + Math.random() * (size - 60);
            const regY = y + (Math.random() - 0.5) * 12;
            drawFixation(ctx, regX, regY, 6, 'red', 0.8);

            // Línea de regresión
            const nextX = regX + 20 + Math.random() * 30;
            drawConnection(ctx, regX, regY, nextX, regY, '#DC3545', 0.4);
        }
    }

    // Saltos de línea erráticos
    for (let i = 0; i < 3; i++) {
        const line1 = Math.floor(Math. random() * numLines);
        const line2 = Math.floor(Math.random() * numLines);
        const y1 = startY + line1 * lineHeight;
        const y2 = startY + line2 * lineHeight;
        const x = 20 + Math.random() * 60;

        drawConnection(ctx, x, y1, x + 10, y2, '#6F42C1', 0.3);
    }
}

/**
 * Patrón TREMOR: Oscilaciones de alta frecuencia
 */
function generateTremorPattern(canvas, index) {
    const ctx = canvas.getContext('2d');
    const size = CONFIG.IMAGE_SIZE;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Fijación central con temblor pronunciado
    const centerX = size / 2;
    const centerY = size / 2;

    // Temblor de 6-10 Hz (más rápido que Parkinson)
    const frequency = 6 + Math.random() * 4;
    const numPoints = 80 + Math.floor(Math. random() * 40);

    for (let i = 0; i < numPoints; i++) {
        const t = i / numPoints;
        const angle = t * Math.PI * 2 * frequency;

        // Amplitud variable
        const amplitude = 10 + Math.sin(t * Math.PI * 2) * 5;

        const x = centerX + Math.cos(angle) * amplitude;
        const y = centerY + Math. sin(angle) * amplitude;

        drawFixation(ctx, x, y, 2.5, 'red', 0.6);
    }

    // Añadir algunos picos de mayor amplitud
    for (let i = 0; i < 10; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 20 + Math.random() * 10;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;

        drawFixation(ctx, x, y, 4, 'orange', 0.7);
    }
}

/**
 * Patrón VISUAL ATTENTION DEFICIT: Muy disperso, sin foco
 */
function generateVisualAttentionPattern(canvas, index) {
    const ctx = canvas.getContext('2d');
    const size = CONFIG.IMAGE_SIZE;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    // Fijaciones completamente aleatorias
    const numFixations = 70 + Math.floor(Math. random() * 30);

    for (let i = 0; i < numFixations; i++) {
        const x = 10 + Math.random() * (size - 20);
        const y = 10 + Math. random() * (size - 20);
        const radius = 2 + Math.random() * 2;

        // Color más gris/apagado (baja confianza)
        drawFixation(ctx, x, y, radius, 'gray', 0.3 + Math.random() * 0.3);
    }

    // Sin patrón claro, todo disperso
    // Algunas líneas conectando puntos aleatorios
    for (let i = 0; i < 15; i++) {
        const x1 = Math.random() * size;
        const y1 = Math.random() * size;
        const x2 = Math. random() * size;
        const y2 = Math.random() * size;

        drawConnection(ctx, x1, y1, x2, y2, '#6C757D', 0.15);
    }
}

// ===========================================
// Generador Principal
// ===========================================

/**
 * Genera una imagen para una condición específica
 */
function generateImage(condition, index) {
    const canvas = createCanvas(CONFIG.IMAGE_SIZE, CONFIG.IMAGE_SIZE);

    // Llamar al generador específico según la condición
    switch(condition) {
        case 'Normal':
            generateNormalPattern(canvas, index);
            break;
        case 'Parkinson':
            generateParkinsonPattern(canvas, index);
            break;
        case 'ADHD':
            generateADHDPattern(canvas, index);
            break;
        case 'Dyslexia':
            generateDyslexiaPattern(canvas, index);
            break;
        case 'Tremor':
            generateTremorPattern(canvas, index);
            break;
        case 'Visual_Attention_Deficit':
            generateVisualAttentionPattern(canvas, index);
            break;
        default:
            console.error('Condición desconocida:', condition);
    }

    return canvas;
}

/**
 * Guarda el canvas como imagen PNG
 */
function saveImage(canvas, condition, index) {
    const outputPath = path.join(CONFIG.OUTPUT_DIR, condition, `${condition}_${index. toString().padStart(3, '0')}.png`);
    const buffer = canvas.toBuffer('image/png');
    fs.writeFileSync(outputPath, buffer);
}

/**
 * Crea las carpetas necesarias
 */
function setupDirectories() {
    // Crear carpeta principal
    if (!fs.existsSync(CONFIG.OUTPUT_DIR)) {
        fs.mkdirSync(CONFIG.OUTPUT_DIR);
        console.log(`✅ Carpeta creada: ${CONFIG.OUTPUT_DIR}/`);
    }

    // Crear subcarpetas para cada condición
    CONDITIONS.forEach(condition => {
        const conditionPath = path.join(CONFIG.OUTPUT_DIR, condition);
        if (!fs.existsSync(conditionPath)) {
            fs.mkdirSync(conditionPath);
            console.log(`✅ Carpeta creada: ${conditionPath}/`);
        }
    });
}

/**
 * Función principal
 */
function main() {
    console.log('🎨 ========================================');
    console.log('   Generador de Dataset Sintético');
    console.log('   ReadFocus - Teachable Machine');
    console.log('========================================\n');

    console.log(`📊 Configuración:`);
    console.log(`   - Tamaño de imagen: ${CONFIG.IMAGE_SIZE}x${CONFIG.IMAGE_SIZE}`);
    console.log(`   - Imágenes por clase: ${CONFIG.IMAGES_PER_CLASS}`);
    console.log(`   - Total de imágenes: ${CONFIG. IMAGES_PER_CLASS * CONDITIONS.length}`);
    console.log(`   - Condiciones: ${CONDITIONS.length}`);
    console.log('');

    // Crear directorios
    console.log('📁 Creando estructura de carpetas...');
    setupDirectories();
    console.log('');

    // Generar imágenes
    console.log('🖼️  Generando imágenes...\n');

    let totalGenerated = 0;

    CONDITIONS.forEach(condition => {
        console.log(`   Generando:  ${condition}`);

        for (let i = 0; i < CONFIG.IMAGES_PER_CLASS; i++) {
            const canvas = generateImage(condition, i);
            saveImage(canvas, condition, i);
            totalGenerated++;

            // Mostrar progreso cada 10 imágenes
            if ((i + 1) % 10 === 0) {
                process.stdout.write(`      ${i + 1}/${CONFIG.IMAGES_PER_CLASS}.. .\r`);
            }
        }

        console. log(`      ✅ ${CONFIG.IMAGES_PER_CLASS} imágenes generadas\n`);
    });

    console.log('========================================');
    console.log(`🎉 ¡Completado! `);
    console.log(`   Total generado: ${totalGenerated} imágenes`);
    console.log(`   Ubicación: . /${CONFIG.OUTPUT_DIR}/`);
    console.log('========================================\n');
    console.log('📝 Próximos pasos:');
    console.log('   1. Ve a https://teachablemachine.withgoogle.com/');
    console.log('   2. Crea un "Image Project"');
    console.log('   3. Sube las imágenes de cada carpeta');
    console.log('   4. Entrena el modelo');
    console.log('   5. Exporta y configura en ReadFocus\n');
}

// Ejecutar
main();
document.addEventListener('DOMContentLoaded', () => {
    // --- ESTADOS GLOBALES ---
    let isRunning = false;
    let currentSpeed = 0;
    let pressure = 0;
    let flow = 0;
    let isAutoPilot = false;

    const TARGET_FLOW = 600; // Objetivo de caudal (bbl/h)
    const MAX_SAFE_PRESSURE = 120; // Presión límite segura (PSI)

    const dom = {
        log: document.getElementById('log'),
        oilFlow: document.getElementById('oilFlow'),
        pumpUnit: document.getElementById('pumpUnit'),
        statusLight: document.getElementById('statusLight'),
        statusText: document.getElementById('statusText'),
        speedVal: document.getElementById('speedVal'),
        pressVal: document.getElementById('pressVal'),
        flowVal: document.getElementById('flowVal'),
        speedRange: document.getElementById('speedRange'),
        aiReasoning: document.getElementById('aiReasoning'),
        aiSuggestedSpeed: document.getElementById('aiSuggestedSpeed'),
        autoBtn: document.getElementById('autoBtn'),
        modelStatus: document.getElementById('modelStatus'),
        orchStatus: document.getElementById('orchStatus'),
        motorTool: document.getElementById('motorTool'),
        compModel: document.getElementById('comp-model'),
        compOrch: document.getElementById('comp-orchestrator'),
        compMotor: document.getElementById('comp-motor'),
        pressSuctionVal: document.getElementById('pressSuctionVal'),
        tempProcesoVal: document.getElementById('tempProcesoVal'),
        pumpRpmDisplay: document.getElementById('pumpRpmDisplay'),
        pumpAmpsDisplay: document.getElementById('pumpAmpsDisplay'),
        pumpTempDisplay: document.getElementById('pumpTempDisplay'),
        kpiEficiencia: document.getElementById('kpiEficiencia'),
        kpiCostobbl: document.getElementById('kpiCostobbl')
    };

    // --- CLASE DEL AGENTE IA ---
    class AIAgent {
        constructor() {
            this.lastSuggestion = 0;
        }

        analyze(speed, press, flow) {
            if (!isRunning) {
                this.clearUIEffects();
                return { reasoning: "Esperando activación del sistema...", suggest: "--" };
            }

            let reasoning = "";
            let suggest = speed;
            
            // --- SIMULACIÓN DEL FLUJO DE INTERACCIÓN (LÁMINA 3E) ---
            // Paso 1: El Orquestador despierta al detectar telemetría vía MQTT
            this.setLayerState('orch', 'processing', 'Analizando MQTT', true);
            this.setLayerState('model', 'idle', 'En espera', false);
            this.setLayerState('motor', 'idle', 'Inactivo', false);

            if (press > MAX_SAFE_PRESSURE) {
                // Paso 2: Orquestador invoca la herramienta de lectura del PLC
                this.setLayerState('motor', 'executing', 'API_PLC_READ', true);
                
                // Paso 3: El Modelo evalúa críticamente las fronteras operativas
                this.setLayerState('model', 'thinking', 'Razonando límites', true);
                reasoning = "[ORQUESTADOR] Alerta de sobrepresión detectada en Línea CP-01. [MODELO] Razonamiento: Viscosidad crítica del crudo pesado por baja temperatura. Acción: Reducir velocidad de bombeo inmediatamente para mitigar riesgo de rotura estructural.";
                suggest = Math.max(0, speed - 300);
                
                this.setLayerState('motor', 'processing', 'Ajustando SetPoint', true);
            } 
            else if (flow < TARGET_FLOW) {
                // Interacción para optimización ordinaria (Eficiencia)
                this.setLayerState('model', 'thinking', 'Calculando Ajuste', true);
                this.setLayerState('motor', 'executing', 'Simulador_Fluidos_RAG', true);
                
                reasoning = "[MODELO] Caudal por debajo de la meta de exportación (600 bbl/h). [ORQUESTADOR] Consultando curva de eficiencia en manual técnico vía RAG. Recomendación: Incrementar RPM óptimas manteniendo balance de presión segura.";
                suggest = Math.min(1800, speed + 150);
            } 
            else {
                // Operación estable
                this.setLayerState('model', 'idle', 'Estable', false);
                this.setLayerState('orch', 'idle', 'Monitoreando', false);
                this.setLayerState('motor', 'idle', 'Ninguna', false);
                reasoning = "[SISTEMA] Estación operando en punto de equilibrio óptimo. Seguridad y transferencia de custodia garantizadas bajo normativas API.";
                suggest = speed;
            }

            this.lastSuggestion = suggest;
            return { reasoning: reasoning, suggest: suggest };
        }

        // Métodos auxiliares para actualizar efectos visuales de capas de ingeniería
        setLayerState(layer, statusClass, text, isActive) {
            if (layer === 'model') {
                dom.modelStatus.className = 'status-' + statusClass;
                dom.modelStatus.innerText = text;
                if(isActive) dom.compModel.classList.add('component-active-brain');
                else dom.compModel.classList.remove('component-active-brain');
            }
            if (layer === 'orch') {
                dom.orchStatus.className = 'status-' + statusClass;
                dom.orchStatus.innerText = text;
                if(isActive) dom.compOrch.classList.add('component-active-orch');
                else dom.compOrch.classList.remove('component-active-orch');
            }
            if (layer === 'motor') {
                dom.motorTool.className = 'status-' + statusClass;
                dom.motorTool.innerText = text;
                if(isActive) dom.compMotor.classList.add('component-active-tool');
                else dom.compMotor.classList.remove('component-active-tool');
            }
        }

        clearUIEffects() {
            if(dom.compModel) {
                dom.compModel.classList.remove('component-active-brain');
                dom.compOrch.classList.remove('component-active-orch');
                dom.compMotor.classList.remove('component-active-tool');
                dom.modelStatus.innerText = "En espera";
                dom.orchStatus.innerText = "Inactivo";
                dom.motorTool.innerText = "Ninguna";
            }
        }
    }

    const agent = new AIAgent();

    // --- FUNCIONES DE CONTROL ---

    function addLog(message, type = "SISTEMA") {
        const now = new Date();
        const time = now.getHours().toString().padStart(2, '0') + ":" +
                     now.getMinutes().toString().padStart(2, '0') + ":" +
                     now.getSeconds().toString().padStart(2, '0');
        dom.log.innerHTML += `[${time}] [${type}] ${message}<br>`;
        dom.log.scrollTop = dom.log.scrollHeight;
    }

    window.startPump = function() {
        if (!isRunning) {
            isRunning = true;
            dom.statusLight.className = 'status-indicator status-on';
            dom.statusText.innerText = 'SISTEMA OPERATIVO';
            dom.pumpUnit.classList.add('pump-active');
            addLog("Encendiendo bomba...");
            updateSpeed(40);
        }
    };

    window.stopPump = function() {
        isRunning = false;
        isAutoPilot = false;
        currentSpeed = 0;
        dom.speedRange.value = 0;
        dom.speedVal.innerText = "0";
        dom.statusLight.className = 'status-indicator status-off';
        dom.statusText.innerText = 'SISTEMA APAGADO';
        dom.pumpUnit.classList.remove('pump-active');
        dom.oilFlow.style.width = "0%";
        dom.autoBtn.classList.remove('active');
        dom.autoBtn.innerText = "MODO AUTÓNOMO: OFF";
        addLog("Parada de emergencia ejecutada.");
    };

    window.updateSpeed = function(val) {
        if (!isRunning && val > 0) {
            dom.speedRange.value = 0;
            return;
        }
        currentSpeed = parseInt(val);
        dom.speedVal.innerText = currentSpeed;
    };

    window.toggleAutoPilot = function() {
        if (!isRunning) {
            addLog("Error: Encienda la bomba antes de activar el Modo Autónomo.", "IA");
            return;
        }
        isAutoPilot = !isAutoPilot;
        dom.autoBtn.classList.toggle('active');
        dom.autoBtn.innerText = isAutoPilot ? "MODO AUTÓNOMO: ON" : "MODO AUTÓNOMO: OFF";
        addLog(isAutoPilot ? "Control cedido al Agente IA." : "Control devuelto al operador.", "IA");
    };

    // --- BUCLE DE SIMULACIÓN ---
    function simulationLoop() {
        if (isRunning) {
            // 1. Simular Física
            let noise = (Math.random() - 0.5) * 2;
            pressure = (currentSpeed * 1.4) + noise;
            flow = (currentSpeed * 12.1) + (noise * 10);

            // 2. El Agente IA analiza la situación
            const analysis = agent.analyze(currentSpeed, pressure, flow);

            // Actualizar Panel de IA
            dom.aiReasoning.innerText = analysis.reasoning;
            dom.aiSuggestedSpeed.innerText = analysis.suggest;

            // 3. Ejecutar Acción si el Modo Autónomo está activo
            if (isAutoPilot) {
                // El agente ajusta el slider suavemente
                let target = analysis.suggest;
                // Interpolación simple para que el movimiento no sea brusco
                currentSpeed += (target - currentSpeed) * 0.1;

                dom.speedRange.value = Math.round(currentSpeed);
                dom.speedVal.innerText = Math.round(currentSpeed);
            }

            // 4. Actualizar UI Telemetría
            dom.pressVal.innerText = pressure.toFixed(1);
            dom.flowVal.innerText = flow.toFixed(1);

            dom.oilFlow.style.width = (currentSpeed > 0) ? "100%" : "0%";
            dom.oilFlow.style.transition = `width ${2 / (currentSpeed / 10 || 1)}s linear`;

            // Simulación del comportamiento dinámico del crudo pesado (<30° API)
            // Al aumentar la velocidad, la fricción genera pequeños cambios térmicos
            let baseTemp = 45.0; // °C de entrada del pozo
            let thermalEffect = (currentSpeed / 1800) * 3.2; 
            let currentTemp = baseTemp - (pressure * 0.05) + thermalEffect;
            
            // Cálculo simulado de corriente del motor (VFD) basado en la carga/presión
            let currentAmps = (currentSpeed / 1800) * 45 + (pressure * 0.2);
            let bearingTemp = 42.5 + (currentSpeed / 100) * 1.1;

            // Cálculo de KPIs de Eficiencia Energética (Criterios FERC / Reportes de Riesgo)
            let eficiencia = 0;
            if (currentSpeed > 0) {
                // La eficiencia máxima se alcanza cerca del punto de diseño de la bomba (1500 RPM)
                eficiencia = 88 - Math.abs(1500 - currentSpeed) * 0.04;
                eficiencia = Math.max(10, Math.min(eficiencia, 92));
            }
            
            // Costo por barril: Relación directa de potencia consumida frente al caudal real
            let costoBarril = 0;
            if (flow > 0) {
                costoBarril = (currentAmps * 480 * 1.73 * 0.85 / 1000) / (flow / 10);
            }

            // --- ACTUALIZACIÓN DE PANTALLA EN TIEMPO REAL ---
            dom.pumpRpmDisplay.innerText = Math.round(currentSpeed);
            dom.pumpAmpsDisplay.innerText = currentAmps.toFixed(1);
            dom.pumpTempDisplay.innerText = bearingTemp.toFixed(1);
            
            dom.pressSuctionVal.innerText = (25.0 - (currentSpeed * 0.005)).toFixed(1); // Caída de presión en succión
            dom.tempProcesoVal.innerText = currentTemp.toFixed(1);
            
            dom.kpiEficiencia.innerText = Math.round(eficiencia) + "%";
            dom.kpiCostobbl.innerText = "$" + costoBarril.toFixed(2) + " / bbl";

            if (pressure > 130) {
                dom.statusLight.className = 'status-indicator status-warn';
                dom.statusText.innerText = 'ALERTA: SOBREPRESIÓN';
            } else if (pressure > MAX_SAFE_PRESSURE) {
                dom.statusLight.className = 'status-indicator status-warn';
                dom.statusText.innerText = 'ADVERTENCIA: LÍMITE';
            } else {
                dom.statusLight.className = 'status-indicator status-on';
                dom.statusText.innerText = 'SISTEMA OPERATIVO';
            }

        } else {
            dom.pressVal.innerText = "0";
            dom.flowVal.innerText = "0";
            dom.oilFlow.style.width = "0%";
            dom.aiReasoning.innerText = "Esperando activación del sistema...";
            dom.aiSuggestedSpeed.innerText = "--";
            agent.clearUIEffects();

            // Valores de planta en reposo
            dom.pumpRpmDisplay.innerText = "0";
            dom.pumpAmpsDisplay.innerText = "0.0";
            dom.pressSuctionVal.innerText = "25.0";
            dom.tempProcesoVal.innerText = "45.0";
            dom.kpiEficiencia.innerText = "0%";
            dom.kpiCostobbl.innerText = "$0.00 / bbl";
        }
    }

    setInterval(simulationLoop, 100);
});

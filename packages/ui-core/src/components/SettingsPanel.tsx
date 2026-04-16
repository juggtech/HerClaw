import React, { useState } from 'react';
import { X, Download, Cpu, Zap, Leaf } from 'lucide-react';
import { clsx } from 'clsx';

export type EngineType = 'webllm' | 'ollama';

/** Curated list of models known to work well with WebLLM (WebGPU). */
export const WEBGPU_MODELS = [
  { id: 'Llama-3.1-8B-Instruct-q4f32_1-MLC', name: 'Llama 3.1 8B Instruct', size: '~5.0 GB', desc: 'Meta\'s flagship model. Great general performance.' },
  { id: 'Phi-3.5-mini-instruct-q4f32_1-MLC', name: 'Phi 3.5 Mini', size: '~2.6 GB', desc: 'Microsoft\'s compact model. Fast and efficient.' },
  { id: 'gemma-2-2b-it-q4f32_1-MLC', name: 'Gemma 2 2B', size: '~1.6 GB', desc: 'Google\'s lightweight model. Great for low-memory devices.' },
];

/** Models typically available/pullable via Ollama local server */
export const OLLAMA_MODELS = [
  { id: 'gemma:2b', name: 'Gemma 2B', size: 'Local', desc: 'Google Gemma 2B via Ollama' },
  { id: 'gemma2:2b', name: 'Gemma 2 2B', size: 'Local', desc: 'Google Gemma 2 2B via Ollama' },
  { id: 'gemma:7b', name: 'Gemma 7B', size: 'Local', desc: 'Google Gemma 7B via Ollama' },
  { id: 'llama3:8b', name: 'Llama 3 8B', size: 'Local', desc: 'Meta Llama 3 via Ollama' },
  { id: 'phi3:mini', name: 'Phi 3 Mini', size: 'Local', desc: 'Microsoft Phi 3 via Ollama' },
];

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadModel: (modelId: string, engine: EngineType) => void;
  isLoadingModel: boolean;
  currentModelId: string | null;
  currentEngine: EngineType | null;
  ecoMode: boolean;
  onToggleEcoMode: (enabled: boolean) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  isOpen,
  onClose,
  onLoadModel,
  isLoadingModel,
  currentModelId,
  currentEngine,
  ecoMode,
  onToggleEcoMode,
}) => {
  const [engine, setEngine] = useState<EngineType>(currentEngine || 'webllm');
  const availableModels = engine === 'webllm' ? WEBGPU_MODELS : OLLAMA_MODELS;
  
  const [selectedModel, setSelectedModel] = useState(
    currentModelId && currentEngine === engine ? currentModelId : availableModels[0].id
  );

  // Reset selected model if engine changes and it's not the active one
  React.useEffect(() => {
    if (currentEngine !== engine) {
      setSelectedModel(engine === 'webllm' ? WEBGPU_MODELS[0].id : OLLAMA_MODELS[0].id);
    } else if (currentModelId) {
      setSelectedModel(currentModelId);
    }
  }, [engine, currentEngine, currentModelId]);

  if (!isOpen) return null;

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>
            <Cpu size={20} /> Settings
          </h2>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="settings-body">
          {/* Engine Selection */}
          <section className="settings-section">
            <h3><Zap size={16} /> Backend Engine</h3>
            <p className="section-desc">
              WebGPU uses your device's graphics card directly in the browser (faster but requires compatible GPU). 
              Ollama connects to a local server (works anywhere, requires Ollama running).
            </p>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
              <button 
                onClick={() => setEngine('webllm')}
                style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid var(--border)', background: engine === 'webllm' ? 'var(--accent-subtle)' : 'transparent', color: engine === 'webllm' ? 'var(--accent-hover)' : 'var(--text-secondary)' }}
              >
                WebGPU (MLC)
              </button>
              <button 
                onClick={() => setEngine('ollama')}
                style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid var(--border)', background: engine === 'ollama' ? 'var(--accent-subtle)' : 'transparent', color: engine === 'ollama' ? 'var(--accent-hover)' : 'var(--text-secondary)' }}
              >
                Ollama Engine
              </button>
            </div>
          </section>

          {/* Model Selection */}
          <section className="settings-section">
            <h3>
              <Download size={16} /> Model Selection
            </h3>
            <p className="section-desc">
              Choose a model to run locally. Larger models are more capable but
              require more memory and take longer to download.
            </p>

            <div className="model-grid">
              {availableModels.map((model) => (
                <div
                  key={model.id}
                  className={clsx('model-card', {
                    selected: selectedModel === model.id,
                    active: currentModelId === model.id,
                  })}
                  onClick={() => setSelectedModel(model.id)}
                >
                  <div className="model-card-header">
                    <span className="model-card-name">{model.name}</span>
                    <span className="model-card-size">{model.size}</span>
                  </div>
                  <p className="model-card-desc">{model.desc}</p>
                  {currentModelId === model.id && (
                    <span className="model-active-badge">Active</span>
                  )}
                </div>
              ))}
            </div>

            <button
              className="load-model-btn"
              onClick={() => onLoadModel(selectedModel, engine)}
              disabled={isLoadingModel || (selectedModel === currentModelId && engine === currentEngine)}
            >
              {isLoadingModel ? (
                <>Loading...</>
              ) : (selectedModel === currentModelId && engine === currentEngine) ? (
                <>Model Active</>
              ) : (
                <>
                  <Zap size={16} /> Load Model
                </>
              )}
            </button>
          </section>

          {/* Eco Mode */}
          <section className="settings-section">
            <h3>
              <Leaf size={16} /> Performance
            </h3>
            <div className="toggle-row">
              <div>
                <span className="toggle-label">Eco Mode</span>
                <p className="toggle-desc">
                  Reduces max tokens and inference speed to save battery.
                </p>
              </div>
              <button
                className={clsx('toggle-switch', { active: ecoMode })}
                onClick={() => onToggleEcoMode(!ecoMode)}
              >
                <span className="toggle-knob" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

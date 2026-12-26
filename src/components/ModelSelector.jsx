import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  getAvailableModels, getCurrentModelInfo, isModelLoaded, reloadCurrentModel, switchModel,
} from '../services/engagementOnnxService';
import '../styles/ModelSelector.css';

const ModelSelector = () => {
  const [model, setModel] = useState(getCurrentModelInfo);
  const [isLoaded, setIsLoaded] = useState(isModelLoaded);
  const [isLoading, setIsLoading] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  // The page around this may load the model on its own.
  useEffect(() => {
    if (isLoaded) return undefined;
    const timer = setInterval(() => setIsLoaded(isModelLoaded()), 1000);
    return () => clearInterval(timer);
  }, [isLoaded]);

  const load = async () => {
    setIsLoading(true);
    const loaded = await reloadCurrentModel();
    setIsLoaded(loaded);
    setIsLoading(false);
    if (!loaded) toast.error('The model could not be loaded.');
  };

  const choose = (modelId) => {
    if (!switchModel(modelId)) return;
    setModel(getCurrentModelInfo());
    load();
  };

  return (
    <div className="model-selector">
      <div className="model-selector-header">
        <h3>🧠 Engagement Model</h3>
        <button type="button" className="toggle-details-btn" onClick={() => setShowDetails(!showDetails)} aria-label="Toggle model details" aria-expanded={showDetails}>
          {showDetails ? '▼' : '▶'}
        </button>
      </div>

      <div className="current-model-info">
        <div className="model-status">
          <span className="model-name">{model.name}</span>
          <span className={`status-indicator ${isLoaded ? 'loaded' : 'not-loaded'}`}>
            {isLoading ? 'Loading...' : isLoaded ? 'Loaded' : 'Loads when needed'}
          </span>
        </div>
        <div className="model-version">v{model.version} ({model.id})</div>
      </div>

      {showDetails && (
        <div className="model-details">
          <div className="current-model-details">
            <h4>Current Model Details</h4>
            {[
              ['Description', model.description],
              ['Performance', `${model.performance.accuracy} Accuracy, ${model.performance.avgInferenceTime} Inference`],
              ['Memory Usage', model.performance.memoryUsage],
            ].map(([label, value]) => (
              <div className="detail-row" key={label}><span>{label}:</span><span>{value}</span></div>
            ))}
          </div>
          <div className="model-selection">
            <div className="model-selection-header">
              <h4>Available Models</h4>
              <button type="button" className="reload-model-btn" onClick={load} disabled={isLoading}>
                {isLoading ? '⏳' : isLoaded ? 'Reload 🔄' : 'Load Now'}
              </button>
            </div>
            <div className="model-list">
              {getAvailableModels().map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`model-option ${option.id === model.id ? 'active' : ''}`}
                  onClick={() => choose(option.id)}
                  disabled={isLoading || option.id === model.id}
                >
                  <div className="model-option-header">
                    <span className="model-option-name">{option.name}</span>
                    <span className="model-option-version">v{option.version}</span>
                  </div>
                  <div className="model-option-description">{option.description}</div>
                  <div className="model-option-performance">
                    {option.performance.accuracy} • {option.performance.avgInferenceTime}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModelSelector;

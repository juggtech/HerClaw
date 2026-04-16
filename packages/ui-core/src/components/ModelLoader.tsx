import React from 'react';
import type { ModelLoadProgress } from '../types';

interface ModelLoaderProps {
  progress: ModelLoadProgress | null;
}

export const ModelLoader: React.FC<ModelLoaderProps> = ({ progress }) => {
  if (!progress || progress.stage === 'ready') return null;

  return (
    <div className="model-loader">
      <div className="loader-content">
        <div className="loader-header">
          <span className="loader-icon">🧠</span>
          <span className="loader-title">
            {progress.stage === 'downloading'
              ? 'Downloading Model'
              : 'Loading Model'}
          </span>
        </div>
        <div className="loader-bar-track">
          <div
            className="loader-bar-fill"
            style={{ width: `${progress.progress}%` }}
          />
        </div>
        <span className="loader-message">{progress.message}</span>
      </div>
    </div>
  );
};

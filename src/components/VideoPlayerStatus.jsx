import { useState } from 'react';
import { REQUIRED_FRAMES } from '../offline/engagement';

const ATTENTION_MODES = [
  { id: 'gaze', label: '👁️ When I look away' },
  { id: 'model', label: '🧠 When the AI sees low focus' },
  { id: 'off', label: '🚫 Never (camera off)' },
];

const MODEL_STATUS = { true: 'Ready', false: 'Could not be loaded', null: 'Loading' };

function VideoPlayerStatus({ pauseStatus, settings, onSettingsChange, gaze, engagement }) {
  const [isOpen, setIsOpen] = useState(false);
  const { camera, modelReady, bufferFrames, score } = engagement;
  const isTracking = settings.attention !== 'off';

  return (
    <>
      <button type="button" className="debug-button status-toggle-button" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? '📊 Hide Status' : '📊 Show Status'}
      </button>
      {isOpen && (
        <div className="status-info">
          <fieldset className="attention-modes">
            <legend>Pause and ask me a question</legend>
            {ATTENTION_MODES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`debug-button ${settings.attention === id ? 'active' : ''}`}
                aria-pressed={settings.attention === id}
                onClick={() => onSettingsChange({ attention: id })}
              >
                {label}
              </button>
            ))}
          </fieldset>

          <p>Status: {pauseStatus}</p>
          {isTracking && (
            <>
              <p>Camera: {camera.message}</p>
              <p>AI model: {MODEL_STATUS[modelReady]}</p>
              <p>Gaze: {gaze || 'No face found'}</p>
              <p>Focus score: {score ? `${score.score.toFixed(2)} (${score.name})` : 'Needs 10 seconds of playback'}</p>
              <p>Frames collected: {bufferFrames}/{REQUIRED_FRAMES}</p>
              <div className="buffer-progress">
                <div className="buffer-bar" style={{ width: `${(bufferFrames / REQUIRED_FRAMES) * 100}%` }} />
              </div>
              <label className="score-interval">
                Score my focus every {settings.scoreInterval}s
                <input
                  type="range"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={settings.scoreInterval}
                  onChange={(e) => onSettingsChange({ scoreInterval: Number(e.target.value) })}
                />
              </label>
            </>
          )}
        </div>
      )}
    </>
  );
}

export default VideoPlayerStatus;

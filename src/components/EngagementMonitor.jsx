import { useRef, useState } from 'react';
import useEngagement from '../hooks/useEngagement';
import { REQUIRED_FRAMES } from '../offline/engagement';
import ModelSelector from './ModelSelector';
import Navbar from './Navbar';
import '../styles/EngagementMonitor.css';

const LEVELS = [
  { above: 0.88, color: '#00FF00', label: 'very engaged' },
  { above: 0.65, color: '#66CC00', label: 'engaged' },
  { above: 0.45, color: '#FF6600', label: 'disengaged' },
  { above: -Infinity, color: '#FF0000', label: 'very disengaged' },
];
const UNKNOWN = { color: '#FFCC00' };

/** Draw the camera picture with a box around the face, labelled with its score. */
const drawFace = (canvas, video, landmarks, score) => {
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  if (!landmarks) return;

  const padding = 20;
  const xs = landmarks.map((point) => point.x * canvas.width);
  const ys = landmarks.map((point) => point.y * canvas.height);
  const left = Math.max(0, Math.min(...xs) - padding);
  const top = Math.max(0, Math.min(...ys) - padding);
  const width = Math.min(canvas.width, Math.max(...xs) + padding) - left;
  const height = Math.min(canvas.height, Math.max(...ys) + padding) - top;

  const { color, label } = score === null ? UNKNOWN : LEVELS.find(({ above }) => score > above);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, width, height);
  if (score === null) return;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(left, top - 48, width, 48);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.max(18, Math.min(24, width / 14))}px Arial`;
  ctx.fillText(label, left + width / 2, top - 30);
  ctx.font = `bold ${Math.max(20, Math.min(28, width / 18))}px Arial`;
  ctx.fillText(score.toFixed(2), left + width / 2, top - 8);
};

const EngagementMonitor = () => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [isActive, setIsActive] = useState(true);
  const engagement = useEngagement({
    videoRef,
    isRunning: isActive,
    intervalSeconds: 1,
    onFace: (landmarks) => {
      if (canvasRef.current && videoRef.current) {
        drawFace(canvasRef.current, videoRef.current, landmarks, isActive ? engagement.score?.score ?? null : null);
      }
    },
  });
  const { camera, modelReady, bufferFrames, score, retry } = engagement;
  const problem = camera.state === 'error' ? camera.message : modelReady === false && 'The AI model could not be loaded';

  return (
    <div style={{ padding: '20px' }}>
      <Navbar />
      <div className="engagement-monitor">
        <div className="status-bar">
          <div className="status-text">
            <span>Camera: {camera.message}</span>
            <span>Model: {modelReady ? 'Ready' : modelReady === null ? 'Loading...' : 'Failed'}</span>
            <span>
              Engagement:{' '}
              {score && isActive
                ? `${score.score.toFixed(2)} (${score.name})`
                : `Measuring... ${bufferFrames}/${REQUIRED_FRAMES}`}
            </span>
            {problem && <span className="error">{problem}</span>}
          </div>
          <div className="button-group">
            <button type="button" className={`toggle-button ${isActive ? 'active' : 'inactive'}`} onClick={() => setIsActive(!isActive)}>
              {isActive ? 'Pause' : 'Resume'}
            </button>
            {problem && <button type="button" className="retry-button" onClick={retry}>Retry</button>}
          </div>
        </div>

        <div className="model-configuration"><ModelSelector /></div>

        <div className="video-container">
          <video ref={videoRef} className="webcam" muted playsInline style={{ objectFit: 'contain' }} />
          <canvas ref={canvasRef} className="overlay" style={{ objectFit: 'contain' }} />
          {camera.state === 'loading' && (
            <div className="loading-overlay">
              <div className="loading-spinner" />
              <div className="loading-text">{camera.message}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EngagementMonitor;

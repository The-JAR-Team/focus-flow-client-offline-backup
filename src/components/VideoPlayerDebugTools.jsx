function VideoPlayerDebugTools({
  sensitivity, onSensitivityChange, onTrigger, onResetAnswers,
  shownChart, onToggleChart, showTimeline, onToggleTimeline, timelineType, onToggleTimelineType,
}) {
  return (
    <div className="debug-tools">
      <h3>Tools</h3>
      <div className="sensitivity-control">
        <label>
          Gaze sensitivity: {sensitivity}{' '}
          <input
            type="range"
            min="0"
            max="10"
            value={sensitivity}
            onChange={(e) => onSensitivityChange(Number(e.target.value))}
          />
        </label>
      </div>
      <button type="button" className="debug-button trigger" onClick={onTrigger}>🎯 Trigger Question</button>
      <button type="button" className="debug-button" onClick={onResetAnswers}>🔄 Reset Answered Qs</button>
      <button type="button" className="debug-button" onClick={() => onToggleChart('latest')}>
        {shownChart === 'latest' ? 'Hide Results' : 'Plot Results'}
      </button>
      <button type="button" className="debug-button" onClick={() => onToggleChart('all')}>
        {shownChart === 'all' ? 'Hide Comparison' : 'Compare With Past Sessions'}
      </button>
      <button type="button" className="debug-button" onClick={onToggleTimeline}>
        {showTimeline ? 'Hide' : 'Show'} Timeline
      </button>
      <button type="button" className="debug-button" onClick={onToggleTimelineType}>
        {timelineType === 'question' ? 'Switch to Summary' : 'Switch to Questions'}
      </button>
    </div>
  );
}

export default VideoPlayerDebugTools;

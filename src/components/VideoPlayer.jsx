import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import YouTube from 'react-youtube';
import { formatClock, parseTimestamp } from '../offline/content';
import { CENTER, createGazeMonitor, estimateGaze } from '../offline/engagement';
import { pickQuestion, shuffledAnswers } from '../offline/questions';
import {
  getAnsweredIds, getFocusSessions, getResumeTime, recordAnswer, resetAnswered, saveFocusSession,
} from '../services/activityService';
import { fetchQuestions, fetchVideoSummary } from '../services/contentService';
import { getSettings, saveSettings } from '../services/profileService';
import useEngagement from '../hooks/useEngagement';
import usePlaybackProgress from '../hooks/usePlaybackProgress';
import AttentionControls from './AttentionControls';
import LanguagePicker from './LanguagePicker';
import { DecisionModal, QuestionModal } from './QuestionModals';
import QuestionTimeline from './QuestionTimeline';
import Segmented from './Segmented';
import SummaryTimeline from './SummaryTimeline';

const FocusChart = lazy(() => import('./FocusChart')); // chart.js is large

const PLAYING = 1;
const PAUSED = 2;
const ENDED = 0;
const LOAD_TIMEOUT_MS = 12000;

const TIMELINES = [
  { id: 'question', label: 'Questions' },
  { id: 'summary', label: 'Summary' },
];

const PLAYER_ERRORS = {
  100: 'This video was removed or is private.',
  101: 'The owner does not allow this video to be played here.',
  150: 'The owner does not allow this video to be played here.',
};

const exitFullscreen = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
};

/** Mount with a `key` per video: all state in here belongs to one viewing. */
function VideoPlayer({ video, startAt = null }) {
  const videoId = video.external_id;
  const webcamRef = useRef(null);
  const playerRef = useRef(null);
  const wasInterrupted = useRef(false);

  const [startTime] = useState(() => startAt ?? getResumeTime(videoId));
  const [showResumeNotice, setShowResumeNotice] = useState(startAt === null && startTime > 0);
  const [playerProblem, setPlayerProblem] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pauseStatus, setPauseStatus] = useState('Loading');

  // --- quiz and summary content -------------------------------------------
  const [questions, setQuestions] = useState({ English: [], Hebrew: [] });
  const [summaries, setSummaries] = useState({ English: null, Hebrew: null });
  const [language, setLanguage] = useState('English');
  const [timelineType, setTimelineType] = useState('question');
  const [showTimeline, setShowTimeline] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    Promise.all([
      fetchQuestions(videoId),
      fetchVideoSummary(videoId, 'English'),
      fetchVideoSummary(videoId, 'Hebrew'),
    ]).then(([loaded, english, hebrew]) => {
      if (!isCurrent) return;
      setQuestions(loaded);
      setSummaries({ English: english, Hebrew: hebrew });
      const hasEnglish = loaded.English.length > 0 || english;
      const hasHebrew = loaded.Hebrew.length > 0 || hebrew;
      if (!hasEnglish && hasHebrew) setLanguage('Hebrew');
    }).catch((error) => console.error('Quiz content failed to load:', error));
    return () => { isCurrent = false; };
  }, [videoId]);

  const [answeredIds, setAnsweredIds] = useState(() => getAnsweredIds(videoId));
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [wasCorrect, setWasCorrect] = useState(null);
  const lastAskedId = useRef(null);

  // --- attention tracking --------------------------------------------------
  const [settings, setSettings] = useState(getSettings);
  const [gaze, setGaze] = useState('');
  const [gazeMonitor] = useState(() => createGazeMonitor());
  const [focusSession] = useState(() => ({
    id: Date.now(), started_at: new Date().toISOString(), points: [],
  }));

  const changeSettings = (changes) => {
    setSettings((previous) => ({ ...previous, ...changes }));
    saveSettings(changes);
    gazeMonitor.reset();
  };

  const { currentTime, sync } = usePlaybackProgress({
    videoId,
    playerRef,
    isPlaying,
    startTime,
    onSave: () => saveFocusSession(videoId, focusSession),
  });

  const askQuestion = () => {
    const player = playerRef.current;
    if (!player || activeQuestion) return;
    exitFullscreen();
    wasInterrupted.current = true;
    player.pauseVideo();

    // Fall back to the other language rather than having nothing to ask.
    const other = language === 'English' ? 'Hebrew' : 'English';
    const askIn = questions[language].length ? language : other;
    const question = pickQuestion(
      questions[askIn], player.getCurrentTime(), answeredIds, lastAskedId.current,
    );
    if (!question) {
      setActiveQuestion({ language });
      return;
    }
    lastAskedId.current = question.q_id;
    setActiveQuestion({
      language: askIn,
      id: question.q_id,
      text: question.question,
      answers: shuffledAnswers(question),
      startTime: parseTimestamp(question.question_origin) || 0,
    });
  };

  const engagement = useEngagement({
    videoRef: webcamRef,
    enabled: settings.attention !== 'off',
    isRunning: isPlaying,
    intervalSeconds: settings.scoreInterval,
    onFace: (landmarks) => {
      const direction = landmarks ? estimateGaze(landmarks, settings.sensitivity) : '';
      setGaze(direction);
      if (settings.attention !== 'gaze' || !isPlaying) return;
      if (gazeMonitor.isAway(direction || CENTER)) askQuestion();
    },
    onScore: ({ score }) => {
      focusSession.points.push([
        Math.round(playerRef.current?.getCurrentTime() || 0), Number(score.toFixed(2)),
      ]);
      // Below 0.4 the model means "not engaged" or "nobody there".
      if (settings.attention === 'model' && isPlaying && score < 0.4) askQuestion();
    },
  });

  // --- player --------------------------------------------------------------
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!playerRef.current) {
        setPlayerProblem('YouTube is not responding. Videos need an internet connection; quizzes and summaries work without one.');
      }
    }, LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const playerOptions = useMemo(() => ({
    playerVars: {
      autoplay: 1, controls: 1, start: Math.floor(startTime), origin: window.location.origin,
    },
  }), [startTime]);

  const handleReady = ({ target }) => {
    playerRef.current = target;
    setPlayerProblem(null);
    setPauseStatus('Ready');
    target.playVideo();
  };

  const handleStateChange = ({ data: state }) => {
    if (state === PLAYING) {
      wasInterrupted.current = false;
      gazeMonitor.reset();
      setIsPlaying(true);
      setPauseStatus('Playing');
    } else if (state === PAUSED || state === ENDED) {
      sync();
      setIsPlaying(false);
      if (state === ENDED) setPauseStatus('Finished');
      else setPauseStatus(wasInterrupted.current ? 'Paused for a question' : 'Paused');
    }
  };

  const seekTo = (seconds) => {
    const player = playerRef.current;
    if (!player) return;
    player.seekTo(Math.max(0, seconds), true);
    player.playVideo();
  };

  // --- answering -----------------------------------------------------------
  const closeQuestion = () => {
    setActiveQuestion(null);
    setWasCorrect(null);
    playerRef.current?.playVideo();
  };

  const handleAnswer = (isCorrect) => {
    recordAnswer(videoId, activeQuestion.id, isCorrect);
    if (isCorrect) setAnsweredIds((ids) => [...ids, activeQuestion.id]);
    setWasCorrect(isCorrect);
  };

  const handleDecision = (action) => {
    if (action === 'rewind') playerRef.current?.seekTo(Math.max(0, activeQuestion.startTime - 4), true);
    closeQuestion();
  };

  // --- focus history -------------------------------------------------------
  const [chart, setChart] = useState(null); // null | { type, sessions }
  const toggleChart = (type) => {
    if (chart?.type === type) {
      setChart(null);
      return;
    }
    saveFocusSession(videoId, focusSession);
    setChart({ type, sessions: getFocusSessions(videoId) });
  };

  const hasContent = (lang) => questions[lang].length > 0 || summaries[lang] !== null;

  return (
    <div className={`player ${showTimeline ? 'with-timeline' : ''}`}>
      <div className="player-video">
        <div className="video-frame">
          <YouTube
            videoId={videoId}
            opts={playerOptions}
            onReady={handleReady}
            onStateChange={handleStateChange}
            onError={({ data }) => setPlayerProblem(PLAYER_ERRORS[data] || 'YouTube could not play this video.')}
          />
        </div>

        {playerProblem && (
          <p className="notice problem" role="alert">
            {playerProblem}
            <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">
              Open on YouTube
            </a>
          </p>
        )}
        {showResumeNotice && !playerProblem && (
          <p className="notice">
            Resumed from {formatClock(startTime)}
            <button type="button" onClick={() => { seekTo(0); setShowResumeNotice(false); }}>
              Start over
            </button>
          </p>
        )}
        {settings.attention !== 'off' && engagement.camera.state === 'error' && (
          <p className="notice problem">
            Attention tracking is off: {engagement.camera.message}.
            <button type="button" onClick={engagement.retry}>Try again</button>
          </p>
        )}
      </div>

      {showTimeline && (
        <aside className="timeline" aria-label="Questions and summary">
          <div className="timeline-header">
            <Segmented label="Show" options={TIMELINES} value={timelineType} onChange={setTimelineType} />
            <LanguagePicker value={language} onChange={setLanguage} has={hasContent} />
          </div>
          {timelineType === 'question' ? (
            <QuestionTimeline
              questions={questions[language]}
              answeredIds={answeredIds}
              currentTime={currentTime}
              language={language}
              onSeek={seekTo}
            />
          ) : (
            <SummaryTimeline
              summary={summaries[language]}
              currentTime={currentTime}
              language={language}
              onSeek={seekTo}
            />
          )}
        </aside>
      )}

      <div className="player-controls">
        <AttentionControls
          pauseStatus={pauseStatus}
          settings={settings}
          onSettingsChange={changeSettings}
          gaze={gaze}
          engagement={engagement}
        >
          <button
            type="button"
            className="button small"
            onClick={() => { resetAnswered(videoId); setAnsweredIds([]); }}
            disabled={!answeredIds.length}
          >
            Reset answered questions ({answeredIds.length})
          </button>
        </AttentionControls>

        <div className="button-row">
          <button type="button" className="button" onClick={askQuestion}>Ask me a question now</button>
          <button type="button" className="button" onClick={() => toggleChart('latest')}>
            {chart?.type === 'latest' ? 'Hide focus chart' : 'Focus chart'}
          </button>
          <button type="button" className="button" onClick={() => toggleChart('all')}>
            {chart?.type === 'all' ? 'Hide comparison' : 'Compare with earlier sessions'}
          </button>
          <button type="button" className="button quiet" onClick={() => setShowTimeline(!showTimeline)}>
            {showTimeline ? 'Hide timeline' : 'Show timeline'}
          </button>
        </div>

        {chart && (
          <Suspense fallback={<p className="notice">Loading chart</p>}>
            <FocusChart
              sessions={chart.sessions}
              durationSeconds={parseTimestamp(video.length)}
              compare={chart.type === 'all'}
            />
          </Suspense>
        )}
      </div>

      <video ref={webcamRef} style={{ display: 'none' }} playsInline muted />

      {activeQuestion && wasCorrect === null && (
        <QuestionModal question={activeQuestion} onAnswer={handleAnswer} onContinue={closeQuestion} />
      )}
      {activeQuestion && wasCorrect !== null && (
        <DecisionModal
          isCorrect={wasCorrect}
          onDecision={handleDecision}
          language={activeQuestion.language}
        />
      )}
    </div>
  );
}

export default VideoPlayer;

import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { formatClock, parseTimestamp } from '../offline/content';
import { shuffle } from '../offline/questions';
import { getQuizResults } from '../services/activityService';
import { fetchQuestions, fetchSummaryLanguages } from '../services/contentService';
import { findVideo } from '../services/libraryService';
import Navbar from './Navbar';
import QuizMode from './QuizMode';
import Spinner from './Spinner';
import '../styles/TriviaVideoPage.css';

const LENGTHS = [10, 25, 50];
const byTime = (a, b) => parseTimestamp(a.question_origin) - parseTimestamp(b.question_origin);

function Shell({ children }) {
  return (
    <div style={{ padding: '20px' }}>
      <Navbar />
      <div className="quiz-container">{children}</div>
    </div>
  );
}

function TriviaVideoPage() {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const [chosenLanguage, setChosenLanguage] = useState(null);
  const [mode, setMode] = useState('chronological');
  const [length, setLength] = useState('all');
  const [showQuestions, setShowQuestions] = useState(false);
  const [quiz, setQuiz] = useState(null); // the questions being asked

  const load = useCallback(async () => {
    const video = await findVideo(videoId);
    if (!video) throw new Error('This video is not in the offline library.');
    const [questions, summaryLanguages] = await Promise.all([
      fetchQuestions(video.external_id), fetchSummaryLanguages(video.external_id),
    ]);
    return { video, questions, hasSummary: summaryLanguages.length > 0 };
  }, [videoId]);
  const { data, error, isLoading } = useOfflineData(load);

  if (isLoading) return <Shell><Spinner size="large" message="Loading quiz..." /></Shell>;
  if (error) {
    return (
      <Shell>
        <div className="quiz-content">
          <h2>Error loading quiz</h2>
          <p>{error.message}</p>
          <Link to="/trivia" className="back-button">Back to Trivia</Link>
        </div>
      </Shell>
    );
  }

  const { video, questions, hasSummary } = data;
  const language = chosenLanguage || (questions.English.length || !questions.Hebrew.length ? 'English' : 'Hebrew');
  const available = questions[language];

  const start = () => {
    // A shorter quiz samples the whole video instead of only its beginning.
    const picked = shuffle(available).slice(0, length === 'all' ? undefined : length);
    setQuiz(mode === 'random' ? picked : picked.sort(byTime));
  };

  if (quiz) {
    return (
      <QuizMode video={video} questions={quiz} mode={mode} language={language} onExit={() => setQuiz(null)} />
    );
  }

  const results = getQuizResults().filter((r) => r.video_id === video.external_id);
  const best = results.length ? Math.max(...results.map((r) => Math.round((r.score / r.total) * 100))) : null;
  const watch = (playlistId) => navigate(playlistId
    ? `/playlist/${playlistId}/video/${video.external_id}`
    : `/video/${video.external_id}`);

  return (
    <Shell>
      <div className="language-selection">
        <div className="trivia-header">
          <h2>Quiz for: {video.video_name}</h2>
          <Link to="/trivia" state={{ lastViewed: video.external_id }} className="back-to-trivia">← Back to Trivia List</Link>
        </div>

        <div className="control-panel">
          <div className="language-options">
            {['Hebrew', 'English'].map((lang) => (
              <button
                key={lang}
                type="button"
                className={`lang-btn ${language === lang ? 'active' : ''} ${questions[lang].length ? '' : 'disabled'}`}
                onClick={() => setChosenLanguage(lang)}
                disabled={!questions[lang].length}
              >
                {lang} {!questions[lang].length && '❌'}
              </button>
            ))}
          </div>
          <div className="mode-selection">
            {[['chronological', '🔄', 'Chronological'], ['random', '🎲', 'Random']].map(([id, icon, label]) => (
              <button key={id} type="button" className={`mode-btn ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
                <span className="mode-icon">{icon}</span>{label}
              </button>
            ))}
          </div>
          <label>
            Questions:{' '}
            <select value={length} onChange={(e) => setLength(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
              <option value="all">All ({available.length})</option>
              {LENGTHS.filter((n) => n < available.length).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>

        <div className="action-buttons">
          <div className="action-buttons-row">
            <button type="button" className="start-quiz-btn" onClick={start} disabled={!available.length}>
              <span className="btn-icon">▶️</span>Start Quiz
            </button>
            <button type="button" className="toggle-questions-btn" onClick={() => setShowQuestions(!showQuestions)} disabled={!available.length}>
              <span className="btn-icon">👁️</span>
              {showQuestions ? 'Hide Questions' : 'Show Questions & Answers'}
            </button>
            {hasSummary && (
              <Link to={`/trivia/${video.external_id}/summary`} className="view-summary-btn">
                <span className="btn-icon">📝</span>View Summary
              </Link>
            )}
            <button type="button" className="watch-video-btn" onClick={() => watch(video.playlists[0]?.playlist_id)}>
              <span className="btn-icon">📺</span>Watch Video
            </button>
          </div>
        </div>
        {best !== null && <p>Taken {results.length} {results.length === 1 ? 'time' : 'times'} · Best score: {best}%</p>}

        {available.length === 0 && (
          <div className="no-questions-message"><p>There are no questions for this video yet.</p></div>
        )}
        {showQuestions && (
          <div className={`questions-preview ${language === 'Hebrew' ? 'rtl' : 'ltr'}`}>
            <h3>Questions ({available.length})</h3>
            {available.map((q, index) => (
              <div key={q.q_id} className="question-card">
                <div className="question-header">
                  <span className="question-number">Q{index + 1} · {formatClock(parseTimestamp(q.question_origin))}</span>
                  <span className="question-difficulty">Difficulty {q.difficulty}/5</span>
                </div>
                <p className="question-text">{q.question}</p>
                <ul className="answers-list">
                  <li className="correct-answer">{q.answer1}</li>
                  {[q.answer2, q.answer3, q.answer4].map((answer) => <li key={answer}>{answer}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}

export default TriviaVideoPage;

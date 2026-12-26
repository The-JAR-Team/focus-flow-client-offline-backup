import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatClock, parseTimestamp } from '../offline/content';
import { shuffledAnswers } from '../offline/questions';
import { saveQuizResult } from '../services/activityService';
import Navbar from './Navbar';
import '../styles/QuizMode.css';

const prepare = (questions) => questions.map((question) => ({
  question,
  answers: shuffledAnswers(question),
  start: parseTimestamp(question.question_origin) || 0,
}));

function QuizMode({ video, questions, mode, language, onExit }) {
  const [round, setRound] = useState(() => ({ items: prepare(questions), isRetry: false }));
  const [index, setIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState(null);
  const [mistakes, setMistakes] = useState([]);
  const [isComplete, setIsComplete] = useState(false);

  const total = round.items.length;
  const answeredCount = index + (selectedKey === null ? 0 : 1);
  const score = (isComplete ? total : answeredCount) - mistakes.length;
  const direction = language === 'Hebrew' ? 'rtl' : 'ltr';
  const current = round.items[index];

  const begin = (items, isRetry) => {
    setRound({ items: prepare(items), isRetry });
    setIndex(0);
    setSelectedKey(null);
    setMistakes([]);
    setIsComplete(false);
  };

  const select = (answer) => {
    setSelectedKey(answer.key);
    if (!answer.isCorrect) setMistakes((previous) => [...previous, current.question]);
  };

  const next = () => {
    if (index < total - 1) {
      setIndex(index + 1);
      setSelectedKey(null);
      return;
    }
    // Practising only the mistakes should not count as a quiz score.
    if (!round.isRetry) {
      saveQuizResult({
        video_id: video.external_id, video_name: video.video_name, language, score, total,
      });
    }
    setIsComplete(true);
  };

  const backToList = (
    <Link to="/trivia" state={{ lastViewed: video.external_id }} className={isComplete ? 'back-to-trivia-btn' : 'back-to-trivia-list'}>
      {isComplete ? 'Back to Trivia List' : '⬅️ Back to Trivia List'}
    </Link>
  );

  if (isComplete) {
    return (
      <>
        <div style={{ padding: '20px' }}><Navbar /></div>
        <div className="quiz-complete">
          <div className="quiz-result">
            <h2>{round.isRetry ? 'Practice Complete!' : 'Quiz Complete!'}</h2>
            <div className="score-display">
              <h3>Your Score: {score}/{total}</h3>
              <p>({((score / total) * 100).toFixed(1)}%)</p>
            </div>
            <div className="action-buttons">
              {mistakes.length > 0 && (
                <button type="button" onClick={() => begin(mistakes, true)}>
                  Practice {mistakes.length} {mistakes.length === 1 ? 'Mistake' : 'Mistakes'}
                </button>
              )}
              <button type="button" onClick={() => begin(questions, false)}>Try Again</button>
              <button type="button" onClick={onExit}>Back to Setup</button>
              {backToList}
            </div>
          </div>
        </div>
      </>
    );
  }

  const isAnswered = selectedKey !== null;
  const isRight = selectedKey === 'answer1';
  const classFor = (answer) => {
    if (!isAnswered) return 'answer-btn';
    if (answer.isCorrect) return 'answer-btn correct';
    return answer.key === selectedKey ? 'answer-btn incorrect' : 'answer-btn';
  };

  return (
    <>
      <div style={{ padding: '20px' }}><Navbar /></div>
      <div className="quiz-active">
        <div className="quiz-header">
          <div className="navigation-buttons">
            <button type="button" className="back-btn" onClick={onExit}>⬅️ Back to Setup</button>
            {backToList}
          </div>
          <div className="quiz-info">
            <span>Question {index + 1}/{total}</span>
            <span>Score: {score}</span>
            <span>{round.isRetry ? 'Practice' : `Mode: ${mode}`}</span>
          </div>
        </div>
        <div className="question-container" dir={direction}>
          <h3 className="question-text">{current.question.question}</h3>
          <div className="answers-grid">
            {current.answers.map((answer) => (
              <button key={answer.key} type="button" className={classFor(answer)} onClick={() => select(answer)} disabled={isAnswered}>
                {answer.text}
              </button>
            ))}
          </div>
          {isAnswered && (
            <div className="quiz-explanation" role="status">
              <strong>{isRight ? '✅' : '❌'} {language === 'Hebrew' ? (isRight ? 'נכון!' : 'לא נכון.') : (isRight ? 'Correct!' : 'Incorrect.')}</strong>
              {current.question.explanation_snippet && <blockquote>{current.question.explanation_snippet}</blockquote>}
              <Link to={`/video/${video.external_id}?t=${current.start}`} target="_blank">
                {language === 'Hebrew' ? `צפייה בהסבר (${formatClock(current.start)})` : `Watch the explanation (${formatClock(current.start)})`}
              </Link>
              <button type="button" className="quiz-next" onClick={next} autoFocus>
                {index < total - 1
                  ? (language === 'Hebrew' ? 'השאלה הבאה' : 'Next Question')
                  : (language === 'Hebrew' ? 'סיום' : 'See Results')}
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default QuizMode;

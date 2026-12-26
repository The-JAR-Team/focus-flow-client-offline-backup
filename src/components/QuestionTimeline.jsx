import { formatClock, parseTimestamp } from '../offline/content';
import { explainedAt } from '../offline/questions';
import useScrollToActive from '../hooks/useScrollToActive';
import '../styles/QuestionTimeline.css';

const QuestionTimeline = ({ questions, answeredIds, currentTime, language, height, onSeek }) => {
  const items = questions.map((question) => ({
    ...question,
    start: parseTimestamp(question.question_origin) || 0,
    end: explainedAt(question),
  }));
  const currentIndex = items.findIndex((q) => currentTime >= q.start && currentTime < q.end);
  const nextIndex = items.findIndex((q) => q.start > currentTime);
  const containerRef = useScrollToActive(currentIndex === -1 ? nextIndex : currentIndex);

  const classFor = (item, index) => {
    if (index === currentIndex) return 'question-item current-question';
    if (currentIndex === -1 && index === nextIndex) return 'question-item next-question';
    return item.end <= currentTime ? 'question-item past-question' : 'question-item';
  };

  return (
    <div
      className="timeline-container"
      ref={containerRef}
      style={{ height }}
      dir={language === 'Hebrew' ? 'rtl' : 'ltr'}
    >
      <h3 className="timeline-header">{language} Questions Timeline</h3>
      {items.length === 0 ? (
        <p className="no-questions">There are no {language} questions for this video.</p>
      ) : (
        <div className="timeline-stats">
          {items.length} questions, {items.filter((q) => answeredIds.includes(q.q_id)).length} answered
        </div>
      )}
      {items.map((item, index) => (
        <div
          key={item.q_id}
          data-index={index}
          className={classFor(item, index)}
          onClick={() => onSeek(item.start - 2)}
          title={`Go to ${formatClock(item.start)}`}
        >
          <span className="question-time">[{formatClock(item.start)}]</span>
          <span className="question-text">
            {answeredIds.includes(item.q_id) && '✅ '}{item.question}
          </span>
        </div>
      ))}
    </div>
  );
};

export default QuestionTimeline;

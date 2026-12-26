import { useEffect, useMemo, useState } from 'react';
import { formatClock, parseTimestamp } from '../offline/content';
import useScrollToActive from '../hooks/useScrollToActive';
import '../styles/SummaryTimeline.css';

const contains = (item, time) => time >= item.start && time < item.end;

const toSubjects = (summary) => (summary?.summary.Subject || []).map((subject) => ({
  title: subject.subject_title,
  overview: subject.subject_overall_summary,
  start: parseTimestamp(subject.subject_start_time) || 0,
  end: parseTimestamp(subject.subject_end_time) || 0,
  points: (subject.sub_summaries || []).flatMap((group) => group.properties || []).map((point) => ({
    text: point.summary_text,
    start: parseTimestamp(point.source_start_time) || 0,
    end: parseTimestamp(point.source_end_time) || 0,
  })),
}));

const SummaryTimeline = ({ summary, currentTime, language, height, onSeek }) => {
  const subjects = useMemo(() => toSubjects(summary), [summary]);
  const currentIndex = subjects.findIndex((subject) => contains(subject, currentTime));
  const nextIndex = subjects.findIndex((subject) => subject.start > currentTime);
  const containerRef = useScrollToActive(currentIndex === -1 ? nextIndex : currentIndex);

  const [openIndex, setOpenIndex] = useState(-1);
  useEffect(() => {
    if (currentIndex !== -1) setOpenIndex(currentIndex); // follow the video
  }, [currentIndex]);

  const classFor = (subject, index) => {
    let state = '';
    if (index === currentIndex) state = 'current-subject';
    else if (currentIndex === -1 && index === nextIndex) state = 'next-subject';
    else if (subject.end <= currentTime) state = 'past-subject';
    return `subject-item ${state} ${index === openIndex ? 'expanded' : ''}`;
  };

  return (
    <div
      className={`timeline-container summary-timeline ${language === 'Hebrew' ? 'rtl-timeline' : ''}`}
      ref={containerRef}
      style={{ height }}
      dir={language === 'Hebrew' ? 'rtl' : 'ltr'}
    >
      <h3 className="timeline-header">{language} Summary Timeline</h3>
      {subjects.length === 0 ? (
        <p className="no-subjects">There is no {language} summary for this video.</p>
      ) : (
        <div className="timeline-stats">{subjects.length} subjects available</div>
      )}
      {subjects.map((subject, index) => (
        <div key={`${index}-${subject.start}`} data-index={index} className={classFor(subject, index)}>
          <div
            className="subject-header"
            onClick={() => setOpenIndex(openIndex === index ? -1 : index)}
            title="Click to expand/collapse this subject"
          >
            <span className="subject-time">[{formatClock(subject.start)} - {formatClock(subject.end)}]</span>
            <span className="subject-title">{subject.title}</span>
            <span className={`expand-icon ${index === openIndex ? 'expanded' : ''}`}>▼</span>
          </div>
          {index === openIndex && (
            <div className="subject-details">
              <div className="subject-overall-summary"><p>{subject.overview}</p></div>
              {subject.points.length > 0 && (
                <div className="sub-summaries">
                  <h4>Detailed Summaries</h4>
                  {subject.points.map((point, pointIndex) => (
                    <div
                      key={pointIndex}
                      className={`sub-summary-item ${contains(point, currentTime) ? 'current-sub-summary' : ''}`}
                      onClick={() => onSeek(point.start)}
                      title={`Go to ${formatClock(point.start)}`}
                    >
                      <span className="sub-summary-time">
                        [{formatClock(point.start)} - {formatClock(point.end)}]
                      </span>
                      <span className="sub-summary-text">{point.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default SummaryTimeline;

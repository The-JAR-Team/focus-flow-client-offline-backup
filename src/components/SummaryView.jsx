import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { parseTimestamp } from '../offline/content';
import { fetchContentIndex, fetchVideoSummary, hasQuiz } from '../services/contentService';
import { findVideo } from '../services/libraryService';
import Navbar from './Navbar';
import Spinner from './Spinner';
import '../styles/SummaryView.css';

const TEXT = {
  English: { back: '← Back to Trivia List', quiz: 'Take the Quiz', watch: 'Watch from here' },
  Hebrew: { back: 'חזרה לרשימת הסרטונים ←', quiz: 'לחידון', watch: 'צפייה מכאן' },
};

const SummaryView = () => {
  const { videoId } = useParams();
  const [chosenLanguage, setChosenLanguage] = useState(null);
  const [openSubjects, setOpenSubjects] = useState([]);

  const load = useCallback(async () => {
    const video = await findVideo(videoId);
    if (!video) throw new Error('This video is not in the offline library.');
    const [English, Hebrew, contentIndex] = await Promise.all([
      fetchVideoSummary(video.external_id, 'English'),
      fetchVideoSummary(video.external_id, 'Hebrew'),
      fetchContentIndex(),
    ]);
    return { video, summaries: { English, Hebrew }, hasQuiz: hasQuiz(contentIndex, video.external_id) };
  }, [videoId]);
  const { data, error, isLoading, retry } = useOfflineData(load);

  if (isLoading || error) {
    return (
      <>
        <div style={{ padding: '20px' }}><Navbar /></div>
        <div className={`summary-container ${error ? 'error' : ''}`}>
          {error ? (
            <>
              <h2>Error Loading Summary</h2>
              <p>{error.message}</p>
              <button type="button" className="retry-button" onClick={retry}>Retry</button>
            </>
          ) : <Spinner message="Loading summary..." />}
        </div>
      </>
    );
  }

  const { video, summaries } = data;
  const language = chosenLanguage || (summaries.English || !summaries.Hebrew ? 'English' : 'Hebrew');
  const subjects = summaries[language]?.summary.Subject || [];
  const text = TEXT[language];

  const toggle = (index) => setOpenSubjects((open) =>
    (open.includes(index) ? open.filter((other) => other !== index) : [...open, index]));

  const timeLink = (from, to) => (
    <Link
      to={`/video/${video.external_id}?t=${parseTimestamp(from) || 0}`}
      title={text.watch}
      onClick={(e) => e.stopPropagation()}
    >
      {from} - {to}
    </Link>
  );

  return (
    <>
      <div style={{ padding: '20px' }}><Navbar /></div>
      <div className="summary-container" dir={language === 'Hebrew' ? 'rtl' : 'ltr'}>
        <div className="summary-header">
          <div className="header-left">
            <h2>{video.video_name}</h2>
            <div className="navigation-links">
              <Link to="/trivia" state={{ lastViewed: video.external_id }} className="back-to-trivia-list">{text.back}</Link>
              {data.hasQuiz && <Link to={`/trivia/${video.external_id}`} className="back-to-trivia">{text.quiz}</Link>}
            </div>
          </div>
          <div className="language-selector">
            <div className="language-buttons">
              {[['English', 'English'], ['Hebrew', 'עברית']].map(([lang, label]) => (
                <button
                  key={lang}
                  type="button"
                  className={`lang-btn ${language === lang ? 'active' : ''} ${summaries[lang] ? '' : 'disabled'}`}
                  onClick={() => setChosenLanguage(lang)}
                  disabled={!summaries[lang]}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {subjects.length === 0 && <p>There is no summary for this video yet.</p>}
        <div className="summary-content">
          {subjects.map((subject, index) => {
            const isOpen = openSubjects.includes(index);
            return (
              <div className="subject-card" key={index}>
                <div className="subject-header" onClick={() => toggle(index)}>
                  <h3>{subject.subject_title}</h3>
                  <span className="time-range">
                    {timeLink(subject.subject_start_time, subject.subject_end_time)}
                  </span>
                  <button type="button" className={`expand-icon ${isOpen ? 'expanded' : ''}`} aria-expanded={isOpen} aria-label={subject.subject_title}>
                    {isOpen ? '▼' : '►'}
                  </button>
                </div>
                <div className="subject-overall-summary"><p>{subject.subject_overall_summary}</p></div>
                {isOpen && (
                  <div className="subject-details">
                    {subject.description && <p className="subject-description">{subject.description}</p>}
                    {(subject.sub_summaries || []).map((group, groupIndex) => (
                      <div className="sub-summary" key={groupIndex}>
                        {(group.properties || []).map((point, pointIndex) => (
                          <div className="summary-point" key={pointIndex}>
                            <div className="time-stamp">
                              {timeLink(point.source_start_time, point.source_end_time)}
                            </div>
                            <div className="summary-text">{point.summary_text}</div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};

export default SummaryView;

import { useCallback, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { formatRange, parseTimestamp } from '../offline/content';
import { fetchContentIndex, fetchVideoSummary, hasQuiz } from '../services/contentService';
import { findVideo } from '../services/libraryService';
import LanguagePicker from './LanguagePicker';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';

const TEXT = {
  English: {
    back: 'Quizzes & summaries', quiz: 'Take the quiz', watch: 'Watch from here', more: 'Key points',
  },
  Hebrew: {
    back: 'חזרה לרשימת הסרטונים', quiz: 'לחידון', watch: 'צפייה מכאן', more: 'נקודות מרכזיות',
  },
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

  if (isLoading) return <LoadingPage message="Loading summary" />;
  if (error) {
    return <ErrorPage title="Summary not found" error={error.message} back={{ to: '/trivia', label: TEXT.English.back }} onRetry={retry} />;
  }

  const { video, summaries } = data;
  const language = chosenLanguage || (summaries.English || !summaries.Hebrew ? 'English' : 'Hebrew');
  const subjects = summaries[language]?.summary.Subject || [];
  const text = TEXT[language];

  const toggle = (index) => setOpenSubjects((open) =>
    (open.includes(index) ? open.filter((other) => other !== index) : [...open, index]));

  const timeLink = (from, to) => (
    <Link to={`/video/${video.external_id}?t=${parseTimestamp(from) || 0}`} title={text.watch} className="time" dir="ltr">
      {formatRange(from, to)}
    </Link>
  );

  return (
    <Page narrow dir={language === 'Hebrew' ? 'rtl' : 'ltr'}>
      <PageHeader title={video.video_name} back={{ to: '/trivia', label: text.back, state: { lastViewed: video.external_id } }}>
        <LanguagePicker value={language} onChange={setChosenLanguage} has={(lang) => summaries[lang] !== null} />
        {data.hasQuiz && <Link to={`/trivia/${video.external_id}`} className="button">{text.quiz}</Link>}
      </PageHeader>

      {subjects.length === 0 && <p className="empty">There is no summary for this video yet.</p>}
      {subjects.map((subject, index) => {
        const isOpen = openSubjects.includes(index);
        const points = (subject.sub_summaries || []).flatMap((group) => group.properties || []);
        return (
          <section className="subject" key={index}>
            {timeLink(subject.subject_start_time, subject.subject_end_time)}
            <h2>{subject.subject_title}</h2>
            <p>{subject.subject_overall_summary}</p>
            {points.length > 0 && (
              <button type="button" className="disclosure" onClick={() => toggle(index)} aria-expanded={isOpen}>
                {text.more} ({points.length})
                <ChevronDown aria-hidden />
              </button>
            )}
            {isOpen && (
              <>
                {subject.description && <p>{subject.description}</p>}
                <ul className="points">
                  {points.map((point, pointIndex) => (
                    <li key={pointIndex}>
                      {timeLink(point.source_start_time, point.source_end_time)}
                      <span>{point.summary_text}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        );
      })}
    </Page>
  );
};

export default SummaryView;

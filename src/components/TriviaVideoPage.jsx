import { useCallback, useState } from 'react';
import { Check } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import {
  countOf, formatClock, parseTimestamp, shortLength,
} from '../offline/content';
import { shuffle } from '../offline/questions';
import { getQuizResults } from '../services/activityService';
import { fetchQuestions, fetchSummaryLanguages } from '../services/contentService';
import { findVideo } from '../services/libraryService';
import LanguagePicker from './LanguagePicker';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';
import QuizMode from './QuizMode';
import Segmented from './Segmented';
import Thumbnail from './Thumbnail';

const LENGTHS = [10, 25, 50];
const ORDERS = [
  { id: 'chronological', label: 'As in the video' },
  { id: 'random', label: 'Random' },
];
const byTime = (a, b) => parseTimestamp(a.question_origin) - parseTimestamp(b.question_origin);

function TriviaVideoPage() {
  const { videoId } = useParams();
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

  if (isLoading) return <LoadingPage message="Loading quiz" />;
  if (error) {
    return <ErrorPage title="Quiz not found" error={error.message} back={{ to: '/trivia', label: 'Quizzes & summaries' }} />;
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
      <QuizMode video={video} questions={quiz} language={language} onExit={() => setQuiz(null)} />
    );
  }

  const results = getQuizResults().filter((r) => r.video_id === video.external_id);
  const best = results.length ? Math.max(...results.map((r) => Math.round((r.score / r.total) * 100))) : null;
  const [playlist] = video.playlists;
  const watchLink = playlist
    ? `/playlist/${playlist.playlist_id}/video/${video.external_id}`
    : `/video/${video.external_id}`;

  return (
    <Page narrow>
      <PageHeader
        title={video.video_name}
        back={{ to: '/trivia', label: 'Quizzes & summaries', state: { lastViewed: video.external_id } }}
        meta={[video.subject, shortLength(video.length)].filter(Boolean).join(' · ')}
      />

      <div className="quiz-setup">
        <div>
          <Thumbnail videoId={video.external_id} />
          <div className="button-row">
            <Link to={watchLink} className="button small">Watch video</Link>
            {hasSummary && <Link to={`/trivia/${video.external_id}/summary`} className="button small">Read summary</Link>}
          </div>
        </div>

        {available.length === 0 ? <p className="empty">There are no questions for this video yet.</p> : (
          <div className="form">
            <div className="field">
              <span className="field-label">Language</span>
              <LanguagePicker value={language} onChange={setChosenLanguage} has={(lang) => questions[lang].length > 0} />
            </div>
            <div className="field">
              <span className="field-label">Order</span>
              <Segmented label="Order" options={ORDERS} value={mode} onChange={setMode} />
            </div>
            <div className="field">
              <span className="field-label">Questions</span>
              <Segmented
                label="Questions"
                options={[
                  ...LENGTHS.filter((n) => n < available.length).map((n) => ({ id: n, label: n })),
                  { id: 'all', label: `All ${available.length}` },
                ]}
                value={length}
                onChange={setLength}
              />
            </div>
            <div className="button-row">
              <button type="button" className="button primary" onClick={start}>Start quiz</button>
              {best !== null && <span className="muted">Best score {best}%, taken {countOf(results.length, 'time')}</span>}
            </div>
          </div>
        )}
      </div>

      {available.length > 0 && (
        <section className="section">
          <button type="button" className="button quiet" onClick={() => setShowQuestions(!showQuestions)} aria-expanded={showQuestions}>
            {showQuestions ? 'Hide questions and answers' : 'Show questions and answers'}
          </button>
          {showQuestions && (
            <ol className="question-list" dir={language === 'Hebrew' ? 'rtl' : 'ltr'}>
              {available.map((q) => (
                <li key={q.q_id}>
                  <p className="muted">
                    {formatClock(parseTimestamp(q.question_origin))} · {language === 'Hebrew' ? 'רמת קושי' : 'Difficulty'} {q.difficulty}/5
                  </p>
                  <h3>{q.question}</h3>
                  <ul>
                    <li className="correct"><Check aria-label="Correct answer" />{q.answer1}</li>
                    {[q.answer2, q.answer3, q.answer4].map((answer) => <li key={answer}>{answer}</li>)}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </Page>
  );
}

export default TriviaVideoPage;

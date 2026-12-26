import { useCallback, useRef, useState } from 'react';
import { Copy } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import { formatRange, shortLength } from '../offline/content';
import { playlistSummaryText, videoSummaryText } from '../offline/summaryText';
import { fetchVideoSummary } from '../services/contentService';
import { getPlaylistById } from '../services/libraryService';
import LanguagePicker from './LanguagePicker';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';

const TEXT = {
  English: {
    title: 'All summaries', copyAll: 'Copy all', copy: 'Copy', points: 'Key points',
  },
  Hebrew: {
    title: 'כל הסיכומים', copyAll: 'העתקת הכול', copy: 'העתקה', points: 'נקודות מרכזיות',
  },
};

const copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard.');
  } catch {
    toast.error('The browser did not allow copying.');
  }
};

const PlaylistSummaryView = () => {
  const { playlistId } = useParams();
  const [chosenLanguage, setChosenLanguage] = useState(null);
  const sections = useRef({});

  const load = useCallback(async () => {
    const playlist = await getPlaylistById(playlistId);
    if (!playlist) throw new Error('Playlist not found');
    const inLanguage = async (language) => (await Promise.all(
      playlist.playlist_items.map(async (video) => ({
        video, summary: await fetchVideoSummary(video.external_id, language),
      })),
    )).filter(({ summary }) => summary);
    const [English, Hebrew] = await Promise.all([inLanguage('English'), inLanguage('Hebrew')]);
    return { playlist, summaries: { English, Hebrew } };
  }, [playlistId]);
  const { data, error, isLoading } = useOfflineData(load);

  if (isLoading) return <LoadingPage message="Loading summaries" />;
  if (error) {
    return <ErrorPage title="Summaries not found" error={error.message} back={{ to: '/dashboard', label: 'Dashboard' }} />;
  }

  const { playlist, summaries } = data;
  const language = chosenLanguage
    || (summaries.English.length || !summaries.Hebrew.length ? 'English' : 'Hebrew');
  const items = summaries[language];

  const text = TEXT[language];
  const details = (video) => [video.subject, shortLength(video.length)].filter(Boolean).join(' · ');

  return (
    <Page narrow dir={language === 'Hebrew' ? 'rtl' : 'ltr'}>
      <PageHeader title={text.title} back={{ to: `/playlist/${playlistId}`, label: playlist.playlist_name }}>
        <LanguagePicker value={language} onChange={setChosenLanguage} has={(lang) => summaries[lang].length > 0} />
        {items.length > 0 && (
          <button type="button" className="button" onClick={() => copy(playlistSummaryText(playlist, language, items))}>
            <Copy aria-hidden />
            {text.copyAll}
          </button>
        )}
      </PageHeader>

      {items.length === 0 && <p className="empty">None of these videos has a summary yet.</p>}
      {items.length > 1 && (
        <ol className="contents">
          {items.map(({ video }) => (
            <li key={video.playlist_item_id}>
              <button type="button" onClick={() => sections.current[video.playlist_item_id].scrollIntoView({ behavior: 'smooth' })}>
                <bdi>{video.video_name}</bdi>
              </button>
              <span className="muted"><bdi>{details(video)}</bdi></span>
            </li>
          ))}
        </ol>
      )}

      {items.map(({ video, summary }) => (
        <article
          key={video.playlist_item_id}
          className="video-summary"
          ref={(element) => { sections.current[video.playlist_item_id] = element; }}
        >
          <div className="section-header">
            <div>
              <h2><bdi>{video.video_name}</bdi></h2>
              <p className="muted"><bdi>{details(video)}</bdi></p>
            </div>
            <button type="button" className="button small" onClick={() => copy(videoSummaryText(video, summary))}>
              <Copy aria-hidden />
              {text.copy}
            </button>
          </div>
          {summary.summary.Subject.map((subject, index) => (
            <section key={index} className="subject">
              <span className="time" dir="ltr">{formatRange(subject.subject_start_time, subject.subject_end_time)}</span>
              <h3>{subject.subject_title}</h3>
              <p>{subject.subject_overall_summary}</p>
              {subject.description && <p>{subject.description}</p>}
              <h4>{text.points}</h4>
              <ul className="points">
                {(subject.sub_summaries || []).flatMap((group) => group.properties || []).map((point, pointIndex) => (
                  <li key={pointIndex}>
                    <span className="time" dir="ltr">{formatRange(point.source_start_time, point.source_end_time)}</span>
                    <span>{point.summary_text}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      ))}
    </Page>
  );
};

export default PlaylistSummaryView;

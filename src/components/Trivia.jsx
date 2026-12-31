import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { countOf } from '../offline/content';
import { GENERIC, listVideos } from '../offline/library';
import { fetchContentIndex, hasQuiz, hasSummary } from '../services/contentService';
import { loadLibrary } from '../services/libraryService';
import { getCurrentUser, getSettings, saveSettings } from '../services/profileService';
import { VideoCard } from './Cards';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';

const NO_FILTERS = { search: '', owner: 'all', subject: 'all', content: 'all', playlists: [] };

const load = async () => {
  const [library, user, contentIndex] = await Promise.all([
    loadLibrary(), getCurrentUser(), fetchContentIndex(),
  ]);
  const videos = listVideos(library).map((video) => ({
    ...video,
    isMine: video.playlists.some((p) => p.playlist_owner_id === user.user_id),
    hasQuiz: hasQuiz(contentIndex, video.external_id),
    hasSummary: hasSummary(contentIndex, video.external_id),
  }));
  return {
    // Videos with something to do come first.
    videos: videos.sort((a, b) => (b.hasQuiz + b.hasSummary) - (a.hasQuiz + a.hasSummary)),
    subjects: [...new Set(videos.map((v) => v.subject).filter(Boolean))].sort(),
    playlists: library.playlists.filter((p) => p.playlist_name !== GENERIC),
  };
};

/** The first thing there is to do with a video. */
const linkFor = (video) =>
  `/trivia/${video.external_id}${!video.hasQuiz && video.hasSummary ? '/summary' : ''}`;

const matches = (video, filters) =>
  video.video_name.toLowerCase().includes(filters.search.trim().toLowerCase())
  && (filters.owner === 'all' || video.isMine === (filters.owner === 'me'))
  && (filters.subject === 'all' || video.subject === filters.subject)
  && (filters.content !== 'quiz' || video.hasQuiz)
  && (filters.content !== 'summary' || video.hasSummary)
  && (!filters.playlists.length
    || video.playlists.some((p) => filters.playlists.includes(p.playlist_id)));

function Trivia() {
  const lastViewed = useLocation().state?.lastViewed;
  const lastViewedRef = useRef(null);
  const { data, error } = useOfflineData(load, 'library');
  const [filters, setFilters] = useState(() => ({ ...NO_FILTERS, ...getSettings().triviaFilters }));

  const change = (changes) => {
    const next = { ...filters, ...changes };
    setFilters(next);
    saveSettings({ triviaFilters: { ...next, search: '' } });
  };

  useEffect(() => {
    if (data) lastViewedRef.current?.scrollIntoView({ block: 'center' });
  }, [data]);

  const shown = useMemo(
    () => (data ? data.videos.filter((video) => matches(video, filters)) : []),
    [data, filters],
  );
  const isFiltering = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const nameOf = (id) => data.playlists.find((p) => p.playlist_id === id)?.playlist_name || 'Deleted playlist';

  if (error) return <ErrorPage title="Quizzes & summaries" error={`The videos could not be loaded. ${error.message}`} />;
  if (!data) return <LoadingPage message="Loading videos" />;

  return (
    <Page>
      <PageHeader title="Quizzes & summaries" />
      <div className="filters">
        <input type="search" className="input" aria-label="Search by title" placeholder="Search by title" value={filters.search} onChange={(e) => change({ search: e.target.value })} />
        <select className="input" aria-label="Content" value={filters.content} onChange={(e) => change({ content: e.target.value })}>
          <option value="all">Any content</option>
          <option value="quiz">With a quiz</option>
          <option value="summary">With a summary</option>
        </select>
        <select className="input" aria-label="Owner" value={filters.owner} onChange={(e) => change({ owner: e.target.value })}>
          <option value="all">All videos</option>
          <option value="me">My videos</option>
          <option value="others">Other people&apos;s videos</option>
        </select>
        <select className="input" aria-label="Subject" value={filters.subject} onChange={(e) => change({ subject: e.target.value })}>
          <option value="all">All subjects</option>
          {data.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
        </select>
        <select
          className="input"
          aria-label="Playlist"
          value=""
          onChange={(e) => change({ playlists: [...filters.playlists, Number(e.target.value)] })}
        >
          <option value="" disabled>{filters.playlists.length ? 'Add another playlist' : 'All playlists'}</option>
          {data.playlists.filter((p) => !filters.playlists.includes(p.playlist_id)).map((p) => (
            <option key={p.playlist_id} value={p.playlist_id}>{p.playlist_name}</option>
          ))}
        </select>
      </div>
      <div className="chips filter-status">
        <span className="muted" role="status">{countOf(shown.length, 'video')}</span>
        {filters.playlists.map((id) => (
          <button
            key={id}
            type="button"
            className="chip"
            aria-label={`Stop filtering by ${nameOf(id)}`}
            onClick={() => change({ playlists: filters.playlists.filter((other) => other !== id) })}
          >
            {nameOf(id)}
            <X aria-hidden />
          </button>
        ))}
        {isFiltering && (
          <button type="button" className="button small quiet" onClick={() => change(NO_FILTERS)}>Clear filters</button>
        )}
      </div>

      {shown.length === 0 && <p className="empty">No videos match these filters.</p>}
      <div className="grid">
        {shown.map((video) => {
          const isLastViewed = video.external_id === lastViewed;
          return (
            <VideoCard key={video.external_id} video={video} to={linkFor(video)} isHighlighted={isLastViewed} cardRef={isLastViewed ? lastViewedRef : undefined}>
              {video.hasQuiz && <Link to={`/trivia/${video.external_id}`} className="button small">Quiz</Link>}
              {video.hasSummary && <Link to={`/trivia/${video.external_id}/summary`} className="button small">Summary</Link>}
              {!video.hasQuiz && !video.hasSummary && <span className="muted">Nothing here yet</span>}
            </VideoCard>
          );
        })}
      </div>
    </Page>
  );
}

export default Trivia;

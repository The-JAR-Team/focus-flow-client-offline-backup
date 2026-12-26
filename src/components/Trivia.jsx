import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { GENERIC, listVideos } from '../offline/library';
import { fetchContentIndex, hasQuiz, hasSummary } from '../services/contentService';
import { loadLibrary } from '../services/libraryService';
import { getCurrentUser, getSettings, saveSettings } from '../services/profileService';
import Navbar from './Navbar';
import Spinner from './Spinner';
import Thumbnail from './Thumbnail';
import '../styles/Trivia.css';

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

const matches = (video, filters) =>
  video.video_name.toLowerCase().includes(filters.search.trim().toLowerCase())
  && (filters.owner === 'all' || video.isMine === (filters.owner === 'me'))
  && (filters.subject === 'all' || video.subject === filters.subject)
  && (filters.content !== 'quiz' || video.hasQuiz)
  && (filters.content !== 'summary' || video.hasSummary)
  && (!filters.playlists.length
    || video.playlists.some((p) => filters.playlists.includes(p.playlist_id)));

function Trivia() {
  const navigate = useNavigate();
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

  if (!data) {
    return (
      <div style={{ padding: '20px' }}>
        <Navbar />
        <div className="trivia-container">
          <div className="loading-container">
            {error ? <p>The videos could not be loaded. {error.message}</p>
              : <Spinner size="large" message="Loading videos and questions..." />}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px' }}>
      <Navbar />
      <div className="trivia-container">
        <div className="filters">
          <input type="text" className="search-input" placeholder="Search by title..." value={filters.search} onChange={(e) => change({ search: e.target.value })} />
          <select className="filter-select" aria-label="Content" value={filters.content} onChange={(e) => change({ content: e.target.value })}>
            <option value="all">Any Content</option>
            <option value="quiz">With Quiz</option>
            <option value="summary">With Summary</option>
          </select>
          <select className="filter-select" aria-label="Owner" value={filters.owner} onChange={(e) => change({ owner: e.target.value })}>
            <option value="all">All Videos</option>
            <option value="me">My Videos</option>
            <option value="others">Other&apos;s Videos</option>
          </select>
          <select className="filter-select" aria-label="Subject" value={filters.subject} onChange={(e) => change({ subject: e.target.value })}>
            <option value="all">All Subjects</option>
            {data.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </select>
          <select
            className="filter-select"
            aria-label="Playlist"
            value=""
            onChange={(e) => change({ playlists: [...filters.playlists, Number(e.target.value)] })}
          >
            <option value="" disabled>Add playlist...</option>
            {data.playlists.filter((p) => !filters.playlists.includes(p.playlist_id)).map((p) => (
              <option key={p.playlist_id} value={p.playlist_id}>{p.playlist_name}</option>
            ))}
          </select>
          {isFiltering && (
            <button type="button" className="clear-filters-btn" onClick={() => change(NO_FILTERS)}>Clear Filters</button>
          )}
          {filters.playlists.length > 0 && (
            <div className="playlist-search-container">
              <div className="selected-playlists-container">
                {filters.playlists.map((id) => (
                  <div key={id} className="playlist-tag">
                    {nameOf(id)}
                    <button
                      type="button"
                      className="playlist-tag-remove"
                      aria-label={`Remove ${nameOf(id)}`}
                      onClick={() => change({ playlists: filters.playlists.filter((other) => other !== id) })}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {shown.length === 0 && <p>No videos match these filters.</p>}
        <div className="videos-grid">
          {shown.map((video) => {
            const isLastViewed = video.external_id === lastViewed;
            const open = () => navigate(`/trivia/${video.external_id}`);
            return (
              <div
                key={video.external_id}
                className={`video-card ${isLastViewed ? 'highlight-video' : ''}`}
                ref={isLastViewed ? lastViewedRef : undefined}
              >
                <Thumbnail videoId={video.external_id} title={video.video_name} onClick={open} />
                <div className="video-info">
                  <h3>{video.video_name}</h3>
                  <p>Subject: {video.subject || 'Unknown'}</p>
                  <p>By: {video.upload_by || 'Unknown'}</p>
                  <div className="video-actions">
                    <button type="button" className="quiz-btn" onClick={open} disabled={!video.hasQuiz}>
                      ❓ {video.hasQuiz ? 'Quiz' : 'No quiz yet'}
                    </button>
                    <button
                      type="button"
                      className="summary-btn"
                      onClick={() => navigate(`/trivia/${video.external_id}/summary`)}
                      disabled={!video.hasSummary}
                    >
                      📝 {video.hasSummary ? 'Summary' : 'No summary yet'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default Trivia;

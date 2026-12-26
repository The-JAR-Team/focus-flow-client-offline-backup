import { useCallback, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import { playlistSummaryText, videoSummaryText } from '../offline/summaryText';
import { fetchVideoSummary } from '../services/contentService';
import { getPlaylistById } from '../services/libraryService';
import Navbar from './Navbar';
import Spinner from './Spinner';
import '../styles/PlaylistSummaryView.css';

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

  if (isLoading || error) {
    return (
      <>
        <div style={{ padding: '20px' }}><Navbar /></div>
        <div className={`playlist-summary-container ${error ? 'error' : ''}`}>
          {error ? (
            <>
              <h2>Error Loading Playlist</h2>
              <p>{error.message}</p>
              <Link to="/dashboard">Back to Dashboard</Link>
            </>
          ) : <Spinner message="Loading summaries..." />}
        </div>
      </>
    );
  }

  const { playlist, summaries } = data;
  const language = chosenLanguage
    || (summaries.English.length || !summaries.Hebrew.length ? 'English' : 'Hebrew');
  const items = summaries[language];

  return (
    <>
      <div style={{ padding: '20px' }}><Navbar /></div>
      <div className="playlist-summary-container" dir={language === 'Hebrew' ? 'rtl' : 'ltr'}>
        <div className="playlist-summary-header">
          <div className="header-left">
            <h1>Playlist Summary: {playlist.playlist_name}</h1>
            <div className="navigation-links">
              <Link to={`/playlist/${playlistId}`} className="back-to-playlist">
                {language === 'Hebrew' ? 'חזרה לפלייליסט ←' : '← Back to Playlist'}
              </Link>
            </div>
          </div>
          <div className="language-selector">
            <div className="language-buttons">
              {[['English', 'English'], ['Hebrew', 'עברית']].map(([lang, label]) => (
                <button key={lang} type="button" className={`lang-btn ${language === lang ? 'active' : ''}`} onClick={() => setChosenLanguage(lang)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="table-of-contents">
          <h2>Available Summaries ({language})</h2>
          <div className="toc-stats">
            <span>Total Videos: {playlist.playlist_items.length}</span>
            <span>Summaries Available: {items.length}</span>
          </div>
          {items.length === 0 && (
            <div className="toc-no-summaries"><p>None of these videos has a summary in {language} yet.</p></div>
          )}
          <div className="toc-list">
            {items.map(({ video }, index) => (
              <div key={video.playlist_item_id} className="toc-item">
                <div className="toc-number">{index + 1}</div>
                <div className="toc-content">
                  <div className="toc-title" onClick={() => sections.current[video.playlist_item_id].scrollIntoView({ behavior: 'smooth' })}>
                    {video.video_name}
                  </div>
                  <div className="toc-meta">
                    <span className="toc-subject">{video.subject}</span>
                    <span className="toc-length">{video.length}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="video-summaries">
          {items.length > 0 && (
            <div className="copy-all-section">
              <button type="button" className="copy-all-button" onClick={() => copy(playlistSummaryText(playlist, language, items))}>
                📋 Copy All Summaries
              </button>
            </div>
          )}
          {items.map(({ video, summary }, index) => (
            <div
              key={video.playlist_item_id}
              className="video-summary-section"
              ref={(element) => { sections.current[video.playlist_item_id] = element; }}
            >
              <div className="video-header">
                <h2>{index + 1}. {video.video_name}</h2>
                <div className="video-meta-simple">
                  <span>Subject: {video.subject}</span>
                  <span>Length: {video.length}</span>
                  <button type="button" className="copy-video-button" onClick={() => copy(videoSummaryText(video, summary))}>📋 Copy</button>
                </div>
              </div>
              <div className="summary-text-content">
                {summary.summary.Subject.map((subject, subjectIndex) => (
                  <div key={subjectIndex} className="subject-text-block">
                    <h3>{subject.subject_title}</h3>
                    <p className="time-info">({subject.subject_start_time} - {subject.subject_end_time})</p>
                    <div className="summary-overview"><p><strong>Overview:</strong> {subject.subject_overall_summary}</p></div>
                    {subject.description && (
                      <div className="subject-description"><p><strong>Description:</strong> {subject.description}</p></div>
                    )}
                    <div className="detailed-points">
                      <h4>Key Points:</h4>
                      {(subject.sub_summaries || []).map((group, groupIndex) => (
                        <div key={groupIndex} className="points-group">
                          {(group.properties || []).map((point, pointIndex) => (
                            <div key={pointIndex} className="summary-point-simple">
                              <span className="time-marker">[{point.source_start_time} - {point.source_end_time}]</span>
                              <span className="point-text"> {point.summary_text}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default PlaylistSummaryView;

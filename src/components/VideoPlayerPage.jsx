import { useCallback } from 'react';
import {
  Link, useNavigate, useParams, useSearchParams,
} from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { fetchContentIndex, hasQuiz, hasSummary } from '../services/contentService';
import { findVideo, getPlaylistById } from '../services/libraryService';
import Navbar from './Navbar';
import VideoPlayer from './VideoPlayer';
import '../styles/VideoPlayerPage.css';

/** /video/:videoId and /playlist/:playlistId/video/:videoId, optionally ?t=seconds */
function VideoPlayerPage() {
  const { playlistId, videoId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    const [video, playlist, contentIndex] = await Promise.all([
      findVideo(videoId), playlistId ? getPlaylistById(playlistId) : null, fetchContentIndex(),
    ]);
    return { video, playlist, contentIndex };
  }, [playlistId, videoId]);
  const { data, error, isLoading } = useOfflineData(load);

  const backTo = playlistId ? `/playlist/${playlistId}` : '/dashboard';
  const backLabel = playlistId ? '← Back to Playlist' : '← Back to Dashboard';

  if (isLoading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner" />
        <p>Loading video...</p>
      </div>
    );
  }
  if (error || !data.video) {
    return (
      <div className="error-container">
        <h2>Video not found</h2>
        <p>{error ? error.message : 'This video is not in the offline library.'}</p>
        <button type="button" onClick={() => navigate(backTo)}>{backLabel}</button>
      </div>
    );
  }

  const { video, playlist, contentIndex } = data;
  const items = playlist?.playlist_items || [];
  const position = items.findIndex((item) => item.external_id === video.external_id);
  const next = position === -1 ? null : items[position + 1];
  const requested = searchParams.get('t');
  const startAt = requested !== null && Number(requested) >= 0 ? Number(requested) : null;

  return (
    <div className="video-player-page">
      <div style={{ padding: '20px' }}>
        <Navbar />
      </div>
      <div className="video-player-content">
        <div className="video-page-header">
          <button type="button" className="back-button" onClick={() => navigate(backTo)}>{backLabel}</button>
          <h2>{video.video_name}</h2>
          <div className="video-page-links">
            {hasQuiz(contentIndex, video.external_id) && (
              <Link to={`/trivia/${video.external_id}`}>❓ Quiz</Link>
            )}
            {hasSummary(contentIndex, video.external_id) && (
              <Link to={`/trivia/${video.external_id}/summary`}>📝 Summary</Link>
            )}
            {next && (
              <Link to={`/playlist/${playlistId}/video/${next.external_id}`} title={next.video_name}>
                Next video →
              </Link>
            )}
          </div>
        </div>
        <VideoPlayer key={`${video.external_id}-${startAt}`} video={video} startAt={startAt} />
      </div>
    </div>
  );
}

export default VideoPlayerPage;

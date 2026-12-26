import { useNavigate } from 'react-router-dom';
import { watchedFraction } from '../offline/stats';
import { hasQuiz, hasSummary } from '../services/contentService';
import FavoritesStar from './FavoritesStar';
import StackedThumbnails from './StackedThumbnails';
import Thumbnail from './Thumbnail';

/** Shows which offline content a video comes with. */
export function ContentBadges({ contentIndex, videoId }) {
  const quiz = hasQuiz(contentIndex, videoId);
  const summary = hasSummary(contentIndex, videoId);
  if (!quiz && !summary) return null;
  return (
    <div className="content-badges">
      {quiz && <span>❓ Quiz</span>}
      {summary && <span>📝 Summary</span>}
    </div>
  );
}

export function WatchProgress({ watchItem }) {
  const fraction = watchedFraction(watchItem);
  if (!fraction) return null;
  return (
    <div className="watch-progress" title={`${Math.round(fraction * 100)}% watched`}>
      <div style={{ width: `${fraction * 100}%` }} />
    </div>
  );
}

export function PlaylistCard({ playlist }) {
  const navigate = useNavigate();
  return (
    <div className="playlist-card" onClick={() => navigate(`/playlist/${playlist.playlist_id}`)}>
      <h4>{playlist.playlist_name}</h4>
      <FavoritesStar playlistId={playlist.playlist_id} />
      <StackedThumbnails videos={playlist.playlist_items} />
      <div className="playlist-info">
        <p>Owner: {playlist.playlist_owner_name}</p>
        <p>Permission: {playlist.playlist_permission}</p>
        <p>Videos: {playlist.playlist_items.length}</p>
      </div>
    </div>
  );
}

export function VideoCard({ video, contentIndex }) {
  const navigate = useNavigate();
  return (
    <div className="video-card" onClick={() => navigate(`/video/${video.external_id}`)}>
      <h4>{video.video_name}</h4>
      <Thumbnail videoId={video.external_id} title={video.video_name} />
      <WatchProgress watchItem={video.watch_item} />
      <div className="video-info">
        <h5>Subject: {video.subject}</h5>
        <small>Length: {video.length}</small>
        <ContentBadges contentIndex={contentIndex} videoId={video.external_id} />
      </div>
    </div>
  );
}

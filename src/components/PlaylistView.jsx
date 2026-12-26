import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import { GENERIC } from '../offline/library';
import { fetchContentIndex, hasSummary } from '../services/contentService';
import {
  deletePlaylist, getPlaylistById, removeVideoFromPlaylist, updatePlaylist,
} from '../services/libraryService';
import { getCurrentUser } from '../services/profileService';
import { ContentBadges, WatchProgress } from './Cards';
import FavoritesStar from './FavoritesStar';
import Navbar from './Navbar';
import PermissionPicker from './PermissionPicker';
import Thumbnail from './Thumbnail';
import '../styles/PlaylistView.css';

function PlaylistView() {
  const navigate = useNavigate();
  const { playlistId } = useParams();
  const [draftName, setDraftName] = useState(null); // null while not editing
  const [draftPermission, setDraftPermission] = useState(null);

  const load = useCallback(async () => {
    const [playlist, user, contentIndex] = await Promise.all([
      getPlaylistById(playlistId), getCurrentUser(), fetchContentIndex(),
    ]);
    return { playlist, user, contentIndex };
  }, [playlistId]);
  const { data, error, isLoading } = useOfflineData(load, 'library');

  if (isLoading && !data) {
    return (
      <div className="dashboard-container">
        <Navbar />
        <div className="dashboard-content"><div className="loading-message">Loading playlist...</div></div>
      </div>
    );
  }
  if (error || !data.playlist) {
    return (
      <div className="dashboard-container">
        <Navbar />
        <div className="dashboard-content">
          <div className="not-found-message">{error ? error.message : 'Playlist not found'}</div>
          <button type="button" className="back-button" onClick={() => navigate('/dashboard')}>Go to Dashboard</button>
        </div>
      </div>
    );
  }

  const { playlist, user, contentIndex } = data;
  const isOwner = playlist.playlist_owner_id === user.user_id;
  const isGeneric = playlist.playlist_name === GENERIC; // needed by "Add Video"

  /** Resolves to whether it worked; failures are shown to the user. */
  const attempt = async (action, success) => {
    try {
      await action();
      toast.success(success);
      return true;
    } catch (failure) {
      toast.error(failure.message);
      return false;
    }
  };

  const saveName = async () => {
    if (await attempt(() => updatePlaylist(playlist.playlist_id, { name: draftName }), 'Playlist renamed.')) {
      setDraftName(null);
    }
  };
  const savePermission = async () => {
    if (await attempt(() => updatePlaylist(playlist.playlist_id, { permission: draftPermission }), 'Playlist privacy updated.')) {
      setDraftPermission(null);
    }
  };
  const removePlaylist = async () => {
    if (!window.confirm(`Delete the playlist "${playlist.playlist_name}"? This cannot be undone.`)) return;
    if (await attempt(() => deletePlaylist(playlist.playlist_id), 'Playlist deleted.')) navigate('/dashboard');
  };
  const removeVideo = (video) => {
    if (!window.confirm(`Are you sure you want to remove "${video.video_name}" from this playlist?`)) return;
    attempt(() => removeVideoFromPlaylist(playlist.playlist_id, video.playlist_item_id), 'Video removed.');
  };

  return (
    <div className="dashboard-container">
      <Navbar />
      <div className="dashboard-content">
        <button type="button" className="back-button" onClick={() => navigate('/dashboard')}>← Back to Dashboard</button>

        <div className="playlist-title-container">
          {draftName !== null ? (
            <form className="inline-edit-form" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                autoFocus
                className="playlist-name-input"
                aria-label="Playlist name"
                maxLength={255}
              />
              <div className="edit-actions">
                <button type="submit" disabled={!draftName.trim() || draftName === playlist.playlist_name} className="save-btn">Save</button>
                <button type="button" onClick={() => setDraftName(null)} className="cancel-btn">Cancel</button>
              </div>
            </form>
          ) : (
            <div className="playlist-title-display">
              <h2>{playlist.playlist_name}</h2>
              <FavoritesStar playlistId={playlist.playlist_id} />
              {isOwner && !isGeneric && (
                <button type="button" className="edit-icon edit-title-btn" onClick={() => setDraftName(playlist.playlist_name)} title="Edit playlist name">✏️</button>
              )}
            </div>
          )}
        </div>

        <div className="playlist-header">
          <div className="permission-container">
            {draftPermission !== null ? (
              <div className="permission-toggles-container">
                <PermissionPicker value={draftPermission} onChange={setDraftPermission} groupClass="permission-toggles-group" buttonClass="permission-toggles" />
                <div className="permission-edit-actions">
                  <button type="button" onClick={savePermission} disabled={draftPermission === playlist.playlist_permission} className="save-btn">Save</button>
                  <button type="button" onClick={() => setDraftPermission(null)} className="cancel-btn">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="inline-edit-form">
                <p>Permission: {playlist.playlist_permission}</p>
                {isOwner && (
                  <button type="button" className="edit-icon" onClick={() => setDraftPermission(playlist.playlist_permission)} title="Edit playlist permission">✏️</button>
                )}
              </div>
            )}
          </div>

          <div className="playlist-owner"><p>Owner: {playlist.playlist_owner_name}</p></div>

          <div className="playlist-summary-action">
            <button type="button" className="view-all-summaries-button" onClick={() => navigate(`/playlist/${playlistId}/summaries`)}>
              📝 View Summary of All Videos
            </button>
            {isOwner && !isGeneric && (
              <button type="button" className="cancel-btn" onClick={removePlaylist}>🗑️ Delete Playlist</button>
            )}
          </div>
        </div>

        {playlist.playlist_items.length === 0 && (
          <div className="empty-section-message">
            This playlist is empty.{' '}
            {isOwner && (
              <button type="button" className="refresh-button" onClick={() => navigate(`/add-video?playlist=${playlist.playlist_id}`)}>Add a video</button>
            )}
          </div>
        )}
        <div className="content-grid-playlist">
          {playlist.playlist_items.map((video) => (
            <div
              className="video-card"
              key={video.playlist_item_id}
              onClick={() => navigate(`/playlist/${playlistId}/video/${video.external_id}`)}
            >
              <h4>{video.video_name}</h4>
              <div className="thumbnail-container">
                <Thumbnail videoId={video.external_id} title={video.video_name} />
                {hasSummary(contentIndex, video.external_id) && (
                  <div className="summary-link" onClick={(e) => { e.stopPropagation(); navigate(`/trivia/${video.external_id}/summary`); }}>
                    <span className="summary-icon">📝</span>
                    <span className="summary-text">View Summary</span>
                  </div>
                )}
              </div>
              <WatchProgress watchItem={video.watch_item} />
              <div className="video-info">
                <h5>Subject: {video.subject}</h5>
                <small>Length: {video.length}</small>
                <ContentBadges contentIndex={contentIndex} videoId={video.external_id} />
              </div>
              {isOwner && (
                <button
                  type="button"
                  className="video-delete-button"
                  aria-label={`Remove ${video.video_name}`}
                  onClick={(e) => { e.stopPropagation(); removeVideo(video); }}
                >
                  🗑️
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PlaylistView;

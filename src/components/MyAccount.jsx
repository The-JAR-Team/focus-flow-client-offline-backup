import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import { db } from '../services/localDb';
import { saveProfile } from '../services/profileService';
import { loadAccount } from '../services/statsService';
import { WatchProgress } from './Cards';
import ModelSelector from './ModelSelector';
import Navbar from './Navbar';
import Spinner from './Spinner';
import Thumbnail from './Thumbnail';
import '../styles/MyAccount.css';

function ProfileForm({ user, onClose }) {
  const [firstName, setFirstName] = useState(user.first_name);
  const [lastName, setLastName] = useState(user.last_name);
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await saveProfile({ first_name: firstName, last_name: lastName });
      toast.success('Name saved.');
      onClose();
    } catch (error) {
      toast.error(error.message);
    }
  };
  return (
    <form className="profile-form" onSubmit={handleSubmit}>
      <input aria-label="First name" placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={50} autoFocus required />
      <input aria-label="Last name" placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={50} />
      <button type="submit" className="account-button-plain">Save</button>
      <button type="button" className="account-button-plain" onClick={onClose}>Cancel</button>
    </form>
  );
}

function BackupTools() {
  const fileInput = useRef(null);

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(db.exportAll())], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `focusflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (e) => {
    const [file] = e.target.files;
    e.target.value = ''; // so the same file can be picked again
    if (!file || !window.confirm('Importing replaces everything FocusFlow has saved in this browser. Continue?')) return;
    try {
      let backup;
      try {
        backup = JSON.parse(await file.text());
      } catch {
        throw new Error('This is not a FocusFlow backup file.');
      }
      db.importAll(backup);
      toast.success('Backup restored.');
    } catch (error) {
      toast.error(error.message);
    }
  };

  const reset = () => {
    if (!window.confirm('Delete your playlists, groups, progress, quiz results and name from this browser? This cannot be undone.')) return;
    db.clearAll();
    toast.success('All local data was deleted.');
  };

  return (
    <div className="settings-section">
      <h2>Your Data</h2>
      <div className="settings-card">
        <p>Everything is stored in this browser only. Export a backup to move it to another device or before clearing browser data.</p>
        <div className="backup-actions">
          <button type="button" className="account-button-plain" onClick={exportData}>⬇️ Export Backup</button>
          <button type="button" className="account-button-plain" onClick={() => fileInput.current.click()}>⬆️ Import Backup</button>
          <button type="button" className="account-button-plain danger" onClick={reset}>🗑️ Delete My Data</button>
          <input ref={fileInput} type="file" accept="application/json,.json" onChange={importData} hidden />
        </div>
      </div>
    </div>
  );
}

const formatWatchTime = (seconds) =>
  (seconds < 3600 ? `${Math.round(seconds / 60)}m` : `${(seconds / 3600).toFixed(1)}h`);

function MyAccount() {
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const { data, error } = useOfflineData(loadAccount, 'profile library progress quizzes activity');

  if (!data) {
    return (
      <div style={{ padding: '20px' }}>
        <Navbar />
        <div className="my-account-container">
          {error ? <div className="error-message">{error.message}</div>
            : <div className="loading-container"><Spinner size="large" message="Loading user information..." /></div>}
        </div>
      </div>
    );
  }

  const { user } = data;
  const fullName = `${user.first_name} ${user.last_name}`.trim();
  const stats = [
    ['📺', data.videoCount, 'Videos in Library'],
    ['📚', data.playlistCount, 'Playlists'],
    ['⏱️', formatWatchTime(data.watchSeconds), 'Watch Time'],
    ['✅', data.quizCount, 'Quizzes Completed'],
    ['🎯', data.answered ? `${Math.round((data.correct / data.answered) * 100)}%` : '–', 'Correct While Watching'],
    ['🎬', data.myVideoCount, 'Your Videos'],
    ['📋', data.myPlaylists.length, 'Your Playlists'],
  ];

  return (
    <div style={{ padding: '20px' }}>
      <Navbar />
      <div className="my-account-container">
        <div className="account-header">
          <h1>My Account</h1>
          {!isEditing && (
            <div className="account-actions">
              <button type="button" className="password-change-btn" onClick={() => setIsEditing(true)}>Edit Name</button>
            </div>
          )}
        </div>

        <div className="user-profile-card">
          <div className="profile-header">
            <div className="profile-avatar">{fullName.split(' ').map((part) => part[0]).join('')}</div>
            <div className="profile-info">
              {isEditing ? <ProfileForm user={user} onClose={() => setIsEditing(false)} /> : <h2>{fullName}</h2>}
              <p className="user-details">Offline profile, stored in this browser</p>
            </div>
          </div>
        </div>

        <div className="stats-section">
          <h2>Your Activity Statistics</h2>
          <div className="stats-cards">
            {stats.map(([icon, value, label]) => (
              <div className="stat-card" key={label}>
                <div className="stat-icon">{icon}</div>
                <div className="stat-value">{value}</div>
                <div className="stat-label">{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="recent-activity">
          <h2>Activity Trends</h2>
          <div className="trends-container">
            {[
              ['Most Active Day', data.activeDay || 'No data yet'],
              ['Favorite Subject', data.favoriteSubject || 'No data yet'],
              ['Learning Streak', `${data.streak} ${data.streak === 1 ? 'day' : 'days'}`],
            ].map(([label, value]) => (
              <div className="trend-card" key={label}>
                <h3>{label}</h3>
                <p className="trend-value">{value}</p>
              </div>
            ))}
          </div>
        </div>

        {data.recentVideos.length > 0 && (
          <div className="recent-activity">
            <h2>Recently Watched</h2>
            <div className="recent-videos">
              {data.recentVideos.map((video) => (
                <div className="video-card" key={video.external_id} onClick={() => navigate(`/video/${video.external_id}`)}>
                  <div className="video-thumbnail">
                    <Thumbnail videoId={video.external_id} title={video.video_name} quality="mqdefault" />
                  </div>
                  <WatchProgress watchItem={video.watch_item} />
                  <div className="video-info">
                    <h3>{video.video_name}</h3>
                    <p>{video.subject}</p>
                    <p className="video-length">{video.length}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.recentQuizzes.length > 0 && (
          <div className="recent-activity">
            <h2>Recent Quizzes</h2>
            <div className="recent-playlists">
              {data.recentQuizzes.map((quiz) => (
                <div className="playlist-card" key={quiz.finished_at}>
                  <h3><Link to={`/trivia/${quiz.video_id}`}>{quiz.video_name}</Link></h3>
                  <p>{quiz.score}/{quiz.total} ({Math.round((quiz.score / quiz.total) * 100)}%)</p>
                  <div className="playlist-stats">
                    <span>{quiz.language}</span>
                    <span>{new Date(quiz.finished_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data.myPlaylists.length > 0 && (
          <div className="recent-activity">
            <h2>Your Playlists</h2>
            <div className="recent-playlists">
              {data.myPlaylists.map((playlist) => (
                <div className="playlist-card" key={playlist.playlist_id} onClick={() => navigate(`/playlist/${playlist.playlist_id}`)}>
                  <h3>{playlist.playlist_name}</h3>
                  <p>{playlist.playlist_items.length} videos</p>
                  <div className="playlist-stats"><span>{playlist.playlist_permission}</span></div>
                </div>
              ))}
            </div>
          </div>
        )}

        <BackupTools />

        <div className="settings-section">
          <h2>AI Model Settings</h2>
          <div className="settings-card">
            <ModelSelector />
            <p><Link to="/engagement-monitor">Try the model on your camera</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MyAccount;

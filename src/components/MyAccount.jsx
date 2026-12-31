import { useRef, useState } from 'react';
import {
  Download, Pencil, Trash2, Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { permissionLabel } from '../config/permissions';
import useOfflineData from '../hooks/useOfflineData';
import useTheme from '../hooks/useTheme';
import { countOf } from '../offline/content';
import { THEMES } from '../offline/theme';
import { db } from '../services/localDb';
import { saveProfile } from '../services/profileService';
import { loadAccount } from '../services/statsService';
import { VideoCard } from './Cards';
import ModelSelector from './ModelSelector';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';
import Segmented from './Segmented';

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
      <input className="input" aria-label="First name" placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={50} autoFocus required />
      <input className="input" aria-label="Last name" placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={50} />
      <button type="submit" className="button primary">Save</button>
      <button type="button" className="button quiet" onClick={onClose}>Cancel</button>
    </form>
  );
}

function Appearance() {
  const { choice, setTheme } = useTheme();
  return (
    <section className="section">
      <h2>Appearance</h2>
      <Segmented label="Appearance" options={THEMES} value={choice} onChange={setTheme} />
    </section>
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
    <section className="section">
      <h2>Your data</h2>
      <p>Everything is stored in this browser only. Export a backup to move it to another device or before clearing browser data.</p>
      <div className="button-row data-actions">
        <button type="button" className="button" onClick={exportData}><Download aria-hidden />Export backup</button>
        <button type="button" className="button" onClick={() => fileInput.current.click()}><Upload aria-hidden />Import backup</button>
        <button type="button" className="button danger" onClick={reset}><Trash2 aria-hidden />Delete my data</button>
        <input ref={fileInput} type="file" accept="application/json,.json" onChange={importData} hidden />
      </div>
    </section>
  );
}

const formatWatchTime = (seconds) =>
  (seconds < 3600 ? `${Math.round(seconds / 60)}m` : `${(seconds / 3600).toFixed(1)}h`);

function MyAccount() {
  const [isEditing, setIsEditing] = useState(false);
  const { data, error } = useOfflineData(loadAccount, 'profile library progress quizzes activity');

  if (error) return <ErrorPage title="My account" error={error.message} />;
  if (!data) return <LoadingPage message="Loading your account" />;

  const { user } = data;
  const stats = [
    [formatWatchTime(data.watchSeconds), 'Watch time'],
    [countOf(data.streak, 'day'), 'Learning streak'],
    [data.quizCount, 'Quizzes completed'],
    [data.answered ? `${Math.round((data.correct / data.answered) * 100)}%` : '–', 'Correct while watching'],
    [data.activeDay || '–', 'Most active day'],
    [data.favoriteSubject || '–', 'Favorite subject'],
    [data.videoCount, 'Videos in the library'],
    [data.playlistCount, 'Playlists in the library'],
  ];

  return (
    <Page>
      <PageHeader title={`${user.first_name} ${user.last_name}`.trim()} meta="Offline profile, stored in this browser">
        {!isEditing && (
          <button type="button" className="button" onClick={() => setIsEditing(true)}><Pencil aria-hidden />Edit name</button>
        )}
      </PageHeader>
      {isEditing && <ProfileForm user={user} onClose={() => setIsEditing(false)} />}

      <dl className="stats">
        {stats.map(([value, label]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>

      {data.recentVideos.length > 0 && (
        <section className="section">
          <h2>Recently watched</h2>
          <div className="grid">
            {data.recentVideos.map((video) => <VideoCard key={video.external_id} video={video} />)}
          </div>
        </section>
      )}

      {data.recentQuizzes.length > 0 && (
        <section className="section">
          <h2>Recent quizzes</h2>
          <ul className="rows">
            {data.recentQuizzes.map((quiz) => (
              <li className="row" key={quiz.finished_at}>
                <div className="row-text">
                  <Link to={`/trivia/${quiz.video_id}`}><bdi>{quiz.video_name}</bdi></Link>
                  <p className="muted">{quiz.language} · {new Date(quiz.finished_at).toLocaleDateString()}</p>
                </div>
                <span className="row-value">{quiz.score} of {quiz.total}</span>
                <span className="row-value muted">{Math.round((quiz.score / quiz.total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.myPlaylists.length > 0 && (
        <section className="section">
          <h2>My playlists</h2>
          <ul className="rows">
            {data.myPlaylists.map((playlist) => (
              <li className="row" key={playlist.playlist_id}>
                <div className="row-text">
                  <Link to={`/playlist/${playlist.playlist_id}`}><bdi>{playlist.playlist_name}</bdi></Link>
                </div>
                <span className="muted">{countOf(playlist.playlist_items.length, 'video')}</span>
                <span className="muted">{permissionLabel(playlist.playlist_permission)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Appearance />
      <section className="section">
        <h2>Engagement model</h2>
        <ModelSelector />
        <p className="model-link"><Link to="/engagement-monitor">Try the model on your camera</Link></p>
      </section>
      <BackupTools />
    </Page>
  );
}

export default MyAccount;

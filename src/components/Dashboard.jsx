import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { isInProgress } from '../offline/stats';
import { fetchContentIndex } from '../services/contentService';
import { fetchGroups } from '../services/groupService';
import { getSettings, saveSettings } from '../services/profileService';
import { loadDashboard } from '../services/statsService';
import { PlaylistCard, VideoCard } from './Cards';
import Navbar from './Navbar';
import Spinner from './Spinner';
import '../styles/Dashboard.css';

function Section({ title, children }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div className="dashboard-section">
      <div className="section-header">
        <h2 onClick={() => setIsOpen(!isOpen)} className="collapsible-header">
          {title}
          <span className={`arrow ${isOpen ? 'expanded' : ''}`}>▼</span>
        </h2>
      </div>
      <div className={`collapsible-content ${isOpen ? 'expanded' : ''}`}>{children}</div>
    </div>
  );
}

const loadAll = async () => {
  const [dashboard, groups, contentIndex] = await Promise.all([
    loadDashboard(), fetchGroups(), fetchContentIndex(),
  ]);
  return { ...dashboard, groups, contentIndex };
};

function Dashboard() {
  const navigate = useNavigate();
  const { data, error, retry } = useOfflineData(loadAll, 'library groups progress profile');
  const [shownGroups, setShownGroups] = useState(() => getSettings().shownGroups || ['favorites']);

  const toggleGroup = (name) => {
    const next = shownGroups.includes(name)
      ? shownGroups.filter((shown) => shown !== name)
      : [...shownGroups, name];
    setShownGroups(next);
    saveSettings({ shownGroups: next });
  };

  if (error) {
    return (
      <div className="dashboard-container">
        <Navbar />
        <div className="dashboard-content">
          <div className="error-message">
            <p>The offline library could not be loaded. {error.message}</p>
            <button type="button" onClick={retry}>Try Again</button>
          </div>
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="loading-overlay">
        <Spinner size="large" message="Loading your dashboard..." />
      </div>
    );
  }

  const { user, groups, contentIndex } = data;
  const unfinished = data.recentVideos.filter((v) => isInProgress(v.watch_item)).slice(0, 4);
  const playlistGrid = (playlists) => (
    <div className="content-grid">
      {playlists.map((p) => <PlaylistCard key={p.playlist_id} playlist={p} />)}
    </div>
  );
  const videoGrid = (videos) => (
    <div className="content-grid">
      {videos.map((v) => <VideoCard key={v.external_id} video={v} contentIndex={contentIndex} />)}
    </div>
  );

  return (
    <div className="dashboard-container">
      <Navbar />
      <div className="dashboard-content">
        <div className="user-greeting">
          <h1>Hello {user.first_name} {user.last_name}</h1>
        </div>

        <div className="group-selection-container">
          <h3>My Groups</h3>
          <div className="group-checkboxes">
            {groups.map(({ group_id: id, group_name: name }) => (
              <label key={id} className="group-checkbox-label">
                <input
                  type="checkbox"
                  className="group-checkbox"
                  checked={shownGroups.includes(name)}
                  onChange={() => toggleGroup(name)}
                />
                <span className="group-checkbox-text">{name}</span>
              </label>
            ))}
          </div>
        </div>

        {unfinished.length > 0 && (
          <Section title="Continue Watching">{videoGrid(unfinished)}</Section>
        )}

        {groups.filter((group) => shownGroups.includes(group.group_name)).map((group) => (
          <Section key={group.group_id} title={group.group_name === 'favorites' ? 'Favorites' : group.group_name}>
            {group.playlists.length > 0 && playlistGrid(group.playlists)}
            {group.videos.length > 0 && videoGrid(group.videos)}
            {group.playlists.length + group.videos.length === 0 && (
              <div className="empty-section-message">
                {group.group_name === 'favorites'
                  ? 'No favorites yet. Click the star on a playlist to add it here.'
                  : 'No items in this group yet.'}
              </div>
            )}
          </Section>
        ))}

        <Section title="Public Playlists">{playlistGrid(data.otherPlaylists)}</Section>
        <Section title="My Playlists">
          {data.myPlaylists.length > 0 ? playlistGrid(data.myPlaylists) : (
            <div className="empty-section-message">
              You have no playlists.{' '}
              <button type="button" className="refresh-button" onClick={() => navigate('/create-playlist')}>
                Create one
              </button>
            </div>
          )}
        </Section>
        <Section title="My Videos">
          {data.myVideos.length > 0 ? videoGrid(data.myVideos) : (
            <div className="empty-section-message">
              Videos you add without choosing a playlist appear here.{' '}
              <button type="button" className="refresh-button" onClick={() => navigate('/add-video')}>
                Add a video
              </button>
            </div>
          )}
        </Section>
        {data.otherVideos.length > 0 && (
          <Section title="Public Videos">{videoGrid(data.otherVideos)}</Section>
        )}
      </div>
    </div>
  );
}

export default Dashboard;

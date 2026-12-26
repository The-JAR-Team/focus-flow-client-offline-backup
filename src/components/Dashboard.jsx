import { useState } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import useOfflineData from '../hooks/useOfflineData';
import { isInProgress } from '../offline/stats';
import { fetchContentIndex } from '../services/contentService';
import { FAVORITES, fetchGroups } from '../services/groupService';
import { getSettings, saveSettings } from '../services/profileService';
import { loadDashboard } from '../services/statsService';
import { ContentLinks, PlaylistCard, VideoCard } from './Cards';
import {
  ErrorPage, LoadingPage, Page, PageHeader,
} from './Page';

const titleOf = (groupName) => (groupName === FAVORITES ? 'Favorites' : groupName);

function Section({ title, count, action, children }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <section className="section">
      <div className="section-header">
        <h2>
          <button type="button" className="collapse" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}>
            {title}
            {count > 0 && <span className="muted">{count}</span>}
            <ChevronDown aria-hidden />
          </button>
        </h2>
        {action}
      </div>
      {isOpen && children}
    </section>
  );
}

const loadAll = async () => {
  const [dashboard, groups, contentIndex] = await Promise.all([
    loadDashboard(), fetchGroups(), fetchContentIndex(),
  ]);
  return { ...dashboard, groups, contentIndex };
};

function Dashboard() {
  const { data, error, retry } = useOfflineData(loadAll, 'library groups progress profile');
  const [shownGroups, setShownGroups] = useState(() => getSettings().shownGroups || [FAVORITES]);

  const toggleGroup = (name) => {
    const next = shownGroups.includes(name)
      ? shownGroups.filter((shown) => shown !== name)
      : [...shownGroups, name];
    setShownGroups(next);
    saveSettings({ shownGroups: next });
  };

  if (error) {
    return <ErrorPage title="Dashboard" error={`The offline library could not be loaded. ${error.message}`} onRetry={retry} />;
  }
  if (!data) return <LoadingPage message="Loading your dashboard" />;

  const { user, contentIndex } = data;
  const unfinished = data.recentVideos.filter((v) => isInProgress(v.watch_item)).slice(0, 4);
  const groups = data.groups.filter((group) => group.playlists.length + group.videos.length > 0);
  const playlistCards = (playlists) =>
    playlists.map((p) => <PlaylistCard key={p.playlist_id} playlist={p} />);
  const videoCards = (videos) => videos.map((v) => (
    <VideoCard key={v.external_id} video={v}>
      <ContentLinks contentIndex={contentIndex} videoId={v.external_id} />
    </VideoCard>
  ));

  return (
    <Page>
      <PageHeader title={`Hello ${user.first_name} ${user.last_name}`.trim()} />

      {groups.length > 0 && (
        <div className="chips" role="group" aria-label="Groups to show">
          <span className="muted">Show groups</span>
          {groups.map(({ group_id: id, group_name: name }) => (
            <button key={id} type="button" className="chip" aria-pressed={shownGroups.includes(name)} onClick={() => toggleGroup(name)}>
              {shownGroups.includes(name) && <Check aria-hidden />}
              {titleOf(name)}
            </button>
          ))}
        </div>
      )}

      {unfinished.length > 0 && (
        <Section title="Continue watching"><div className="grid">{videoCards(unfinished)}</div></Section>
      )}

      {groups.filter((group) => shownGroups.includes(group.group_name)).map((group) => (
        <Section key={group.group_id} title={titleOf(group.group_name)} count={group.playlists.length + group.videos.length}>
          <div className="grid">
            {playlistCards(group.playlists)}
            {videoCards(group.videos)}
          </div>
        </Section>
      ))}

      <Section title="Public playlists" count={data.otherPlaylists.length}>
        <div className="grid">{playlistCards(data.otherPlaylists)}</div>
      </Section>

      <Section
        title="My playlists"
        count={data.myPlaylists.length}
        action={<Link to="/create-playlist" className="button small"><Plus aria-hidden />New playlist</Link>}
      >
        {data.myPlaylists.length > 0
          ? <div className="grid">{playlistCards(data.myPlaylists)}</div>
          : <p className="empty">You have no playlists yet.</p>}
      </Section>

      <Section
        title="My videos"
        count={data.myVideos.length}
        action={<Link to="/add-video" className="button small"><Plus aria-hidden />Add video</Link>}
      >
        {data.myVideos.length > 0
          ? <div className="grid">{videoCards(data.myVideos)}</div>
          : <p className="empty">Videos you add without choosing a playlist appear here.</p>}
      </Section>

      {data.otherVideos.length > 0 && (
        <Section title="Public videos" count={data.otherVideos.length}>
          <div className="grid">{videoCards(data.otherVideos)}</div>
        </Section>
      )}
    </Page>
  );
}

export default Dashboard;

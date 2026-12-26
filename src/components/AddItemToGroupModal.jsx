import { useState } from 'react';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import { GENERIC, listVideos } from '../offline/library';
import { addItemToGroup } from '../services/groupService';
import { loadLibrary } from '../services/libraryService';
import { getCurrentUser } from '../services/profileService';
import Spinner from './Spinner';
import StackedThumbnails from './StackedThumbnails';
import Thumbnail from './Thumbnail';
import '../styles/AddItemToGroupModal.css';

const loadChoices = async () => {
  const [library, user] = await Promise.all([loadLibrary(), getCurrentUser()]);
  const playlists = library.playlists
    .filter((p) => p.playlist_name !== GENERIC)
    .map((p) => ({
      id: p.playlist_id,
      type: 'playlist',
      title: p.playlist_name,
      owner: p.playlist_owner_name,
      detail: `${p.playlist_items.length} videos`,
      isMine: p.playlist_owner_id === user.user_id,
      videos: p.playlist_items,
    }));
  const videos = listVideos(library).map((v) => ({
    id: v.external_id,
    type: 'video',
    title: v.video_name,
    owner: v.upload_by,
    detail: v.length,
    subject: v.subject,
  }));
  return {
    'My Playlists': playlists.filter((p) => p.isMine),
    'Public Playlists': playlists.filter((p) => !p.isMine),
    Videos: videos,
  };
};

const AddItemToGroupModal = ({ groupName, onClose }) => {
  const [activeTab, setActiveTab] = useState('My Playlists');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const { data: choices, error } = useOfflineData(loadChoices);

  const matching = (tab) => (choices?.[tab] || []).filter((item) =>
    `${item.title} ${item.subject || ''}`.toLowerCase().includes(search.toLowerCase()));

  const handleAdd = () => {
    try {
      addItemToGroup(groupName, selected.type, selected.id);
      toast.success(`"${selected.title}" added to ${groupName}.`);
      onClose();
    } catch (failure) {
      toast.error(failure.message);
    }
  };

  const items = matching(activeTab);
  return (
    <div className="modal-backdrop">
      <div className="add-item-modal" role="dialog" aria-modal="true" aria-label={`Add Item to ${groupName}`}>
        <div className="modal-header">
          <h2>Add Item to &quot;{groupName}&quot;</h2>
          <button type="button" className="close-button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="search-bar">
          <input type="text" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="tabs">
          {['My Playlists', 'Public Playlists', 'Videos'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`tab-button ${activeTab === tab ? 'active' : ''}`}
              onClick={() => { setActiveTab(tab); setSelected(null); }}
            >
              {tab} ({matching(tab).length})
            </button>
          ))}
        </div>
        <div className="modal-body">
          {!choices && !error && <div className="overlay-spinner"><Spinner size="medium" /></div>}
          {error && <div className="no-items-message">{error.message}</div>}
          {choices && items.length === 0 && (
            <div className="no-items-message">{search ? 'No matching items found.' : 'No items available.'}</div>
          )}
          <div className="items-grid">
            {items.map((item) => (
              <div
                key={item.id}
                className={`item-card ${selected?.id === item.id ? 'selected' : ''}`}
                onClick={() => setSelected(item)}
              >
                <div className={`item-thumbnail ${item.type === 'video' ? 'video-thumbnail' : ''}`}>
                  {item.type === 'playlist'
                    ? <StackedThumbnails videos={item.videos} />
                    : <Thumbnail videoId={item.id} title={item.title} quality="mqdefault" />}
                </div>
                <div className="item-details">
                  <h3 className="item-title">{item.title}</h3>
                  <div className="item-meta">
                    <span className="item-owner">By: {item.owner}</span>
                    <span className="item-count">{item.detail}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="cancel-button" onClick={onClose}>Cancel</button>
          <button type="button" className="add-button" onClick={handleAdd} disabled={!selected}>Add to Group</button>
        </div>
      </div>
    </div>
  );
};

export default AddItemToGroupModal;

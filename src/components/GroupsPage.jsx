import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import useOfflineData from '../hooks/useOfflineData';
import {
  FAVORITES, createGroup, deleteGroup, fetchGroups, removeItemFromGroup,
} from '../services/groupService';
import AddItemToGroupModal from './AddItemToGroupModal';
import Navbar from './Navbar';
import Spinner from './Spinner';
import StackedThumbnails from './StackedThumbnails';
import '../styles/GroupsPage.css';

const attempt = (action, success) => {
  try {
    action();
    toast.success(success);
    return true;
  } catch (error) {
    toast.error(error.message);
    return false;
  }
};

function CreateGroupModal({ onClose }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const handleSubmit = (e) => {
    e.preventDefault();
    if (attempt(() => createGroup(name, description), `Group "${name.trim()}" created.`)) onClose();
  };
  return (
    <div className="modal-backdrop">
      <div className="modal-content" role="dialog" aria-modal="true" aria-label="Create New Group">
        <h2>Create New Group</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="groupName">Group Name:</label>
            <input type="text" id="groupName" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          </div>
          <div className="form-group">
            <label htmlFor="groupDescription">Description (Optional):</label>
            <textarea id="groupDescription" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="modal-actions">
            <button type="submit" className="btn-primary">Create Group</button>
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function GroupItems({ title, items, emptyText, onOpen, onRemove }) {
  return (
    <div className="group-items-section">
      <h4 data-count={items.length}>{title}</h4>
      {items.length === 0 ? <p className="no-items-message">{emptyText}</p> : (
        <ul className="item-list">
          {items.map((item) => (
            <li key={item.id} className="item-card playlist-item-card">
              <div className="playlist-item-content" onClick={() => onOpen(item)}>
                <span className="item-name">{item.name}</span>
                {item.videos.length > 0 && <StackedThumbnails videos={item.videos} />}
              </div>
              <button type="button" onClick={() => onRemove(item)} className="btn-remove-item">Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupsPage() {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [addingTo, setAddingTo] = useState(null);
  const { data: groups, error } = useOfflineData(fetchGroups, 'groups library');

  const removeItem = (group, type, item) => attempt(
    () => removeItemFromGroup(group.group_name, type, item.id),
    `"${item.name}" removed from ${group.group_name}.`,
  );
  const removeGroup = (name) => {
    if (window.confirm(`Delete the group "${name}"? Its playlists and videos are kept.`)) {
      attempt(() => deleteGroup(name), `Group "${name}" deleted.`);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <Navbar />
      <div className="groups-page-container">
        <header className="groups-header">
          <h1>My Groups</h1>
          <button type="button" onClick={() => setIsCreating(true)} className="create-group-btn">+ Create New Group</button>
        </header>
        {error && <p role="alert">Groups could not be loaded. {error.message}</p>}
        {!groups && !error && <Spinner size="large" message="Loading groups..." />}

        <div className="groups-grid">
          {(groups || []).map((group) => (
            <div key={group.group_id} className="group-card">
              <div className="group-card-header">
                <h3>{group.group_name}</h3>
                {group.group_name !== FAVORITES && (
                  <button type="button" onClick={() => removeGroup(group.group_name)} className="delete-group-btn" aria-label={`Delete ${group.group_name}`}>🗑️</button>
                )}
              </div>
              <p className="group-description">{group.description || 'No description.'}</p>
              <div className="group-actions">
                <button type="button" onClick={() => setAddingTo(group.group_name)} className="btn-add-item">+ Add Item</button>
              </div>
              <GroupItems
                title="Playlists"
                emptyText="No playlists in this group yet."
                items={group.playlists.map((p) => ({ id: p.playlist_id, name: p.playlist_name, videos: p.playlist_items }))}
                onOpen={(item) => navigate(`/playlist/${item.id}`)}
                onRemove={(item) => removeItem(group, 'playlist', item)}
              />
              <GroupItems
                title="Videos"
                emptyText="No videos in this group yet."
                items={group.videos.map((v) => ({ id: v.external_id, name: v.video_name, videos: [v] }))}
                onOpen={(item) => navigate(`/video/${item.id}`)}
                onRemove={(item) => removeItem(group, 'video', item)}
              />
              <small className="group-meta">Last updated: {new Date(group.updated_at).toLocaleString()}</small>
            </div>
          ))}
        </div>
      </div>
      {isCreating && <CreateGroupModal onClose={() => setIsCreating(false)} />}
      {addingTo && <AddItemToGroupModal groupName={addingTo} onClose={() => setAddingTo(null)} />}
    </div>
  );
}

export default GroupsPage;

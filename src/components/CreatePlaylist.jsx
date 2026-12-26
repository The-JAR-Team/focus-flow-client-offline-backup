import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { createPlaylist } from '../services/libraryService';
import Navbar from './Navbar';
import { PERMISSIONS } from '../config/permissions';
import PermissionPicker from './PermissionPicker';
import '../styles/CreatePlaylist.css';

export default function CreatePlaylist() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [permission, setPermission] = useState('unlisted');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const { playlist } = await createPlaylist({ name, permission });
      toast.success(`Playlist "${playlist.playlist_name}" created.`);
      navigate(`/playlist/${playlist.playlist_id}`);
    } catch (error) {
      toast.error(error.message);
      setIsSaving(false);
    }
  };

  const selected = PERMISSIONS.find(({ id }) => id === permission);
  return (
    <div className="dashboard-container">
      <Navbar />
      <div className="new-playlist-container">
        <div className="form-card new-playlist-form">
          <h2 className="section-title">Create New Playlist</h2>
          <form onSubmit={handleSubmit} className="create-playlist-form">
            <label htmlFor="newPlaylistName" className="form-label">Playlist Name:</label>
            <input
              type="text"
              id="newPlaylistName"
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., My Favorite Songs"
              maxLength={255}
              required
            />
            <div className="permission-section">
              <span className="form-label">Playlist Privacy:</span>
              <PermissionPicker value={permission} onChange={setPermission} buttonClass="permission-toggle" groupClass="permission-toggle-group" />
              <p className="permission-description">{selected.icon} {selected.description}</p>
            </div>
            <button type="submit" className="submit-btn" disabled={isSaving}>Create Playlist</button>
          </form>
        </div>
      </div>
    </div>
  );
}

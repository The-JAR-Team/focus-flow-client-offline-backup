import { useSyncExternalStore } from 'react';
import { toast } from 'react-toastify';
import { isFavoritePlaylist, toggleFavoritePlaylist } from '../services/groupService';
import { db } from '../services/localDb';
import '../styles/FavoritesStar.css';

const FavoritesStar = ({ playlistId }) => {
  const isFavorite = useSyncExternalStore(db.subscribe, () => isFavoritePlaylist(playlistId));

  const handleToggle = (e) => {
    e.stopPropagation(); // the card behind it opens the playlist
    try {
      toggleFavoritePlaylist(playlistId);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const label = isFavorite ? 'Remove from favorites' : 'Add to favorites';
  return (
    <button
      type="button"
      className={`favorite-star star-medium ${isFavorite ? 'favorite' : ''}`}
      onClick={handleToggle}
      title={label}
      aria-label={label}
      aria-pressed={isFavorite}
    >
      ★
    </button>
  );
};

export default FavoritesStar;

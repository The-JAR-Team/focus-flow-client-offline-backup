import { useSyncExternalStore } from 'react';
import { Star } from 'lucide-react';
import { toast } from 'react-toastify';
import { isFavoritePlaylist, toggleFavoritePlaylist } from '../services/groupService';
import { db } from '../services/localDb';

const FavoritesStar = ({ playlistId }) => {
  const isFavorite = useSyncExternalStore(db.subscribe, () => isFavoritePlaylist(playlistId));

  const handleToggle = () => {
    try {
      toggleFavoritePlaylist(playlistId);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const label = isFavorite ? 'Remove from favorites' : 'Add to favorites';
  return (
    <button type="button" className="icon-button" onClick={handleToggle} title={label} aria-label={label} aria-pressed={isFavorite}>
      <Star aria-hidden />
    </button>
  );
};

export default FavoritesStar;

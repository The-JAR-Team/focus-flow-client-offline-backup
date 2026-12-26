// Playlists and videos: the bundled library plus local changes.
import * as library from '../offline/library';
import { db } from './localDb';
import { fetchOfflineFile } from './offlineFiles';
import { getCurrentUser } from './profileService';

const loadBase = () => fetchOfflineFile('accessible..json');

export const loadLibrary = async () =>
  library.mergeLibrary(await loadBase(), db.read('library'), db.read('progress'));

export const listVideos = async () => library.listVideos(await loadLibrary());
export const findVideo = async (id) => library.findVideo(await loadLibrary(), id);

export const getPlaylistById = async (playlistId) =>
  (await loadLibrary()).playlists.find((p) => p.playlist_id === Number(playlistId)) || null;

/** Run one library operation and store the result. Throws LibraryError / StorageError. */
const commit = async (operation) => {
  const [base, user] = await Promise.all([loadBase(), getCurrentUser()]);
  const result = operation(base, db.read('library'), user);
  db.write('library', result.overlay);
  return result;
};

export const createPlaylist = (details) =>
  commit((base, overlay, user) => library.createPlaylist(base, overlay, details, user));

export const updatePlaylist = (playlistId, changes) =>
  commit((base, overlay, user) => library.updatePlaylist(base, overlay, playlistId, changes, user));

export const deletePlaylist = (playlistId) =>
  commit((base, overlay, user) => library.deletePlaylist(base, overlay, playlistId, user));

export const removeVideoFromPlaylist = (playlistId, itemId) =>
  commit((base, overlay, user) => library.removeItem(base, overlay, playlistId, itemId, user));

export const addVideo = (video, playlistIds) =>
  commit((base, overlay, user) => library.addVideo(base, overlay, video, playlistIds, user));

export const listMyPlaylists = async () => {
  const [{ playlists }, user] = await Promise.all([loadLibrary(), getCurrentUser()]);
  return playlists.filter((p) =>
    p.playlist_owner_id === user.user_id && p.playlist_name !== library.GENERIC);
};

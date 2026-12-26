// Groups (including "favorites"), stored in this browser.
import { listVideos } from '../offline/library';
import { loadLibrary } from './libraryService';
import { db } from './localDb';

export const FAVORITES = 'favorites';
const LEGACY_FAVORITES_KEY = 'offline_favorites_playlist_ids';

const legacyFavorites = () => {
  try {
    const ids = JSON.parse(localStorage.getItem(LEGACY_FAVORITES_KEY));
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
};

const readGroups = () => db.read('groups') || [{
  group_id: 1,
  group_name: FAVORITES,
  description: 'Playlists you starred',
  playlists: legacyFavorites(), // stars from before groups were stored here
  videos: [],
  updated_at: new Date().toISOString(),
}];

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const changeGroup = (groupName, change) => {
  const groups = readGroups();
  if (!groups.some((g) => sameName(g.group_name, groupName))) throw new Error('Group not found.');
  db.write('groups', groups.map((group) => (sameName(group.group_name, groupName)
    ? { ...group, ...change(group), updated_at: new Date().toISOString() }
    : group)));
};

/** Groups with full playlist and video objects. Deleted ones are skipped. */
export const fetchGroups = async () => {
  const library = await loadLibrary();
  const videos = listVideos(library);
  const pick = (ids, all, key) => ids.map((id) => all.find((x) => x[key] === id)).filter(Boolean);
  return readGroups().map((group) => ({
    ...group,
    playlists: pick(group.playlists, library.playlists, 'playlist_id'),
    videos: pick(group.videos, videos, 'external_id'),
  }));
};

export const createGroup = (name, description = '') => {
  const groups = readGroups();
  if (!name.trim()) throw new Error('Please enter a group name.');
  if (groups.some((g) => sameName(g.group_name, name))) {
    throw new Error(`You already have a group called "${name.trim()}".`);
  }
  db.write('groups', [...groups, {
    group_id: Math.max(...groups.map((g) => g.group_id)) + 1,
    group_name: name.trim(),
    description: description.trim(),
    playlists: [],
    videos: [],
    updated_at: new Date().toISOString(),
  }]);
};

export const deleteGroup = (groupName) => {
  if (sameName(groupName, FAVORITES)) throw new Error('Favorites cannot be deleted.');
  db.write('groups', readGroups().filter((g) => !sameName(g.group_name, groupName)));
};

const listFor = (itemType) => (itemType === 'playlist' ? 'playlists' : 'videos');

/** itemId is a playlist_id for playlists and a YouTube id for videos. */
export const addItemToGroup = (groupName, itemType, itemId) => {
  const list = listFor(itemType);
  changeGroup(groupName, (group) => {
    if (group[list].includes(itemId)) throw new Error(`That ${itemType} is already in "${group.group_name}".`);
    return { [list]: [...group[list], itemId] };
  });
};

export const removeItemFromGroup = (groupName, itemType, itemId) => {
  const list = listFor(itemType);
  changeGroup(groupName, (group) => ({ [list]: group[list].filter((id) => id !== itemId) }));
};

export const isFavoritePlaylist = (playlistId) =>
  readGroups().find((g) => sameName(g.group_name, FAVORITES)).playlists.includes(playlistId);

export const toggleFavoritePlaylist = (playlistId) => {
  const change = isFavoritePlaylist(playlistId) ? removeItemFromGroup : addItemToGroup;
  change(FAVORITES, 'playlist', playlistId);
};

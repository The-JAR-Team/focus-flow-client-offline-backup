// Pure logic for the offline library: the playlists bundled with the app plus
// whatever this browser has created, edited or deleted (the "overlay").

export const EMPTY_OVERLAY = { nextId: 1000000, playlists: {}, deleted: [] };
export const GENERIC = 'generic'; // holds videos added without a playlist

const PERMISSIONS = ['public', 'unlisted', 'private'];

/** An expected failure whose message can be shown to the user as is. */
export class LibraryError extends Error {}

/** Bundled playlists + overlay + local watch progress. */
export const mergeLibrary = (base, overlay, progress = {}) => {
  const deleted = new Set(overlay.deleted);
  const bundledIds = new Set((base.playlists || []).map((p) => p.playlist_id));
  const playlists = [
    ...(base.playlists || []).map((p) => overlay.playlists[p.playlist_id] || p),
    ...Object.values(overlay.playlists).filter((p) => !bundledIds.has(p.playlist_id)),
  ].filter((p) => !deleted.has(p.playlist_id));

  return {
    ...base,
    playlists: playlists.map((playlist) => ({
      ...playlist,
      playlist_items: (playlist.playlist_items || []).map((item) => ({
        ...item,
        // The bundled watch items belong to whoever made the backup.
        watch_item: progress[item.external_id] || null,
      })),
    })),
  };
};

/** Every video once, with the playlists it appears in. */
export const listVideos = (library) => {
  const videos = new Map();
  library.playlists.forEach((playlist) => {
    playlist.playlist_items.forEach((item) => {
      const known = videos.get(item.external_id);
      const entry = known || { ...item, video_ids: [], playlists: [] };
      if (!entry.video_ids.includes(item.video_id)) entry.video_ids.push(item.video_id);
      entry.playlists.push({
        playlist_id: playlist.playlist_id,
        playlist_name: playlist.playlist_name,
        playlist_owner_id: playlist.playlist_owner_id,
      });
      if (!known) videos.set(item.external_id, entry);
    });
  });
  return [...videos.values()];
};

/** Accepts either the database id or the YouTube id. */
export const findVideo = (library, id) => {
  const wanted = String(id);
  const videos = listVideos(library);
  return videos.find((v) => v.external_id === wanted)
    || videos.find((v) => v.video_ids.some((videoId) => String(videoId) === wanted))
    || null;
};

const ownPlaylist = (base, overlay, playlistId, user) => {
  const playlist = mergeLibrary(base, overlay).playlists
    .find((p) => p.playlist_id === Number(playlistId));
  if (!playlist) throw new LibraryError('Playlist not found.');
  if (playlist.playlist_owner_id !== user.user_id) {
    throw new LibraryError('You can only change your own playlists.');
  }
  return playlist;
};

const save = (overlay, playlist, extra = {}) => ({
  ...overlay,
  ...extra,
  playlists: { ...overlay.playlists, [playlist.playlist_id]: playlist },
});

const checkName = (base, overlay, name, user, exceptId) => {
  const trimmed = (name || '').trim();
  if (!trimmed) throw new LibraryError('Please enter a playlist name.');
  if (trimmed.toLowerCase() === GENERIC) {
    throw new LibraryError(`"${GENERIC}" is reserved. Please pick another name.`);
  }
  const taken = mergeLibrary(base, overlay).playlists.some((p) =>
    p.playlist_owner_id === user.user_id
    && p.playlist_id !== exceptId
    && p.playlist_name.toLowerCase() === trimmed.toLowerCase());
  if (taken) throw new LibraryError(`You already have a playlist called "${trimmed}".`);
  return trimmed;
};

const checkPermission = (permission) => {
  if (!PERMISSIONS.includes(permission)) throw new LibraryError('Unknown privacy setting.');
  return permission;
};

const newPlaylist = (id, name, permission, user) => ({
  playlist_id: id,
  playlist_name: name,
  playlist_permission: permission,
  playlist_owner_id: user.user_id,
  playlist_owner_name: `${user.first_name} ${user.last_name}`.trim(),
  playlist_items: [],
});

export const createPlaylist = (base, overlay, { name, permission = 'unlisted' }, user) => {
  const playlist = newPlaylist(
    overlay.nextId,
    checkName(base, overlay, name, user),
    checkPermission(permission),
    user,
  );
  return { overlay: save(overlay, playlist, { nextId: overlay.nextId + 1 }), playlist };
};

export const updatePlaylist = (base, overlay, playlistId, changes, user) => {
  const playlist = { ...ownPlaylist(base, overlay, playlistId, user) };
  if (changes.name !== undefined) {
    playlist.playlist_name = checkName(base, overlay, changes.name, user, playlist.playlist_id);
  }
  if (changes.permission !== undefined) {
    playlist.playlist_permission = checkPermission(changes.permission);
  }
  return { overlay: save(overlay, playlist), playlist };
};

export const deletePlaylist = (base, overlay, playlistId, user) => {
  const { playlist_id: id } = ownPlaylist(base, overlay, playlistId, user);
  const playlists = { ...overlay.playlists };
  delete playlists[id];
  const isBundled = (base.playlists || []).some((p) => p.playlist_id === id);
  return {
    overlay: {
      ...overlay,
      playlists,
      deleted: isBundled ? [...overlay.deleted, id] : overlay.deleted,
    },
  };
};

export const removeItem = (base, overlay, playlistId, itemId, user) => {
  const playlist = ownPlaylist(base, overlay, playlistId, user);
  const items = playlist.playlist_items.filter((item) => item.playlist_item_id !== itemId);
  if (items.length === playlist.playlist_items.length) {
    throw new LibraryError('That video is not in this playlist.');
  }
  const updated = { ...playlist, playlist_items: items };
  return { overlay: save(overlay, updated), playlist: updated };
};

/** Add a video to the given playlists (ids), or to "generic" when none are given. */
export const addVideo = (base, overlay, video, playlistIds, user, now = new Date()) => {
  if (!/^[A-Za-z0-9_-]{11}$/.test(video.external_id || '')) {
    throw new LibraryError('That is not a valid YouTube link or video ID.');
  }
  if (!(video.video_name || '').trim()) {
    throw new LibraryError('The video title is missing. Wait for the preview to load and try again.');
  }

  let next = overlay;
  let targets;
  if (playlistIds.length) {
    targets = playlistIds.map((id) => ownPlaylist(base, next, id, user));
  } else {
    let generic = mergeLibrary(base, next).playlists
      .find((p) => p.playlist_name === GENERIC && p.playlist_owner_id === user.user_id);
    if (!generic) {
      generic = newPlaylist(next.nextId, GENERIC, 'unlisted', user);
      next = save(next, generic, { nextId: next.nextId + 1 });
    }
    targets = [generic];
  }

  const open = targets.filter((p) =>
    !p.playlist_items.some((item) => item.external_id === video.external_id));
  if (!open.length) {
    const where = playlistIds.length ? 'the selected playlist' : 'your videos';
    throw new LibraryError(`This video is already in ${where}.`);
  }

  const known = findVideo(mergeLibrary(base, next), video.external_id);
  let nextId = next.nextId;
  const videoId = known ? known.video_id : nextId++;
  open.forEach((playlist) => {
    const item = {
      ...video,
      video_id: videoId,
      playlist_item_id: nextId++,
      added_date: now.toUTCString(),
      watch_item: null,
    };
    next = save(next, { ...playlist, playlist_items: [...playlist.playlist_items, item] }, { nextId });
  });
  return { overlay: next, addedTo: open.map((p) => p.playlist_name) };
};

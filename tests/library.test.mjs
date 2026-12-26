import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_OVERLAY, addVideo, createPlaylist, deletePlaylist, findVideo, listVideos, mergeLibrary,
  removeItem, updatePlaylist,
} from '../src/offline/library.js';

const me = { user_id: 1, first_name: 'Guest', last_name: '' };
const item = (id, external) => ({
  playlist_item_id: id, video_id: id * 10, external_id: external, video_name: external, watch_item: { current_time: 9 },
});
const base = {
  playlists: [
    { playlist_id: 1, playlist_name: 'Mine', playlist_permission: 'public', playlist_owner_id: 1, playlist_items: [item(1, 'aaaaaaaaaaa'), item(2, 'bbbbbbbbbbb')] },
    { playlist_id: 2, playlist_name: 'Theirs', playlist_permission: 'public', playlist_owner_id: 2, playlist_items: [item(3, 'aaaaaaaaaaa')] },
  ],
};
const video = (id) => ({ external_id: id, video_name: 'New one' });
const names = (overlay) => mergeLibrary(base, overlay).playlists.map((p) => p.playlist_name);

test('progress comes from this browser, not from the bundled backup', () => {
  const progress = { aaaaaaaaaaa: { current_time: 30 } };
  const [first, second] = mergeLibrary(base, EMPTY_OVERLAY, progress).playlists[0].playlist_items;
  assert.deepEqual(first.watch_item, { current_time: 30 });
  assert.equal(second.watch_item, null);
});

test('a video in two playlists is listed once and found by either id', () => {
  const library = mergeLibrary(base, EMPTY_OVERLAY);
  assert.deepEqual(listVideos(library).map((v) => [v.external_id, v.playlists.length]), [['aaaaaaaaaaa', 2], ['bbbbbbbbbbb', 1]]);
  assert.equal(findVideo(library, 30).external_id, 'aaaaaaaaaaa');
  assert.equal(findVideo(library, 'bbbbbbbbbbb').video_id, 20);
  assert.equal(findVideo(library, 'nope'), null);
});

test('create, rename and delete a playlist without touching the bundled data', () => {
  const before = structuredClone(base);
  const created = createPlaylist(base, EMPTY_OVERLAY, { name: ' Fun ' }, me);
  assert.equal(created.playlist.playlist_name, 'Fun');
  const renamed = updatePlaylist(base, created.overlay, 1, { name: 'Renamed', permission: 'private' }, me);
  assert.deepEqual(names(renamed.overlay), ['Renamed', 'Theirs', 'Fun']);
  const deleted = deletePlaylist(base, renamed.overlay, 1, me);
  assert.deepEqual(names(deleted.overlay), ['Theirs', 'Fun']);
  assert.deepEqual(base, before);
  assert.deepEqual(EMPTY_OVERLAY, { nextId: 1000000, playlists: {}, deleted: [] });
});

test('bad names and other people\'s playlists are refused', () => {
  assert.throws(() => createPlaylist(base, EMPTY_OVERLAY, { name: '  ' }, me), /enter a playlist name/);
  assert.throws(() => createPlaylist(base, EMPTY_OVERLAY, { name: 'mine' }, me), /already have/);
  assert.throws(() => createPlaylist(base, EMPTY_OVERLAY, { name: 'Generic' }, me), /reserved/);
  assert.throws(() => updatePlaylist(base, EMPTY_OVERLAY, 2, { name: 'x' }, me), /your own/);
  assert.throws(() => deletePlaylist(base, EMPTY_OVERLAY, 2, me), /your own/);
  assert.throws(() => updatePlaylist(base, EMPTY_OVERLAY, 1, { permission: 'secret' }, me), /privacy/);
});

test('adding a video keeps its known id and skips playlists that already have it', () => {
  const { overlay, playlist } = createPlaylist(base, EMPTY_OVERLAY, { name: 'Fun' }, me);
  const added = addVideo(base, overlay, video('aaaaaaaaaaa'), [1, playlist.playlist_id], me);
  assert.deepEqual(added.addedTo, ['Fun']);
  const fun = mergeLibrary(base, added.overlay).playlists.at(-1);
  assert.equal(fun.playlist_items[0].video_id, 10);
  assert.throws(() => addVideo(base, EMPTY_OVERLAY, video('aaaaaaaaaaa'), [1], me), /already in/);
  assert.throws(() => addVideo(base, EMPTY_OVERLAY, video('short'), [1], me), /valid YouTube/);
  assert.throws(() => addVideo(base, EMPTY_OVERLAY, { external_id: 'ccccccccccc' }, [1], me), /title is missing/);
});

test('videos without a playlist share one "generic" list', () => {
  const first = addVideo(base, EMPTY_OVERLAY, video('ccccccccccc'), [], me);
  const second = addVideo(base, first.overlay, video('ddddddddddd'), [], me);
  assert.deepEqual(names(second.overlay), ['Mine', 'Theirs', 'generic']);
  const ids = mergeLibrary(base, second.overlay).playlists.flatMap((p) => p.playlist_items.map((i) => i.playlist_item_id));
  assert.equal(new Set(ids).size, ids.length);
});

test('removing a video', () => {
  const { playlist } = removeItem(base, EMPTY_OVERLAY, 1, 1, me);
  assert.deepEqual(playlist.playlist_items.map((i) => i.external_id), ['bbbbbbbbbbb']);
  assert.throws(() => removeItem(base, EMPTY_OVERLAY, 1, 99, me), /not in this playlist/);
});

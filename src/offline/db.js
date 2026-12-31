// Everything FocusFlow remembers without a server lives in localStorage under
// one prefix, so it can be exported, imported and wiped as a unit.

import { EMPTY_OVERLAY } from './library.js';

const PREFIX = 'focusflow:';
const BACKUP_VERSION = 1;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isPlaylist = (p) =>
  isObject(p) && Number.isInteger(p.playlist_id) && typeof p.playlist_name === 'string'
  && Array.isArray(p.playlist_items) && p.playlist_items.every((i) => isObject(i) && typeof i.external_id === 'string');
const isGroup = (g) =>
  isObject(g) && typeof g.group_name === 'string' && Array.isArray(g.playlists) && Array.isArray(g.videos);
const isSession = (s) => isObject(s) && Array.isArray(s.points) && s.points.every((p) => Array.isArray(p) && p.length === 2);

/** name -> what an empty value looks like, and whether a value is usable. */
const STORES = {
  profile: { empty: () => ({}), isValid: isObject },
  settings: { empty: () => ({}), isValid: isObject },
  library: {
    empty: () => EMPTY_OVERLAY,
    isValid: (v) => isObject(v) && Number.isInteger(v.nextId) && Array.isArray(v.deleted)
      && isObject(v.playlists) && Object.values(v.playlists).every(isPlaylist),
  },
  groups: { empty: () => null, isValid: (v) => v === null || (Array.isArray(v) && v.every(isGroup)) },
  progress: { empty: () => ({}), isValid: (v) => isObject(v) && Object.values(v).every(isObject) },
  answered: { empty: () => ({}), isValid: (v) => isObject(v) && Object.values(v).every(Array.isArray) },
  focus: {
    empty: () => ({}),
    isValid: (v) => isObject(v) && Object.values(v).every((list) => Array.isArray(list) && list.every(isSession)),
  },
  quizzes: { empty: () => [], isValid: (v) => Array.isArray(v) && v.every(isObject) },
  activity: { empty: () => ({}), isValid: (v) => isObject(v) && Object.values(v).every(isObject) },
};

export class StorageError extends Error {}

export const createDb = (storage) => {
  const listeners = new Set();

  const read = (name) => {
    const { empty, isValid } = STORES[name];
    try {
      const raw = storage.getItem(PREFIX + name);
      const value = raw === null ? undefined : JSON.parse(raw);
      return value !== undefined && isValid(value) ? value : empty();
    } catch {
      return empty();
    }
  };

  const write = (name, value) => {
    try {
      storage.setItem(PREFIX + name, JSON.stringify(value));
    } catch {
      throw new StorageError('Could not save: this browser is out of storage or blocks it.');
    }
    listeners.forEach((listener) => listener(name));
  };

  return {
    read,
    write,
    update: (name, change) => write(name, change(read(name))),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    exportAll: () => ({
      app: 'focusflow',
      version: BACKUP_VERSION,
      exported_at: new Date().toISOString(),
      data: Object.fromEntries(Object.keys(STORES).map((name) => [name, read(name)])),
    }),

    /** Replaces everything. Nothing is written unless the whole file checks out. */
    importAll: (backup) => {
      if (!isObject(backup) || backup.app !== 'focusflow' || !isObject(backup.data)) {
        throw new StorageError('This is not a FocusFlow backup file.');
      }
      if (backup.version !== BACKUP_VERSION) {
        throw new StorageError(`This backup uses version ${backup.version}, which this app cannot read.`);
      }
      const names = Object.keys(STORES).filter((name) => name in backup.data);
      const broken = names.filter((name) => !STORES[name].isValid(backup.data[name]));
      if (broken.length) throw new StorageError(`The backup file is damaged (${broken.join(', ')}).`);

      const before = Object.keys(STORES).map((name) => [name, read(name)]);
      try {
        Object.keys(STORES).forEach((name) => {
          write(name, names.includes(name) ? backup.data[name] : STORES[name].empty());
        });
      } catch (error) {
        before.forEach(([name, value]) => write(name, value));
        throw error;
      }
    },

    clearAll: () => {
      Object.keys(STORES).forEach((name) => storage.removeItem(PREFIX + name));
      listeners.forEach((listener) => listener(null));
    },
  };
};

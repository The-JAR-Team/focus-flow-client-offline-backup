// The single local user. There are no accounts without a server.
import { db } from './localDb';
import { fetchOfflineFile } from './offlineFiles';

export const getCurrentUser = async () => {
  const { user } = await fetchOfflineFile('user_info.json');
  const { first_name = user.first_name, last_name = user.last_name } = db.read('profile');
  return { ...user, first_name, last_name };
};

export const saveProfile = async ({ first_name, last_name }) => {
  const first = first_name.trim();
  if (!first) throw new Error('Please enter a first name.');
  db.write('profile', { first_name: first, last_name: last_name.trim() });
  return getCurrentUser();
};

const DEFAULT_SETTINGS = { attention: 'gaze', sensitivity: 7, scoreInterval: 2 };

export const getSettings = () => ({ ...DEFAULT_SETTINGS, ...db.read('settings') });

export const saveSettings = (changes) => {
  try {
    db.update('settings', (settings) => ({ ...settings, ...changes }));
  } catch (error) {
    console.warn('Settings were not saved:', error.message);
  }
};

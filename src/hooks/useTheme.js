import { useSyncExternalStore } from 'react';
import { resolveTheme } from '../offline/theme';
import { db } from '../services/localDb';
import { getSettings, saveSettings } from '../services/profileService';

const devicePrefersDark = window.matchMedia('(prefers-color-scheme: dark)');

const subscribe = (listener) => {
  const unsubscribe = db.subscribe(listener);
  devicePrefersDark.addEventListener('change', listener);
  return () => {
    unsubscribe();
    devicePrefersDark.removeEventListener('change', listener);
  };
};

const getChoice = () => getSettings().theme || 'system';
const getTheme = () => resolveTheme(getChoice(), devicePrefersDark.matches);
const setTheme = (theme) => saveSettings({ theme });

/** `theme` is what is shown, `choice` what was picked (it may be "system"). */
export default function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme);
  const choice = useSyncExternalStore(subscribe, getChoice);
  return { theme, choice, setTheme };
}

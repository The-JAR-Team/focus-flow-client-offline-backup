import { useCallback, useEffect, useRef, useState } from 'react';
import { saveProgress } from '../services/activityService';

const SAVE_EVERY_MS = 5000;

/** Follows the player's clock and remembers how far the viewer got. */
export default function usePlaybackProgress({ videoId, playerRef, isPlaying, startTime, onSave }) {
  const [currentTime, setCurrentTime] = useState(startTime);
  const position = useRef({ time: startTime, duration: 0, watched: 0, hasPlayed: false });
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  });

  const save = useCallback(() => {
    const { time, duration, watched, hasPlayed } = position.current;
    if (!hasPlayed) return; // never overwrite saved progress by just opening a video
    position.current.watched = 0;
    saveProgress(videoId, { currentTime: time, duration, watchedSeconds: watched });
    onSaveRef.current?.();
  }, [videoId]);

  const sync = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    position.current.time = player.getCurrentTime() || 0;
    position.current.duration = player.getDuration() || position.current.duration;
    setCurrentTime(position.current.time);
  }, [playerRef]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    position.current.hasPlayed = true;
    let lastTick = Date.now();
    let lastSave = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      position.current.watched += (now - lastTick) / 1000;
      lastTick = now;
      sync();
      if (now - lastSave >= SAVE_EVERY_MS) {
        lastSave = now;
        save();
      }
    }, 1000);
    return () => {
      clearInterval(timer);
      save(); // paused, ended or left the page
    };
  }, [isPlaying, save, sync]);

  return { currentTime, sync };
}

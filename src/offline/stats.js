// Pure calculations over the locally recorded activity.
import { formatClock } from './content.js';

/** Local calendar day, e.g. "2026-12-26". */
export const dayKey = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const previousDay = (key) => {
  const [year, month, day] = key.split('-').map(Number);
  return dayKey(new Date(year, month - 1, day - 1));
};

const isActive = (day) => Boolean(day && (day.watchSeconds > 0 || day.questions > 0 || day.quizzes > 0));

/** Consecutive active days up to today. Today not being active yet does not break it. */
export const learningStreak = (activity, today = new Date()) => {
  let key = dayKey(today);
  if (!isActive(activity[key])) key = previousDay(key);
  let streak = 0;
  while (isActive(activity[key])) {
    streak += 1;
    key = previousDay(key);
  }
  return streak;
};

export const mostActiveWeekday = (activity) => {
  const totals = {};
  Object.entries(activity).forEach(([key, day]) => {
    if (!isActive(day)) return;
    const [year, month, date] = key.split('-').map(Number);
    const weekday = new Date(year, month - 1, date).toLocaleDateString('en-US', { weekday: 'long' });
    totals[weekday] = (totals[weekday] || 0) + (day.watchSeconds || 0) + 60 * (day.questions || 0);
  });
  return Object.entries(totals).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

/** The subject with the most watched time. */
export const favoriteSubject = (videos) => {
  const totals = {};
  videos.forEach((video) => {
    const watched = video.watch_item?.watched_seconds || 0;
    if (video.subject && watched) totals[video.subject] = (totals[video.subject] || 0) + watched;
  });
  return Object.entries(totals).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

const FINISHED = 0.97; // end screens and credits do not need watching

/** Where in the video the viewer is, 0 to 1. */
export const positionFraction = (watchItem) =>
  (watchItem?.duration ? Math.min(1, watchItem.current_time / watchItem.duration) : 0);

export const isFinished = (watchItem) => positionFraction(watchItem) >= FINISHED;

/** Started, and not at the end. */
export const isInProgress = (watchItem) =>
  Boolean(watchItem) && watchItem.current_time >= 5 && !isFinished(watchItem);

/** For progress bars: a video that was once finished stays full. */
export const watchedFraction = (watchItem) =>
  (watchItem?.completed ? 1 : positionFraction(watchItem));

/**
 * Average the focus samples of each session into at most `maxBins` slices of
 * the video. Slices nobody watched stay null rather than looking like 0% focus.
 */
export const binSessions = (sessions, durationSeconds, maxBins = 90) => {
  const lastSample = Math.max(0, ...sessions.flatMap((s) => s.points.map(([time]) => time)));
  const duration = Math.max(1, durationSeconds || 0, lastSample + 1);
  const binSize = Math.max(1, Math.ceil(duration / maxBins));
  const binCount = Math.ceil(duration / binSize);

  return {
    labels: Array.from({ length: binCount }, (_, i) => formatClock(i * binSize)),
    series: sessions.map((session) => {
      const bins = Array.from({ length: binCount }, () => ({ sum: 0, count: 0 }));
      session.points.forEach(([time, score]) => {
        const bin = bins[Math.min(binCount - 1, Math.floor(time / binSize))];
        bin.sum += score;
        bin.count += 1;
      });
      return bins.map((bin) => (bin.count ? Math.round((bin.sum / bin.count) * 100) : null));
    }),
  };
};

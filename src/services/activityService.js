// What the server used to log: watch progress, focus scores, answers, quizzes.
import { dayKey, isFinished, isInProgress } from '../offline/stats';
import { db } from './localDb';

const MAX_SESSIONS_PER_VIDEO = 5;
const MAX_QUIZ_RESULTS = 200;

/** Background logging must never break playback, e.g. when storage is full. */
const quietly = (action) => {
  try {
    action();
  } catch (error) {
    console.warn('Activity was not saved:', error.message);
  }
};

const addToToday = (changes) => db.update('activity', (activity) => {
  const key = dayKey();
  const day = { ...activity[key] };
  Object.entries(changes).forEach(([name, amount]) => { day[name] = (day[name] || 0) + amount; });
  return { ...activity, [key]: day };
});

export const getProgress = (videoId) => db.read('progress')[videoId] || null;

/** Where to start playing: the saved spot, or the start once it was finished. */
export const getResumeTime = (videoId) => {
  const progress = getProgress(videoId);
  return isInProgress(progress) ? progress.current_time : 0;
};

export const saveProgress = (videoId, { currentTime, duration, watchedSeconds = 0 }) => quietly(() => {
  const known = db.read('progress')[videoId] || {};
  const position = {
    current_time: Math.round(currentTime),
    duration: Math.round(duration || known.duration || 0),
  };
  db.update('progress', (all) => ({
    ...all,
    [videoId]: {
      ...position,
      completed: Boolean(known.completed) || isFinished(position),
      watched_seconds: Math.round((known.watched_seconds || 0) + watchedSeconds),
      last_updated: new Date().toISOString(),
    },
  }));
  if (watchedSeconds > 0) addToToday({ watchSeconds: watchedSeconds });
});

export const getAnsweredIds = (videoId) => db.read('answered')[videoId] || [];

export const recordAnswer = (videoId, questionId, isCorrect) => quietly(() => {
  addToToday({ questions: 1, ...(isCorrect ? { correct: 1 } : {}) });
  if (isCorrect) {
    db.update('answered', (all) => ({
      ...all,
      [videoId]: [...new Set([...(all[videoId] || []), questionId])],
    }));
  }
});

export const resetAnswered = (videoId) => quietly(() => {
  db.update('answered', (all) => {
    const rest = { ...all };
    delete rest[videoId];
    return rest;
  });
});

export const getFocusSessions = (videoId) => db.read('focus')[videoId] || [];

/** Store [videoTime, score] samples of one viewing, newest session last. */
export const saveFocusSession = (videoId, session) => quietly(() => {
  if (!session.points.length) return;
  db.update('focus', (all) => ({
    ...all,
    [videoId]: [...(all[videoId] || []).filter((s) => s.id !== session.id), session]
      .slice(-MAX_SESSIONS_PER_VIDEO),
  }));
});

export const getQuizResults = () => db.read('quizzes');

export const saveQuizResult = (result) => quietly(() => {
  db.update('quizzes', (all) => [...all, { ...result, finished_at: new Date().toISOString() }]
    .slice(-MAX_QUIZ_RESULTS));
  addToToday({ quizzes: 1 });
});

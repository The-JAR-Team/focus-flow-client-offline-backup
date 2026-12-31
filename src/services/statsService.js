import { GENERIC, listVideos } from '../offline/library';
import {
  favoriteSubject, learningStreak, mostActiveWeekday,
} from '../offline/stats';
import { getQuizResults } from './activityService';
import { loadLibrary } from './libraryService';
import { db } from './localDb';
import { getCurrentUser } from './profileService';

const byLastWatched = (a, b) =>
  new Date(b.watch_item.last_updated) - new Date(a.watch_item.last_updated);

/** Everything the account page shows, from local data only. */
export const loadAccount = async () => {
  const [user, library] = await Promise.all([getCurrentUser(), loadLibrary()]);
  const videos = listVideos(library);
  const mine = library.playlists.filter((p) => p.playlist_owner_id === user.user_id);
  const watched = videos.filter((v) => v.watch_item).sort(byLastWatched);
  const quizzes = getQuizResults();
  const activity = db.read('activity');
  const answered = Object.values(activity).reduce((sum, day) => sum + (day.questions || 0), 0);
  const correct = Object.values(activity).reduce((sum, day) => sum + (day.correct || 0), 0);

  return {
    user,
    videoCount: videos.length,
    playlistCount: library.playlists.filter((p) => p.playlist_name !== GENERIC).length,
    myVideoCount: listVideos({ playlists: mine }).length,
    myPlaylists: mine.filter((p) => p.playlist_name !== GENERIC),
    watchSeconds: watched.reduce((sum, v) => sum + (v.watch_item.watched_seconds || 0), 0),
    recentVideos: watched.slice(0, 6),
    quizCount: quizzes.length,
    recentQuizzes: quizzes.slice(-6).reverse(),
    answered,
    correct,
    streak: learningStreak(activity),
    activeDay: mostActiveWeekday(activity),
    favoriteSubject: favoriteSubject(videos),
  };
};

/** The dashboard's sections. */
export const loadDashboard = async () => {
  const [user, library] = await Promise.all([getCurrentUser(), loadLibrary()]);
  const isMine = (p) => p.playlist_owner_id === user.user_id;
  const generic = library.playlists.filter((p) => p.playlist_name === GENERIC);
  const named = library.playlists.filter((p) => p.playlist_name !== GENERIC);
  return {
    user,
    recentVideos: listVideos(library).filter((v) => v.watch_item).sort(byLastWatched),
    myPlaylists: named.filter(isMine),
    otherPlaylists: named.filter((p) => !isMine(p)),
    myVideos: generic.filter(isMine).flatMap((p) => p.playlist_items),
    otherVideos: generic.filter((p) => !isMine(p)).flatMap((p) => p.playlist_items),
  };
};

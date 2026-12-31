// Quizzes and summaries that ship with the app.
import {
  LANGUAGES, contentFileName, extractQuestions, extractSummary, normalizeQuestions,
} from '../offline/content';
import { fetchOfflineFile } from './offlineFiles';

/** { [youtubeId]: { questions: { English: 28 }, summary: ['English'] } } */
export const fetchContentIndex = async () => (await fetchOfflineFile('content-index.json')).videos;

const NOTHING = { questions: {}, summary: [] };

export const contentFor = (index, videoId) => index?.[videoId] || NOTHING;
export const hasQuiz = (index, videoId) => Object.keys(contentFor(index, videoId).questions).length > 0;
export const hasSummary = (index, videoId) => contentFor(index, videoId).summary.length > 0;

/** Questions in both languages; a language without any is an empty list. */
export const fetchQuestions = async (videoId) => {
  const available = contentFor(await fetchContentIndex(), videoId).questions;
  const entries = await Promise.all(LANGUAGES.map(async (language) => {
    if (!available[language]) return [language, []];
    const data = await fetchOfflineFile(contentFileName(videoId, 'questions', language));
    return [language, normalizeQuestions(extractQuestions(data), language)];
  }));
  return Object.fromEntries(entries);
};

export const fetchSummaryLanguages = async (videoId) =>
  contentFor(await fetchContentIndex(), videoId).summary;

/** The summary, or null when there is none in that language. */
export const fetchVideoSummary = async (videoId, language) => {
  if (!(await fetchSummaryLanguages(videoId)).includes(language)) return null;
  return extractSummary(await fetchOfflineFile(contentFileName(videoId, 'summary', language)));
};

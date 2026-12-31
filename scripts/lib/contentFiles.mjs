// Reading and writing public/offline for the scripts and tests.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import {
  contentFileName, extractQuestions, parseContentFileName, parseTimestamp, validateContent,
} from '../../src/offline/content.js';
import { listVideos } from '../../src/offline/library.js';

const offline = new URL('../../public/offline/', import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, offline), 'utf8'));

export const libraryVideos = () => listVideos(read('accessible..json'));

export const contentExists = (videoId, type, language) =>
  existsSync(new URL(contentFileName(videoId, type, language), offline));

export const writeContent = (videoId, type, language, data) =>
  writeFileSync(new URL(contentFileName(videoId, type, language), offline), `${JSON.stringify(data)}\n`);

/** Tells the app which videos have a quiz or summary, and in which languages. */
export const buildContentIndex = () => {
  const videos = {};
  readdirSync(offline).sort().forEach((name) => {
    const file = parseContentFileName(name);
    if (!file) return;
    videos[file.videoId] ||= { questions: {}, summary: [] };
    if (file.type === 'summary') videos[file.videoId].summary.push(file.language);
    else videos[file.videoId].questions[file.language] = extractQuestions(read(name)).length;
  });
  return videos;
};

export const writeContentIndex = () => {
  const videos = buildContentIndex();
  writeFileSync(new URL('content-index.json', offline), `${JSON.stringify({ videos })}\n`);
  return videos;
};

const OTHER_FILES = ['accessible..json', 'user_info.json', 'content-index.json'];

/** Every problem in the bundled content, as "file: problem". */
export const findContentProblems = () => {
  const lengths = Object.fromEntries(libraryVideos()
    .map((video) => [video.external_id, parseTimestamp(video.length)]));
  return readdirSync(offline).filter((name) => !OTHER_FILES.includes(name)).flatMap((name) => {
    const file = parseContentFileName(name);
    if (!file) return [`${name}: unrecognised file name`];
    if (!(file.videoId in lengths)) return [`${name}: no such video in the library`];
    return validateContent(read(name), { ...file, durationSeconds: lengths[file.videoId] })
      .map((problem) => `${name}: ${problem}`);
  });
};

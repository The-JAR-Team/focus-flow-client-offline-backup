// YouTube captions, cached in .cache/transcripts so each video is fetched once.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { YoutubeTranscript } from 'youtube-transcript';
import { formatTimestamp } from '../../src/offline/content.js';

const cache = new URL('../../.cache/transcripts/', import.meta.url);
const LINE_SECONDS = 8;

const fetchCaptions = async (videoId) => {
  try {
    return await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' });
  } catch {
    return YoutubeTranscript.fetchTranscript(videoId); // whichever language exists
  }
};

/** [{ start, text }] with start in seconds. Throws when the video has no captions. */
export const getTranscript = async (videoId, durationSeconds) => {
  const file = new URL(`${videoId}.json`, cache);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));

  const captions = await fetchCaptions(videoId);
  // Depending on which source YouTube answers with, offsets are in seconds or milliseconds.
  const scale = captions.at(-1).offset > durationSeconds * 2 ? 1000 : 1;

  // Captions change every 2-3 seconds; longer lines carry fewer timestamps.
  const lines = [];
  captions.forEach(({ offset, text }) => {
    const start = offset / scale;
    const line = lines.at(-1);
    const clean = text.replace(/\s+/g, ' ').trim();
    if (line && start - line.start < LINE_SECONDS) line.text += ` ${clean}`;
    else lines.push({ start, text: clean });
  });

  mkdirSync(cache, { recursive: true });
  writeFileSync(file, JSON.stringify(lines));
  return lines;
};

export const formatLines = (lines) =>
  lines.map(({ start, text }) => `[${formatTimestamp(start)}] ${text}`).join('\n');

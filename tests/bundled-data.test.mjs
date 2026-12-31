import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { findContentProblems, libraryVideos } from '../scripts/lib/contentFiles.mjs';
import { parseTimestamp } from '../src/offline/content.js';

const library = JSON.parse(readFileSync(new URL('../public/offline/accessible..json', import.meta.url), 'utf8'));

const assertUnique = (values, what) => {
  const repeated = values.filter((value, i) => values.indexOf(value) !== i);
  assert.deepEqual(repeated, [], `repeated ${what}`);
};

test('playlist and item ids are unique', () => {
  assertUnique(library.playlists.map((p) => p.playlist_id), 'playlist ids');
  assertUnique(library.playlists.flatMap((p) => p.playlist_items.map((i) => i.playlist_item_id)), 'item ids');
});

test('every video has a playable id, a title and a length', () => {
  libraryVideos().forEach((video) => {
    assert.match(video.external_id, /^[\w-]{11}$/);
    assert.ok(video.video_name, video.external_id);
    assert.ok(parseTimestamp(video.length) > 0, `${video.external_id}: ${video.length}`);
  });
});

test('every quiz and summary file is valid', () => {
  assert.deepEqual(findContentProblems(), []);
});

test('every model the app offers is included', () => {
  const config = readFileSync(new URL('../src/config/modelConfig.js', import.meta.url), 'utf8');
  const files = [...config.matchAll(/['"]([\w.-]+\.onnx)['"]/g)].map((match) => match[1]);
  assert.ok(files.length > 0);
  files.forEach((file) => assert.ok(existsSync(new URL(`../public/models/${file}`, import.meta.url)), file));
});

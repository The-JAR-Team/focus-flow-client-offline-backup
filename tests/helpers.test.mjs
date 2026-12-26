import assert from 'node:assert/strict';
import test from 'node:test';
import { pickQuestion, shuffledAnswers } from '../src/offline/questions.js';
import {
  binSessions, dayKey, favoriteSubject, isFinished, isInProgress, learningStreak, watchedFraction,
} from '../src/offline/stats.js';
import { playlistSummaryText } from '../src/offline/summaryText.js';
import { extractVideoId } from '../src/offline/youtube.js';

const q = (id, start, end) => ({ q_id: id, question_origin: start, question_explanation_end: end });

test('only questions whose answer was already explained are asked, newest first', () => {
  const list = [q('a', '00:00:10', '00:00:20'), q('b', '00:00:30', '00:00:40'), q('c', '00:01:00', '00:01:10')];
  assert.equal(pickQuestion(list, 15, []), null);
  assert.equal(pickQuestion(list, 50, []).q_id, 'b');
  assert.equal(pickQuestion(list, 50, ['b']).q_id, 'a');
  assert.equal(pickQuestion(list, 50, [], 'b').q_id, 'a');
  assert.equal(pickQuestion(list, 50, ['a'], 'b').q_id, 'b'); // nothing else left
  assert.equal(pickQuestion([q('d', '00:00:10', undefined)], 24, []), null); // no end: allow 15 s
  assert.equal(pickQuestion([q('d', '00:00:10', undefined)], 25, []).q_id, 'd');
});

test('shuffled answers keep track of the right one', () => {
  const answers = shuffledAnswers({ answer1: 'yes', answer2: 'no', answer3: 'maybe', answer4: 'never' }, () => 0);
  assert.equal(answers.length, 4);
  assert.notEqual(answers[0].text, 'yes');
  assert.deepEqual(answers.filter((a) => a.isCorrect).map((a) => a.text), ['yes']);
});

test('YouTube links', () => {
  const id = 'wfYbgdo8e-8';
  for (const link of [
    id, ` ${id} `, `https://www.youtube.com/watch?v=${id}&t=5s`, `youtu.be/${id}?si=x`, `https://m.youtube.com/shorts/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`, `https://youtube.com/live/${id}`, `https://music.youtube.com/watch?list=x&v=${id}`,
  ]) assert.equal(extractVideoId(link), id, link);
  for (const link of ['', 'hello', `https://evil.example/watch?v=${id}`, 'https://youtube.com/watch?v=short', 'https://youtube.com/@channel']) {
    assert.equal(extractVideoId(link), '', link);
  }
});

test('streaks cross months and forgive a day that has only started', () => {
  const active = { watchSeconds: 60 };
  const activity = { '2026-02-27': active, '2026-02-28': active, '2026-03-01': active, '2026-02-25': active };
  assert.equal(learningStreak(activity, new Date(2026, 2, 1, 9)), 3);
  assert.equal(learningStreak(activity, new Date(2026, 2, 2, 9)), 3);
  assert.equal(learningStreak(activity, new Date(2026, 2, 3, 9)), 0);
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('progress and favourite subject', () => {
  const watched = (current_time, extra) => ({ current_time, duration: 100, ...extra });
  assert.equal(isInProgress(watched(3)), false);
  assert.equal(isInProgress(watched(50)), true);
  assert.equal(isInProgress(watched(98)), false);
  assert.equal(isFinished(watched(98)), true);
  assert.equal(isInProgress(null), false);
  assert.equal(watchedFraction(watched(10, { completed: true })), 1);
  assert.equal(watchedFraction(null), 0);
  assert.equal(favoriteSubject([
    { subject: 'Space', watch_item: { watched_seconds: 5 } }, { subject: 'Art', watch_item: { watched_seconds: 50 } }, { subject: 'Space', watch_item: null },
  ]), 'Art');
  assert.equal(favoriteSubject([]), null);
});

test('chart slices average their samples and stay empty where nobody watched', () => {
  const { labels, series } = binSessions([{ points: [[0, 0.5], [1, 1], [100, 0.2]] }], 120, 12);
  assert.equal(labels.length, series[0].length);
  assert.equal(series[0][0], 75);
  assert.equal(series[0][1], null);
  assert.equal(series[0][Math.floor(100 / 10)], 20);
});

test('copied summary text', () => {
  const summary = {
    summary: {
      Subject: [{
        subject_title: 'Start', subject_overall_summary: 'It begins.', subject_start_time: '00:00:00', subject_end_time: '00:01:00',
        sub_summaries: [{ properties: [{ summary_text: 'A point', source_start_time: '00:00:05', source_end_time: '00:00:09' }] }],
      }],
    },
  };
  const text = playlistSummaryText({ playlist_name: 'Fun' }, 'English', [{ video: { video_name: 'One', subject: 'Art', length: '1:00' }, summary }]);
  assert.match(text, /Fun[\s\S]*One[\s\S]*It begins\.[\s\S]*A point/);
  assert.doesNotMatch(text, /undefined/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  contentFileName, detectLanguage, extractSummary, formatClock, formatTimestamp,
  normalizeQuestions, parseContentFileName, parseTimestamp, validateContent,
} from '../src/offline/content.js';

const question = (overrides = {}) => ({
  q_id: 'q1', question: 'What is it?', answer1: 'a', answer2: 'b', answer3: 'c', answer4: 'd',
  question_origin: '00:00:10', question_explanation_end: '00:00:20', ...overrides,
});
const quiz = (questions, overrides = {}) => ({
  video_questions: { youtube_id: 'arj7oStGLkU', language: 'English', questions, ...overrides },
});
const where = { videoId: 'arj7oStGLkU', type: 'questions', language: 'English', durationSeconds: 60 };

test('file names survive a round trip, also for ids with - and _', () => {
  const name = contentFileName('a-b_c-d_e-f', 'summary', 'Hebrew');
  assert.deepEqual(parseContentFileName(name), { videoId: 'a-b_c-d_e-f', type: 'summary', language: 'Hebrew' });
  assert.equal(parseContentFileName('user_info.json'), null);
});

test('timestamps', () => {
  assert.equal(parseTimestamp('01:02:03'), 3723);
  assert.equal(parseTimestamp('2:03'), 123);
  assert.equal(parseTimestamp(7), 7);
  for (const bad of ['', 'soon', null, undefined, '1:2:3:4']) assert.ok(Number.isNaN(parseTimestamp(bad)));
  assert.equal(formatTimestamp(3723.9), '01:02:03');
  assert.equal(formatClock(3723), '1:02:03');
  assert.equal(formatClock(245), '4:05');
});

test('Hebrew with English terms still counts as Hebrew', () => {
  assert.equal(detectLanguage('מהו Rational Decision-Maker לפי הדובר בהרצאה?'), 'Hebrew');
  assert.equal(detectLanguage('What is it?'), 'English');
  assert.equal(detectLanguage('123'), null);
});

test('questions are sorted and never share an id', () => {
  const list = [
    question({ question_origin: '00:20:00' }), question(), question(), question({ q_id: 'q2', question_origin: '00:00:05' }),
  ];
  const english = normalizeQuestions(list, 'English');
  assert.deepEqual(english.map((q) => q.question_origin), ['00:00:05', '00:00:10', '00:00:10', '00:20:00']);
  const ids = [...english, ...normalizeQuestions(list, 'Hebrew')].map((q) => q.q_id);
  assert.equal(new Set(ids).size, ids.length);
});

test('a summary without subjects is rejected', () => {
  assert.equal(extractSummary({ video_summary: {} }), null);
  assert.equal(extractSummary(null), null);
});

test('validation accepts good files and names each problem', () => {
  assert.deepEqual(validateContent(quiz([question()]), where), []);
  const problems = (data, at = where) => validateContent(data, at).join('\n');
  assert.match(problems(quiz([])), /no questions/);
  assert.match(problems(quiz([question()], { youtube_id: 'other' })), /youtube_id is other/);
  assert.match(problems(quiz([question({ answer4: '' })])), /missing an answer/);
  assert.match(problems(quiz([question({ answer2: 'a' })])), /duplicate answers/);
  assert.match(problems(quiz([question({ question_origin: '00:05:00' })])), /after the end/);
  assert.match(problems(quiz([question({ question_origin: 'later' })])), /unreadable timestamp/);
  assert.match(problems(quiz([question()], { language: 'Hebrew' }), { ...where, language: 'Hebrew' }), /written in English/);
  assert.match(problems({}, { ...where, type: 'summary' }), /no summary subjects/);
});

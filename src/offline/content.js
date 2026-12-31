// Pure helpers for the bundled quiz / summary files. No browser or Vite APIs in
// here, so the app, the generator script and the tests can all share it.

export const LANGUAGES = ['English', 'Hebrew'];
export const CONTENT_TYPES = ['questions', 'summary'];

export const contentFileName = (videoId, type, language) =>
  `${videoId}${type}=${language}.json`;

const CONTENT_FILE = /^([A-Za-z0-9_-]{11})(questions|summary)=(English|Hebrew)\.json$/;

export const parseContentFileName = (name) => {
  const match = CONTENT_FILE.exec(name);
  return match ? { videoId: match[1], type: match[2], language: match[3] } : null;
};

/** "HH:MM:SS", "MM:SS" or "SS" -> seconds. Returns NaN when it cannot be read. */
export const parseTimestamp = (value) => {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(value.trim())) return NaN;
  return value.trim().split(':').reduce((total, part) => total * 60 + Number(part), 0);
};

export const formatTimestamp = (seconds) => {
  const total = Math.max(0, Math.floor(seconds || 0));
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
};

/** For display: "4:05" or "1:02:03". */
export const formatClock = (seconds) => {
  const [hours, minutes, rest] = formatTimestamp(seconds).split(':');
  return Number(hours) ? `${Number(hours)}:${minutes}:${rest}` : `${Number(minutes)}:${rest}`;
};

/** A stored video length for display: "0:07:08" -> "7:08". */
export const shortLength = (length) => {
  const seconds = parseTimestamp(length);
  return Number.isNaN(seconds) ? length : formatClock(seconds);
};

/** Two stored timestamps for display: "0:00 – 3:18". */
export const formatRange = (from, to) => `${shortLength(from)} – ${shortLength(to)}`;

export const countOf = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** Which language a piece of text is actually written in. */
export const detectLanguage = (text) => {
  const hebrew = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (hebrew + latin === 0) return null;
  // Hebrew text about technical topics often keeps English terms, hence 30%.
  return hebrew / (hebrew + latin) > 0.3 ? 'Hebrew' : 'English';
};

export const extractQuestions = (data) => [
  ...(data?.video_questions?.questions || []),
  ...(data?.generic_questions?.questions || []),
  ...(data?.subject_questions?.questions || []),
];

/**
 * Sort by time and give every question an id that is unique for the video.
 *
 * Long videos were generated in chunks that each restarted at "q1", so raw ids
 * repeat, and "q1" in English is not the same question as "q1" in Hebrew.
 * Answering one used to mark all of its namesakes as answered.
 */
export const normalizeQuestions = (questions, language) => {
  const seen = new Map();
  const prefix = language === 'Hebrew' ? 'he' : 'en';
  return [...questions]
    .map((question) => ({ question, start: parseTimestamp(question.question_origin) || 0 }))
    .sort((a, b) => a.start - b.start)
    .map(({ question }) => {
      const base = `${prefix}:${question.q_id}@${question.question_origin}`;
      const count = seen.get(base) || 0;
      seen.set(base, count + 1);
      return { ...question, q_id: count ? `${base}#${count + 1}` : base };
    });
};

/** Files are stored as { video_summary: { summary: { Subject: [] } } }. */
export const extractSummary = (data) => {
  const summary = data?.video_summary || data;
  return Array.isArray(summary?.summary?.Subject) ? summary : null;
};

const ANSWER_KEYS = ['answer1', 'answer2', 'answer3', 'answer4'];

/** Problems with one content file, as readable strings. Empty means valid. */
export const validateContent = (data, { videoId, type, language, durationSeconds }) => {
  const problems = [];
  const texts = [];
  const checkTime = (value, label) => {
    const seconds = parseTimestamp(value);
    if (Number.isNaN(seconds)) problems.push(`${label}: unreadable timestamp ${JSON.stringify(value)}`);
    else if (durationSeconds && seconds > durationSeconds + 5) {
      problems.push(`${label}: ${value} is after the end of the video`);
    }
  };

  if (type === 'questions') {
    const block = data?.video_questions;
    const questions = extractQuestions(data);
    if (!questions.length) problems.push('no questions');
    if (block?.youtube_id !== videoId) problems.push(`youtube_id is ${block?.youtube_id}`);
    if (block?.language !== language) problems.push(`language field is ${block?.language}`);
    questions.forEach((q, i) => {
      const label = `question ${i + 1}`;
      if (!q.q_id) problems.push(`${label}: missing q_id`);
      if (!q.question) problems.push(`${label}: missing text`);
      const answers = ANSWER_KEYS.map((key) => q[key]);
      if (answers.some((answer) => !answer)) problems.push(`${label}: missing an answer`);
      else if (new Set(answers).size !== answers.length) problems.push(`${label}: duplicate answers`);
      checkTime(q.question_origin, label);
      checkTime(q.question_explanation_end, label);
      texts.push(q.question || '');
    });
  } else {
    const summary = extractSummary(data);
    if (!summary || !summary.summary.Subject.length) return ['no summary subjects'];
    if (summary.youtube_id !== videoId) problems.push(`youtube_id is ${summary.youtube_id}`);
    if (summary.language !== language) problems.push(`language field is ${summary.language}`);
    summary.summary.Subject.forEach((subject, i) => {
      const label = `subject ${i + 1}`;
      if (!subject.subject_title || !subject.subject_overall_summary) problems.push(`${label}: missing text`);
      checkTime(subject.subject_start_time, label);
      checkTime(subject.subject_end_time, label);
      texts.push(subject.subject_title || '', subject.subject_overall_summary || '');
    });
  }

  const actual = detectLanguage(texts.join(' '));
  if (actual && actual !== language) problems.push(`text is written in ${actual}`);
  return problems;
};

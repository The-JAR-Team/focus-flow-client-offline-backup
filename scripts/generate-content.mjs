// Writes the missing quizzes and summaries in public/offline with Claude.
//   npm run generate -- --dry-run
//   npm run generate -- --video=arj7oStGLkU --type=questions --lang=Hebrew --force
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import Anthropic from '@anthropic-ai/sdk';
import {
  CONTENT_TYPES, LANGUAGES, parseTimestamp, validateContent,
} from '../src/offline/content.js';
import { contentExists, libraryVideos, writeContent, writeContentIndex } from './lib/contentFiles.mjs';
import { SYSTEM, questionsRequest, summaryRequest } from './lib/prompts.mjs';
import { getTranscript } from './lib/transcripts.mjs';

const MODEL = 'claude-sonnet-5-6';
const PRICE = { input: 2, output: 10 }; // USD per million tokens
const CHUNK_SECONDS = 20 * 60;
const PARALLEL_REQUESTS = 6;

const { values: args } = parseArgs({
  options: {
    video: { type: 'string' },
    type: { type: 'string', default: CONTENT_TYPES.join() },
    lang: { type: 'string', default: LANGUAGES.join() },
    force: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});

const pick = (value, allowed, name) => value.split(',').map((item) => {
  if (!allowed.includes(item)) throw new Error(`--${name} must be one of: ${allowed.join(', ')}`);
  return item;
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, Math.round(value)));

/** Long videos get their questions in parts, so that no stretch is skipped. */
const splitLines = (lines) => {
  const total = Math.max(1, Math.round(lines.at(-1).start / CHUNK_SECONDS));
  const size = Math.ceil(lines.length / total);
  return Array.from({ length: total }, (_, i) => lines.slice(i * size, (i + 1) * size))
    .filter((chunk) => chunk.length);
};

const usage = { input: 0, output: 0 };
let client;

const ask = async ({ prompt, schema }) => {
  const message = await client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    system: SYSTEM,
    output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content: prompt }],
    // Safety filters sometimes stop harmless topics (viruses, for one). Let
    // the API hand such a request to another model instead of failing it.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  }).finalMessage();

  usage.input += message.usage.input_tokens;
  usage.output += message.usage.output_tokens;
  if (message.model !== MODEL) console.warn(`  (answered by ${message.model})`);
  if (message.stop_reason !== 'end_turn') throw new Error(`Claude stopped early: ${message.stop_reason}`);
  return JSON.parse(message.content.findLast((block) => block.type === 'text').text);
};

const generators = {
  questions: async (video, lines, language) => {
    const parts = await Promise.all(splitLines(lines).map((chunk) => {
      const minutes = (chunk.at(-1).start - chunk[0].start) / 60;
      return ask(questionsRequest({ video, lines: chunk, language, count: clamp(minutes * 2, 4, 30) }));
    }));
    const questions = parts.flatMap((part) => part.questions)
      .map((question, i) => ({ q_id: `q${i + 1}`, ...question }));
    return {
      status: 'success',
      video_questions: { language, questions, youtube_id: video.external_id },
    };
  },
  summary: async (video, lines, language) => {
    const { subjects } = await ask(summaryRequest({
      video, lines, language, count: clamp(lines.at(-1).start / 150, 2, 12),
    }));
    return {
      status: 'success',
      video_summary: {
        language,
        summary: {
          Subject: subjects.map((subject) => ({
            subject_title: subject.title,
            subject_overall_summary: subject.overall_summary,
            subject_start_time: subject.start_time,
            subject_end_time: subject.end_time,
            sub_summaries: [{
              properties: subject.parts.map((part) => ({
                summary_text: part.summary,
                source_start_time: part.start_time,
                source_end_time: part.end_time,
              })),
            }],
          })),
        },
        youtube_id: video.external_id,
      },
    };
  },
};

const generate = async ({ video, lines, type, language }) => {
  const durationSeconds = parseTimestamp(video.length);
  for (let attempt = 1; ; attempt += 1) {
    try {
      const data = await generators[type](video, lines, language);
      const problems = validateContent(data, {
        videoId: video.external_id, type, language, durationSeconds,
      });
      if (problems.length) throw new Error(problems.slice(0, 3).join('; '));
      writeContent(video.external_id, type, language, data);
      return;
    } catch (error) {
      // The SDK has already retried what can be retried.
      if (error instanceof Anthropic.APIError || attempt === 2) throw error;
      console.warn(`  retrying ${video.video_name} (${type}, ${language}): ${error.message}`);
    }
  }
};

const types = pick(args.type, CONTENT_TYPES, 'type');
const languages = pick(args.lang, LANGUAGES, 'lang');
const videos = libraryVideos().filter((video) => !args.video || args.video.split(',').includes(video.external_id));
if (!videos.length) throw new Error(`No video in the library matches --video=${args.video}`);

const jobs = [];
for (const video of videos) {
  const missing = types.flatMap((type) => languages.map((language) => ({ video, type, language })))
    .filter(({ type, language }) => args.force || !contentExists(video.external_id, type, language));
  if (!missing.length) continue;
  try {
    const lines = await getTranscript(video.external_id, parseTimestamp(video.length));
    jobs.push(...missing.map((job) => ({ ...job, lines })));
  } catch (error) {
    console.warn(`Skipping "${video.video_name}": ${error.message}`);
  }
}

const describe = (job) => `${job.video.video_name} (${job.type}, ${job.language})`;

if (args['dry-run'] || !jobs.length) {
  jobs.forEach((job) => console.log(describe(job)));
  console.log(`${jobs.length} files to generate.`);
} else {
  const envFile = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  if (!process.env.API_KEY_ANTHROPIC) {
    throw new Error('Set API_KEY_ANTHROPIC in .env first (see .env.example).');
  }
  client = new Anthropic({
    apiKey: process.env.API_KEY_ANTHROPIC,
    authToken: null,
    baseURL: 'https://api.anthropic.com', // never send the key to an address set by the shell
    maxRetries: 4,
  });

  const queue = [...jobs];
  const failed = [];
  let fatal = null;
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, async () => {
    while (queue.length && !fatal) {
      const job = queue.shift();
      try {
        await generate(job);
        console.log(`done    ${describe(job)}`);
      } catch (error) {
        failed.push(job);
        console.error(`FAILED  ${describe(job)}: ${error.message}`);
        // A bad key or an empty balance fails every request, so stop asking.
        if ([400, 401, 403].includes(error.status)) fatal = error;
      }
    }
  }));

  writeContentIndex();
  const cost = (usage.input * PRICE.input + usage.output * PRICE.output) / 1e6;
  console.log(`${jobs.length - failed.length - queue.length} of ${jobs.length} files written. `
    + `${usage.input} input and ${usage.output} output tokens, about $${cost.toFixed(2)}.`);
  if (failed.length) process.exitCode = 1;
}

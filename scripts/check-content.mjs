import { findContentProblems } from './lib/contentFiles.mjs';

const problems = findContentProblems();
problems.forEach((problem) => console.error(problem));
console.log(problems.length ? `${problems.length} problems found.` : 'All quiz and summary files are valid.');
process.exitCode = problems.length ? 1 : 0;

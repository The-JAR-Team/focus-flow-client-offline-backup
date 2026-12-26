// Runs before `dev` and `build`. Creates the files in public/ that are derived
// from something else, so they never have to be committed or kept in sync.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { writeContentIndex } from './lib/contentFiles.mjs';

const root = new URL('../', import.meta.url);

// The face tracking model, so the app does not need a CDN for it.
const source = fileURLToPath(new URL('node_modules/@mediapipe/face_mesh/', root));
const target = fileURLToPath(new URL('public/mediapipe/face_mesh/', root));
mkdirSync(target, { recursive: true });
readdirSync(source)
  .filter((file) => file.startsWith('face_mesh'))
  .forEach((file) => cpSync(`${source}/${file}`, `${target}/${file}`));

const index = writeContentIndex();
console.log(`Prepared face tracking files and an index of ${Object.keys(index).length} videos with content.`);

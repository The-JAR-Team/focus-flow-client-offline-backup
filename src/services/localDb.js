import { createDb } from '../offline/db';

/** The browser-local store that stands in for the FocusFlow server. */
export const db = createDb(window.localStorage);

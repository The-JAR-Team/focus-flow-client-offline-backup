import assert from 'node:assert/strict';
import test from 'node:test';
import { createDb } from '../src/offline/db.js';

const createStorage = (limit = Infinity) => {
  const items = new Map();
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      if (value.length > limit) throw new Error('QuotaExceededError');
      items.set(key, value);
    },
    removeItem: (key) => items.delete(key),
  };
};

test('damaged or wrongly shaped values read as empty', () => {
  const storage = createStorage();
  storage.setItem('focusflow:progress', '{oops');
  storage.setItem('focusflow:quizzes', '{"not":"a list"}');
  const db = createDb(storage);
  assert.deepEqual(db.read('progress'), {});
  assert.deepEqual(db.read('quizzes'), []);
});

test('writes notify subscribers until they leave', () => {
  const db = createDb(createStorage());
  const seen = [];
  const leave = db.subscribe((name) => seen.push(name));
  db.update('profile', () => ({ first_name: 'Dana' }));
  leave();
  db.write('settings', {});
  assert.deepEqual(seen, ['profile']);
  assert.deepEqual(db.read('profile'), { first_name: 'Dana' });
});

test('a backup restores into another browser and replaces what was there', () => {
  const from = createDb(createStorage());
  from.write('answered', { abc: ['q1'] });
  const backup = JSON.parse(JSON.stringify(from.exportAll()));
  const to = createDb(createStorage());
  to.write('profile', { first_name: 'Old' });
  to.importAll(backup);
  assert.deepEqual(to.read('answered'), { abc: ['q1'] });
  assert.deepEqual(to.read('profile'), {});
});

test('a bad backup changes nothing', () => {
  const db = createDb(createStorage());
  db.write('profile', { first_name: 'Dana' });
  const good = db.exportAll();
  assert.throws(() => db.importAll({}), /not a FocusFlow backup/);
  assert.throws(() => db.importAll({ ...good, version: 99 }), /version 99/);
  assert.throws(() => db.importAll({ ...good, data: { ...good.data, quizzes: 'x' } }), /damaged \(quizzes\)/);
  assert.deepEqual(db.read('profile'), { first_name: 'Dana' });
});

test('running out of space during an import rolls back', () => {
  const db = createDb(createStorage(200));
  db.write('profile', { first_name: 'Dana' });
  const backup = db.exportAll();
  backup.data = { ...backup.data, profile: { first_name: 'New' }, progress: { a: { note: 'x'.repeat(300) } } };
  assert.throws(() => db.importAll(backup), /out of storage/);
  assert.deepEqual(db.read('profile'), { first_name: 'Dana' });
});

test('clearing leaves other keys alone', () => {
  const storage = createStorage();
  storage.setItem('unrelated', '1');
  const db = createDb(storage);
  db.write('profile', { first_name: 'Dana' });
  db.clearAll();
  assert.deepEqual([...storage.items.keys()], ['unrelated']);
});

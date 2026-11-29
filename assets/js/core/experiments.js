/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
export const EXPERIMENTS_KEY = 'meinsert:experiments';
export const EXPERIMENTS_CHANGED = 'meinsert:experimentsChanged';
let sessionEnabled = false;

export function experimentsEnabled() {
  try {
    return localStorage.getItem(EXPERIMENTS_KEY) === '1';
  } catch {
    return sessionEnabled;
  }
}

export function setExperiments(enabled) {
  sessionEnabled = enabled;
  let persisted = true;
  try {
    if (enabled) localStorage.setItem(EXPERIMENTS_KEY, '1');
    else localStorage.removeItem(EXPERIMENTS_KEY);
  } catch {
    persisted = false;
  }
  window.dispatchEvent(new Event(EXPERIMENTS_CHANGED));
  return persisted;
}

/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
export const EXPERIMENTS_KEY = 'meinsert:experiments';
export const EXPERIMENTS_CHANGED = 'meinsert:experimentsChanged';
let sessionSetting;

function experimentSetting() {
  if (sessionSetting !== undefined) return sessionSetting;
  try { return localStorage.getItem(EXPERIMENTS_KEY); }
  catch { return null; }
}

export function experimentsUnlocked() {
  return ['1', 'off'].includes(experimentSetting());
}

export function experimentsEnabled() {
  return experimentSetting() === '1';
}

export function setExperiments(enabled) {
  const value = enabled ? '1' : 'off';
  let persisted = true;
  try {
    localStorage.setItem(EXPERIMENTS_KEY, value);
    sessionSetting = undefined;
  } catch {
    sessionSetting = value;
    persisted = false;
  }
  window.dispatchEvent(new Event(EXPERIMENTS_CHANGED));
  return persisted;
}

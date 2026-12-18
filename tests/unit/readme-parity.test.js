/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const FILES = ['README.md', 'README-en.md'];
const withoutFences = (text) => text.replace(/```[\s\S]*?```/g, '');
const EXPECTED_H2 = {
  'README.md': [
    'Fitur utama',
    'Format didukung',
    'Mulai cepat',
    'Cara kerja',
    'Privasi dan verifikasi',
    'Keterbatasan',
    'FAQ',
    'Dokumentasi',
    'Pengembangan',
    'Lisensi',
    'Kebijakan penggunaan',
  ],
  'README-en.md': [
    'Key features',
    'Supported formats',
    'Quick start',
    'How it works',
    'Privacy and verification',
    'Limitations',
    'FAQ',
    'Documentation',
    'Development',
    'License',
    'Usage policies',
  ],
};
function headings(text) {
  return withoutFences(text).split('\n').map((line) => {
    const match = line.match(/^(#{1,6})\s+(.*?)\s*$/);
    return match ? { level: match[1].length, text: match[2] } : null;
  }).filter(Boolean);
}
function headingLevels(text) {
  return headings(text).map((heading) => heading.level);
}
function slug(text) {
  return text.trim().toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/ /g, '-');
}
function anchors(text) {
  return new Set(headings(text).map((heading) => slug(heading.text)));
}
function docsLinks(text) {
  const found = new Set();
  const urls = [
    ...[...withoutFences(text).matchAll(/\]\(\s*<?([^\s)]+)>?/g)].map((m) => m[1]),
    ...[...withoutFences(text).matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]),
  ];
  for (const url of urls) {
    const path = url.split(/[#?]/)[0]
      .replace(/^https:\/\/github\.com\/mifada2543\/meinsert\/blob\/main\//, '')
      .replace(/^\.\//, '')
      .replace(/^docs\/(?:en|id)\//, 'docs/');
    if (path.includes('docs/') && path.endsWith('.md')) found.add(path);
  }
  return [...found].sort();
}
function linkTargets(text) {
  const body = withoutFences(text);
  return [
    ...[...body.matchAll(/\]\(\s*<?([^\s)>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)].map((m) => m[1]),
    ...[...body.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]),
    ...[...body.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)].map((m) => m[1]),
  ];
}
test('both READMEs exist and keep the same heading-level sequence', async () => {
  const levels = await Promise.all(FILES.map(async (file) => headingLevels(await read(file))));
  assert.ok(levels[0].length > 0, 'README.md has no Markdown headings');
  assert.deepEqual(levels[0], levels[1], 'README.md and README-en.md must share the same sequence of heading levels');
});
test('READMEs keep the required section order and limitation anchors', async () => {
  for (const file of FILES) {
    const text = await read(file);
    const h1 = headings(text).filter((heading) => heading.level === 1).map((heading) => heading.text);
    const h2 = headings(text).filter((heading) => heading.level === 2).map((heading) => heading.text);
    assert.deepEqual(h1, ['MeInsert'], `${file} must have one H1 title`);
    assert.deepEqual(h2, EXPECTED_H2[file], `${file} must keep the required section order`);
  }
});
test('docs links referenced in one README are referenced in the other', async () => {
  const links = await Promise.all(FILES.map(async (file) => docsLinks(await read(file))));
  assert.deepEqual(links[0], links[1], 'docs/*.md links must be mirrored across both READMEs');
});
test('both READMEs use the custom domain and never the old GitHub Pages host', async () => {
  for (const file of FILES) {
    const text = await read(file);
    assert.doesNotMatch(text, /mifada2543\.github\.io/i);
    assert.ok(text.includes('https://meinsert.my.id/'));
  }
});
test('both READMEs describe shipped features as available, not upcoming', async () => {
  for (const file of FILES) {
    const text = await read(file);
    assert.doesNotMatch(text, /\bcoming\b|\bplanned\b|direncanakan|fase\s*3/i,
      `${file} still describes a shipped feature as upcoming`);
    for (const marker of [
      '?clean=1', 'about.html', 'FEATURES.md', 'npm ci', 'npm run serve', 'npm run test:fast',
    ]) {
      assert.ok(text.includes(marker), `${file} must mention ${marker}`);
    }
  }
});
test('README badges use a dynamic version badge, stay at three badges, and avoid stale metadata', async () => {
  const { version } = JSON.parse(await read('package.json'));
  for (const file of FILES) {
    const text = await read(file);
    const badges = [...withoutFences(text).matchAll(/\[!\[[^\]]*\]\(/g)];
    assert.ok(badges.length > 0, `${file} must include badges`);
    assert.ok(badges.length <= 3, `${file} must include at most three badges`);
    assert.match(text, /img\.shields\.io\/github\/package-json\/v\/mifada2543\/meinsert\b/,
      `${file} must use the dynamic shields.io package version badge`);
    assert.doesNotMatch(text, /img\.shields\.io\/badge\/version-v/i,
      `${file} must not hard-code the app version in a badge`);
    assert.ok(!text.includes(version), `${file} must not hard-code package version ${version}`);
    assert.doesNotMatch(text, /\b20\d{2}\b/, `${file} must not contain dates or years`);
    assert.doesNotMatch(text, /\bSEC-\d{3}\b/, `${file} must not contain audit IDs`);
  }
});
test('README links are relative, resolve to files and anchors, and avoid GitHub blob URLs', async () => {
  const cache = new Map();
  const load = async (relativePath) => {
    if (!cache.has(relativePath)) {
      const url = new URL(relativePath, root);
      await access(fileURLToPath(url));
      cache.set(relativePath, relativePath.endsWith('.md') ? await readFile(url, 'utf8') : '');
    }
    return cache.get(relativePath);
  };
  for (const file of FILES) {
    const text = await read(file);
    assert.doesNotMatch(text, /github\.com\/mifada2543\/meinsert\/(?:blob|raw|tree)\//,
      `${file} must link to repository files with relative paths`);
    for (const target of linkTargets(text)) {
      if (/^(?:https?:|mailto:|tel:)/i.test(target)) continue;
      const [beforeHash, rawAnchor] = target.split('#');
      const pathPart = beforeHash.split('?')[0];
      const relativePath = pathPart || file;
      const targetText = await load(relativePath);
      if (rawAnchor !== undefined) {
        const anchor = decodeURIComponent(rawAnchor);
        assert.ok(anchors(targetText).has(anchor),
          `${file} links to missing anchor #${anchor} in ${relativePath}`);
      }
    }
  }
});

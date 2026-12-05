/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const source = await readFile(new URL('../../assets/js/ui/form-view.js', import.meta.url), 'utf8');
function element(tag, attrs = {}, ...children) {
  return {
    tag, attrs, children, open: attrs.open === true,
    append(...nodes) { this.children.push(...nodes); },
  };
}
function fixture(customOpen, customRows = []) {
  const state = { customOpen, customRows, adapter: { fields: [], meta: { id: 'mp3' } } };
  const container = element('div');
  const handlers = {
    onAddCustom: () => state.customRows.push({ uid: 'new', key: '', value: '' }),
    onCustomDelete: (uid) => { state.customRows = state.customRows.filter((row) => row.uid !== uid); },
  };
  const { renderForm } = runInNewContext(`${source.replace(/^import .*;\n/gm, '').replace(/export /g, '')}\n({ renderForm });`, {
    el: element,
    clear: (node) => { node.children = []; },
    icon: (name) => element('svg', { name }),
    translated: (read) => read(),
    t: (key) => key,
  });
  const render = () => renderForm(container, { adapter: state.adapter, sections: [], state, handlers });
  render();
  return { state, container, render };
}
test('custom tags default to a closed native disclosure with no button in its summary', () => {
  const { container } = fixture(undefined, [{ uid: 'existing', key: 'MOOD', value: 'Calm' }]);
  const details = container.children[0];
  const [summary, actions] = details.children;
  assert.equal(details.tag, 'details');
  assert.equal(details.open, false);
  assert.equal(summary.tag, 'summary');
  assert.deepEqual(summary.children.map((node) => node.tag), ['h2', 'span', 'span']);
  assert.equal(summary.children[1].textContent, '1');
  assert.equal(actions.attrs.className, 'custom-actions');
  assert.equal(actions.children[1].tag, 'button');
});
test('only an explicit true customOpen restores the open state', () => {
  for (const value of [false, undefined, 1, 'true']) {
    assert.equal(fixture(value).container.children[0].open, false);
  }
  assert.equal(fixture(true).container.children[0].open, true);
});
test('adding a tag opens the disclosure and updates its rows and badge', () => {
  const { state, container } = fixture(false);
  const details = container.children[0];
  details.children[1].children[1].attrs.on.click();
  assert.equal(state.customOpen, true);
  assert.equal(details.open, true);
  assert.equal(details.children[0].children[1].textContent, '1');
  assert.equal(details.children[2].children[0].attrs.className, 'custom-row');
});
test('manual closing is remembered on a subsequent form render', () => {
  const { state, container, render } = fixture(true);
  const details = container.children[0];
  details.open = false;
  details.attrs.on.toggle({ currentTarget: details });
  assert.equal(state.customOpen, false);
  render();
  assert.equal(container.children[0].open, false);
});
test('deleting a custom tag refreshes the count without closing the disclosure', () => {
  const { container } = fixture(true, [{ uid: 'existing', key: 'MOOD', value: 'Calm' }]);
  const details = container.children[0];
  details.children[2].children[0].children[2].attrs.on.click();
  assert.equal(details.open, true);
  assert.equal(details.children[0].children[1].textContent, '0');
  assert.equal(details.children[2].children[0].attrs.className, 'custom-empty');
});

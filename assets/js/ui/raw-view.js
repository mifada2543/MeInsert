/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { bindTranslation, t, translated } from '../i18n/index.js';
import { el, clear } from './dom.js';
import { icon } from './icons.js';
const PAGE_SIZE = 100;
function rowDetails(row) {
  return Object.fromEntries(['part', 'path', 'native', 'local', 'namespace', 'index', 'kind', 'attributes']
    .filter((key) => row[key] !== undefined && row[key] !== null && row[key] !== ''
      && (key !== 'attributes' || Object.keys(row[key]).length))
    .map((key) => [key, row[key]]));
}
export function renderRaw(container, { raw = [], rawFull, query = '', onEdit, onRemove, isRemoved }) {
  const full = Boolean(rawFull);
  raw = rawFull || raw || [];
  const hasStatus = full || raw.some((row) => row.rw);
  clear(container);
  if (!raw.length) {
    container.append(el('div', { className: 'empty-state' },
      el('div', { className: 'empty-icon' }, icon('tag')),
      el('h2', { textContent: translated(() => (t('ui.noTagsReadYet'))) }),
      el('p', { textContent: translated(() => (t('ui.thisFileHasNoDisplayableMetadataOrItsFormat'))) }),
    ));
    return;
  }
  const count = el('span', { className: 'raw-count', textContent: translated(() => (t('ui.tags', { v0: raw.length }))) });
  const search = el('input', {
    type: 'search',
    placeholder: translated(() => (t('ui.searchTagNamesOrValues'))),
    value: query,
    autocomplete: 'off',
    'aria-label': translated(() => (t('ui.searchRawTags2'))),
  });
  const tbody = el('tbody');
  const pending = new Set();
  let matched = raw;
  let page = 0;
  let searchIndex;
  const previous = el('button', {
    className: 'button ghost small raw-previous', type: 'button',
    'aria-label': translated(() => t('ui.rawPreviousPage')),
    textContent: translated(() => t('ui.rawPreviousPage')),
    on: { click: () => { if (page > 0) { page -= 1; renderPage(); } } },
  });
  const next = el('button', {
    className: 'button ghost small raw-next', type: 'button',
    'aria-label': translated(() => t('ui.rawNextPage')),
    textContent: translated(() => t('ui.rawNextPage')),
    on: { click: () => { if ((page + 1) * PAGE_SIZE < matched.length) { page += 1; renderPage(); } } },
  });
  const pageCount = el('span', { className: 'raw-count', 'aria-live': 'polite' });
  const pagination = el('div', { className: 'raw-pagination' }, previous, pageCount, next);
  const tableWrap = el('div', { className: 'raw-table-wrap' });
  function buildRow(row) {
    const value = el('td', { className: 'raw-value' }, el('div', { textContent: String(row.value ?? '') }));
    if (full) {
      const details = rowDetails(row);
      if (Object.keys(details).length) value.append(el('details', { className: 'raw-details' },
        el('summary', { textContent: translated(() => t('ui.summary')) }),
        el('pre', { textContent: JSON.stringify(details, null, 2) }),
      ));
    }
    const tr = el('tr', {},
      el('td', { className: 'raw-name' },
        el('div', { className: 'raw-tag', textContent: row.tag }),
        el('div', { className: 'raw-group', textContent: row.group || '' }),
      ),
      value,
    );
    if (hasStatus) {
      const status = el('td', { className: 'raw-status' });
      const actions = el('div', { className: 'raw-actions' });
      let edit;
      if (row.editable && (full || row.rw)) actions.append(edit = el('button', {
        className: 'button ghost small raw-edit', type: 'button', disabled: !onEdit,
        textContent: translated(() => t('ui.edit', { v0: row.tag })),
        on: { click: () => onEdit?.(row) },
      }));
      if (full && row.removable && !row.protected) {
        const marker = el('span', { className: 'raw-pending', textContent: translated(() => t('ui.willBeRemoved')) });
        const removed = () => isRemoved ? Boolean(isRemoved(row)) : pending.has(row);
        const remove = el('button', {
          className: 'button ghost small raw-remove', type: 'button', disabled: !onRemove,
          on: { click: () => {
            const wasRemoved = removed();
            if (onRemove?.(row) === false) return;
            if (wasRemoved) pending.delete(row);
            else pending.add(row);
            syncRemoval();
          } },
        });
        function syncRemoval() {
          const selected = removed();
          marker.hidden = !selected;
          tr.classList.toggle('is-pending-removal', selected);
          if (edit) edit.disabled = selected || !onEdit;
          remove.setAttribute('aria-pressed', String(selected));
          bindTranslation(remove, 'textContent', () => selected ? t('ui.cancel2') : t('ui.removeTag', { v0: row.tag }));
        }
        syncRemoval();
        actions.append(remove);
        status.append(marker);
      }
      if (row.rw) {
        status.append(row.editable
          ? el('span', { className: 'raw-rw', textContent: 'RW' })
          : el('span', { className: 'raw-readonly' }, icon('lock'),
            translated(() => t('ui.rawReadOnly')),
          ));
      } else if (full && (row.protected || (!row.editable && !row.removable))) {
        status.append(el('span', { className: 'raw-readonly' }, icon('lock'),
          translated(() => t('ui.rawReadOnly')),
        ));
      }
      if (actions.childNodes.length) status.append(actions);
      if (row.reason) status.append(el('p', { className: 'raw-reason', textContent: translated(() => row.reason) }));
      tr.append(status);
    }
    return tr;
  }
  function renderPage() {
    clear(tbody);
    const start = page * PAGE_SIZE;
    for (const row of matched.slice(start, start + PAGE_SIZE)) tbody.append(buildRow(row));
    previous.disabled = page === 0;
    next.disabled = start + PAGE_SIZE >= matched.length;
    pagination.hidden = matched.length <= PAGE_SIZE;
    pageCount.textContent = `${matched.length ? start + 1 : 0}–${Math.min(start + PAGE_SIZE, matched.length)} / ${matched.length}`;
    tableWrap.scrollTop = 0;
  }
  function filterRows() {
    const q = search.value.trim().toLowerCase();
    if (q && !searchIndex) {
      searchIndex = raw.map((row) => `${row.tag || ''} ${row.group || ''} ${row.value ?? ''} ${JSON.stringify(rowDetails(row))}`.toLowerCase());
    }
    matched = q ? raw.filter((row, index) => searchIndex[index].includes(q)) : raw;
    page = 0;
    bindTranslation(count, 'textContent', () => (q ? t('ui.ofTags', { v0: matched.length, v1: raw.length }) : t('ui.tags', { v0: raw.length })));
    renderPage();
  }
  search.addEventListener('input', filterRows);
  tableWrap.append(el('table', { className: 'raw-table' },
    el('thead', {}, el('tr', {},
      el('th', { textContent: 'Tag' }),
      el('th', { textContent: translated(() => (t('ui.value'))) }),
      hasStatus ? el('th', { textContent: translated(() => t('rawDiff.status')) }) : null,
    )),
    tbody,
  ));
  container.append(
    el('div', { className: 'raw-toolbar' },
      el('div', { className: 'search-wrap' }, icon('search'), search),
      count,
    ),
    tableWrap,
    pagination,
  );
  filterRows();
}

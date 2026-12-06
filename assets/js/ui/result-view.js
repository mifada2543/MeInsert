/* MeInsert — Edit metadata file tanpa upload, 100% di browser. */
/* Copyright (C) 2026 mifada2543 — MeInsert Source-Available License v1.0 (see LICENSE) — Source: https://github.com/mifada2543/meinsert */
/* reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 */
import { renderRawDiff } from './raw-diff.js';
import { t, translated, translatedNode, translateSource } from '../i18n/index.js';
import { el, formatBytes } from './dom.js';
import { icon } from './icons.js';
function integrityCopy(integrity) {
  if (!integrity) {
    return {
      titleKey: 'ui.savedMetadata',
      tone: 'ok',
      noteKey: 'ui.theResultHasBeenReadBackAndIsReady',
    };
  }
  if (integrity.status === 'failed') {
    return {
      titleKey: 'ui.integrityFailedTitle',
      tone: 'failed',
      noteKey: 'ui.integrityFailedNote',
    };
  }
  if (integrity.status === 'warning') {
    return {
      titleKey: 'ui.metadataSavedWithNotes',
      tone: 'warning',
      noteKey: 'ui.requestedChangesSucceededButSomeMetadataCouldNotBe',
    };
  }
  if (integrity.status === 'unverified') {
    return {
      titleKey: 'ui.metadataSavedVerificationIncomplete',
      tone: 'warning',
      noteKey: 'ui.theResultCouldNotBeFullyReadBackCheck',
    };
  }
  return {
    titleKey: 'ui.savedMetadata',
    tone: 'ok',
    noteKey: 'ui.metadataOthersUntouched',
  };
}
function integrityRow(finding) {
  const before = String(finding.before ?? '').trim();
  const after = String(finding.after ?? '').trim();
  return el('li', { className: `result-finding is-${finding.severity || 'warning'}` },
    el('div', { className: 'result-finding-head' },
      el('strong', { textContent: translated(() => (finding.message || finding.code || t('ui.integrityReport'))) }),
      el('span', { className: 'result-finding-target', textContent: finding.target || '' }),
    ),
    before || after
      ? el('p', { className: 'result-finding-values', textContent: `${before || '—'} → ${after || '—'}` })
      : null,
  );
}
function integrityDetails(integrity) {
  if (!integrity) return null;
  const summary = integrity.summary || {};
  const findings = integrity.findings || [];
  const details = el('details', { className: 'result-integrity' },
    el('summary', { className: 'result-integrity-summary' },
      icon('tag'),
      el('span', { textContent: translated(() => (t('ui.integrityReport'))) }),
      el('span', { className: 'result-integrity-badge', textContent: translated(() => t('ui.integrityFindings', { v0: findings.length })) }),
    ),
    el('div', { className: 'result-integrity-body' },
      el('p', { className: 'result-integrity-counts' },
        translated(() => (t('ui.metadataEntriesCheckedAsPlannedUnchanged', { v0: summary.checked || 0, v1: summary.expected || 0, v2: summary.preserved || 0 }))),
      ),
      findings.length
        ? el('ul', { className: 'result-findings' }, ...findings.map(integrityRow))
        : el('p', { className: 'result-integrity-ok', textContent: translated(() => (t('ui.noChangesOutsideThePlan'))) }),
    ),
  );
  return details;
}
export function renderResultCard(result, { onDownload }) {
  const warnings = result.warnings || [];
  const integrity = result.integrity || null;
  const copy = integrityCopy(integrity);
  const buttonLabelKey = copy.tone === 'failed' ? 'ui.downloadWithWarnings' : 'ui.downloadResult';
  const button = el('button', {
    className: `button primary result-download${copy.tone === 'failed' ? ' is-warning' : ''}`,
    type: 'button',
    on: {
      click: () => {
        if (onDownload() === false) return;
        button.classList.add('is-done');
        button.replaceChildren(icon('check'), translatedNode(() => t('ui.downloadedAlready')));
      },
    },
  }, icon('download'), translated(() => t(buttonLabelKey)));
  return el('div', { className: `result-card is-${copy.tone}`, role: 'status' },
    el('div', { className: 'result-icon' }, icon(copy.tone === 'ok' ? 'check' : 'alert')),
    el('div', { className: 'result-copy' },
      el('h2', { textContent: translated(() => t(copy.titleKey)) }),
      el('p', { className: 'result-file' },
        el('span', { className: 'result-file-name', textContent: result.filename || 'file' }),
        el('span', { className: 'result-file-size', textContent: formatBytes(result.blob?.size || 0) }),
      ),
      el('p', { className: `result-warnings${copy.tone === 'ok' ? '' : ' is-visible'}`, textContent: translated(() => t(copy.noteKey)) }),
      warnings.length
        ? el('p', { className: 'result-warnings is-visible', textContent: translated(() => (warnings.map(translateSource).join(' '))) })
        : null,
    ),
    button,
    integrity || result.rawDiff
      ? el('div', { className: 'result-reports' }, integrityDetails(integrity), renderRawDiff(result.rawDiff))
      : null,
  );
}

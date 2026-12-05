// Work-package phases in process order. The ids are the stored values in the
// items' phase field and the options in public/admin/config.yml; the labels
// are the display names. Note durchführung renders as Realisationsphase.
export const PHASES = [
  { id: 'analyse', label: 'Analysephase' },
  { id: 'konzeption', label: 'Konzeptionsphase' },
  { id: 'vorbereitung', label: 'Vorbereitungsphase' },
  { id: 'durchführung', label: 'Realisationsphase' },
  { id: 'nachbereitung', label: 'Nachbereitungsphase' },
];

// With a phase set, keep only items tagged with it and drop sections and
// chapters that end up without items. An empty phase keeps everything.
export function filterByPhase(doc, phase) {
  if (!phase) return doc;
  const result = { title: doc.title, version: doc.version, chapters: [] };
  doc.chapters.forEach(function (chapter) {
    const sections = chapter.sections
      .map(function (section) {
        const items = section.items.filter(function (item) {
          return item.phase.indexOf(phase) !== -1;
        });
        return items.length ? Object.assign({}, section, { items: items }) : null;
      })
      .filter(function (section) { return section !== null; });
    if (sections.length) result.chapters.push(Object.assign({}, chapter, { sections: sections }));
  });
  if (doc.glossary) result.glossary = doc.glossary;
  return result;
}

// Builds the topbar chips. Clicking a chip calls onSelect with the phase id,
// or '' for Alle Phasen. Re-clicking the active chip is the caller's cue to
// clear the filter.
export function createPhaseBar(barEl, onSelect) {
  const options = [{ id: '', label: 'Alle Phasen' }].concat(PHASES);
  const buttons = options.map(function (option, index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'phase-chip';
    button.textContent = option.label;
    button.dataset.phase = option.id;
    button.addEventListener('click', function () { onSelect(option.id); });
    barEl.appendChild(button);
    if (index === 0) {
      // Visually split the reset chip from the real phases.
      const sep = document.createElement('span');
      sep.className = 'chip-separator';
      sep.setAttribute('aria-hidden', 'true');
      barEl.appendChild(sep);
    }
    return button;
  });

  return {
    setActive: function (phase) {
      buttons.forEach(function (button) {
        button.classList.toggle('active', button.dataset.phase === phase);
      });
    },
  };
}

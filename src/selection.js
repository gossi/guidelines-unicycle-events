import { countItems, mdToPlain } from './meta.js';

export function createSelection(options) {
  const { data, profiles, treeEl, profileEl, descEl, countEl, allBtn, noneBtn, onChange } = options;

  buildTree();
  initProfiles();
  sync();

  return { applyProfile, selectedData, setAll };

  function buildTree() {
    data.parts.forEach(function (part, partIndex) {
      const partDiv = document.createElement('div');
      partDiv.className = 'part';

      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.className = 'part-cb';
      checkbox.dataset.part = part.id;
      label.appendChild(checkbox);
      label.appendChild(document.createTextNode(' ' + (partIndex + 1) + '. ' + part.title));
      partDiv.appendChild(label);

      const sections = document.createElement('div');
      sections.className = 'sections';
      part.sections.forEach(function (section, sectionIndex) {
        const sectionLabel = document.createElement('label');
        const sectionBox = document.createElement('input');
        sectionBox.type = 'checkbox';
        sectionBox.checked = true;
        sectionBox.className = 'sec-cb';
        sectionBox.dataset.part = part.id;
        sectionBox.dataset.section = section.id;
        sectionLabel.appendChild(sectionBox);
        sectionLabel.appendChild(document.createTextNode(
          ' ' + (partIndex + 1) + '.' + (sectionIndex + 1) + ' ' + section.title));
        sections.appendChild(sectionLabel);
      });
      partDiv.appendChild(sections);
      treeEl.appendChild(partDiv);
    });

    treeEl.addEventListener('change', function (event) {
      const target = event.target;
      if (target.classList.contains('part-cb')) {
        treeEl.querySelectorAll('input.sec-cb[data-part="' + target.dataset.part + '"]')
          .forEach(function (box) { box.checked = target.checked; });
      }
      updatePartStates();
      resetProfile();
      sync();
    });

    allBtn.addEventListener('click', function () { setAll(true); });
    noneBtn.addEventListener('click', function () { setAll(false); });
  }

  function initProfiles() {
    profiles.forEach(function (profile) {
      const option = document.createElement('option');
      option.value = profile.id;
      option.textContent = profile.name;
      profileEl.appendChild(option);
    });
    profileEl.addEventListener('change', function () { applyProfile(profileEl.value); });
    updateDesc('');
  }

  function applyProfile(id) {
    if (!id) {
      resetProfile();
      sync();
      return;
    }
    const profile = profiles.find(function (entry) { return entry.id === id; });
    if (!profile) return;

    treeEl.querySelectorAll('input').forEach(function (box) {
      box.checked = false;
      box.indeterminate = false;
    });

    (profile.selection.parts || []).forEach(function (partId) {
      treeEl.querySelectorAll('input.sec-cb[data-part="' + partId + '"]')
        .forEach(function (box) { box.checked = true; });
    });

    (profile.selection.sections || []).forEach(function (key) {
      const parts = key.split('/');
      const box = treeEl.querySelector(
        'input.sec-cb[data-part="' + parts[0] + '"][data-section="' + parts[1] + '"]');
      if (box) box.checked = true;
    });

    updatePartStates();
    profileEl.value = id;
    updateDesc(mdToPlain(profile.description || ''));
    sync();
  }

  function setAll(state) {
    treeEl.querySelectorAll('input').forEach(function (box) {
      box.checked = state;
      box.indeterminate = false;
    });
    resetProfile();
    sync();
  }

  function updatePartStates() {
    treeEl.querySelectorAll('.part').forEach(function (partDiv) {
      const partBox = partDiv.querySelector('input.part-cb');
      const sections = partDiv.querySelectorAll('input.sec-cb');
      let checked = 0;
      sections.forEach(function (box) { if (box.checked) checked++; });
      partBox.checked = sections.length > 0 && checked === sections.length;
      partBox.indeterminate = checked > 0 && checked < sections.length;
    });
  }

  function resetProfile() {
    profileEl.value = '';
    updateDesc('');
  }

  function updateDesc(text) {
    descEl.textContent = text;
  }

  function selectedData() {
    const result = { title: data.title, version: data.version, parts: [] };
    data.parts.forEach(function (part) {
      const sections = part.sections.filter(function (section) {
        const box = treeEl.querySelector(
          'input.sec-cb[data-part="' + part.id + '"][data-section="' + section.id + '"]');
        return box && box.checked;
      });
      if (sections.length) {
        result.parts.push({ id: part.id, title: part.title, intro: part.intro, sections });
      }
    });
    if (data.glossary) result.glossary = data.glossary;
    return result;
  }

  function sync() {
    const selected = selectedData();
    const total = data.parts.reduce(function (sum, part) {
      return sum + part.sections.reduce(function (n, section) { return n + section.items.length; }, 0);
    }, 0);
    countEl.textContent = countItems(selected) + ' von ' + total + ' Arbeitspaketen';
    if (onChange) onChange(selected);
  }
}

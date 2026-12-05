import { countItems, mdToPlain } from './meta.js';

export function createSelection(options) {
  const { data, profiles, treeEl, profileEl, descEl, countEl, allBtn, noneBtn, onChange, transform } = options;

  buildTree();
  initProfiles();
  sync();

  return { applyProfile, selectedData, setAll, refresh: sync };

  function buildTree() {
    data.chapters.forEach(function (chapter, chapterIndex) {
      const chapterDiv = document.createElement('div');
      chapterDiv.className = 'chapter';

      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.className = 'chapter-cb';
      checkbox.dataset.chapter = chapter.id;
      label.appendChild(checkbox);
      label.appendChild(document.createTextNode(' ' + (chapterIndex + 1) + '. ' + chapter.title));
      chapterDiv.appendChild(label);

      const sections = document.createElement('div');
      sections.className = 'sections';
      chapter.sections.forEach(function (section, sectionIndex) {
        const sectionLabel = document.createElement('label');
        const sectionBox = document.createElement('input');
        sectionBox.type = 'checkbox';
        sectionBox.checked = true;
        sectionBox.className = 'sec-cb';
        sectionBox.dataset.chapter = chapter.id;
        sectionBox.dataset.section = section.id;
        sectionLabel.appendChild(sectionBox);
        sectionLabel.appendChild(document.createTextNode(
          ' ' + (chapterIndex + 1) + '.' + (sectionIndex + 1) + ' ' + section.title));
        sections.appendChild(sectionLabel);
      });
      chapterDiv.appendChild(sections);
      treeEl.appendChild(chapterDiv);
    });

    treeEl.addEventListener('change', function (event) {
      const target = event.target;
      if (target.classList.contains('chapter-cb')) {
        treeEl.querySelectorAll('input.sec-cb[data-chapter="' + target.dataset.chapter + '"]')
          .forEach(function (box) { box.checked = target.checked; });
      }
      updateChapterStates();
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

    (profile.selection.chapters || []).forEach(function (chapterId) {
      treeEl.querySelectorAll('input.sec-cb[data-chapter="' + chapterId + '"]')
        .forEach(function (box) { box.checked = true; });
    });

    (profile.selection.sections || []).forEach(function (key) {
      const [chapterId, sectionId] = key.split('/');
      const box = treeEl.querySelector(
        'input.sec-cb[data-chapter="' + chapterId + '"][data-section="' + sectionId + '"]');
      if (box) box.checked = true;
    });

    updateChapterStates();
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

  function updateChapterStates() {
    treeEl.querySelectorAll('.chapter').forEach(function (chapterDiv) {
      const chapterBox = chapterDiv.querySelector('input.chapter-cb');
      const sections = chapterDiv.querySelectorAll('input.sec-cb');
      let checked = 0;
      sections.forEach(function (box) { if (box.checked) checked++; });
      chapterBox.checked = sections.length > 0 && checked === sections.length;
      chapterBox.indeterminate = checked > 0 && checked < sections.length;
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
    const result = { title: data.title, version: data.version, chapters: [] };
    data.chapters.forEach(function (chapter) {
      const sections = chapter.sections.filter(function (section) {
        const box = treeEl.querySelector(
          'input.sec-cb[data-chapter="' + chapter.id + '"][data-section="' + section.id + '"]');
        return box && box.checked;
      });
      if (sections.length) {
        result.chapters.push({
          id: chapter.id,
          title: chapter.title,
          intro: chapter.intro,
          sections,
        });
      }
    });
    if (data.glossary) result.glossary = data.glossary;
    // transform is the external narrowing step (the phase filter); the count,
    // the web edition, the TOC, and the downloads all see its output.
    return transform ? transform(result) : result;
  }

  function sync() {
    const selected = selectedData();
    const total = data.chapters.reduce(function (sum, chapter) {
      return sum + chapter.sections.reduce(function (n, section) { return n + section.items.length; }, 0);
    }, 0);
    countEl.textContent = countItems(selected) + ' von ' + total + ' Arbeitspaketen';
    if (onChange) onChange(selected);
  }
}

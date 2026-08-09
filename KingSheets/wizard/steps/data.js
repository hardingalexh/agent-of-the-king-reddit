import { BASE_TEMPLATE, STEP_LABELS } from '../state.js';
import { buildResultJson, getAttributeSpent, getSkillSpent } from '../logic.js';

export function loadTraitDefinitions(state, render) {
  fetch('/KingSheets/Systems/World%20of%20Darkness/Mortals/Skills_Attributes.JSON')
    .then((response) => response.ok ? response.json() : {})
    .then((payload) => {
      const definitions = {};
      const attributeGroups = payload?.attributes || {};
      Object.entries(attributeGroups).forEach(([, groupFields]) => {
        Object.entries(groupFields || {}).forEach(([fieldName, fieldData]) => {
          const definition = typeof fieldData === 'object' && fieldData !== null ? String(fieldData.definition || '').trim() : '';
          if (definition) {
            definitions[`attribute:${fieldName}`] = definition;
          }
        });
      });
      const skillGroups = payload?.skills || {};
      Object.entries(skillGroups).forEach(([, groupFields]) => {
        Object.entries(groupFields || {}).forEach(([fieldName, definition]) => {
          const cleanDefinition = typeof definition === 'string' ? definition.trim() : '';
          if (cleanDefinition) {
            definitions[`skill:${fieldName}`] = cleanDefinition;
          }
        });
      });
      state.traitDefinitions = definitions;
      render();
    })
    .catch(() => {
      state.traitDefinitions = {};
      render();
    });
}

export function loadMeritsCatalog(state, render) {
  const meritsPath = '/KingSheets/Systems/World%20of%20Darkness/Mortals/Merits.JSON';
  fetch(meritsPath)
    .then((response) => response.ok ? response.json() : { merits: [] })
    .then((payload) => {
      const merits = Array.isArray(payload?.merits) ? payload.merits : [];
      state.meritsCatalog = merits.map((entry) => ({
        name: String(entry.name || '').trim(),
        description: String(entry.description || '').trim(),
        prerequisites: Array.isArray(entry.prerequisites) ? entry.prerequisites : [],
        prerequisitesText: String(entry.prerequisites_text || '').trim(),
        book: String(entry.book || '').trim(),
        ratingOptions: (() => {
          const parsed = Array.isArray(entry.rating) && entry.rating.length
            ? entry.rating.map((value) => Number(value)).filter((value) => Number.isFinite(value))
            : [1];
          return Array.from(new Set(parsed)).sort((left, right) => left - right);
        })(),
      })).filter((entry) => entry.name);
      state.meritsLoaded = true;
      render();
    })
    .catch(() => {
      state.meritsLoaded = true;
      state.meritsCatalog = [];
      render();
    });
}

export function loadFlawsCatalog(state, render) {
  const flawsPath = '/KingSheets/Systems/World%20of%20Darkness/Mortals/Flaws.JSON';
  fetch(flawsPath)
    .then((response) => response.ok ? response.json() : { flaws: [] })
    .then((payload) => {
      const flaws = Array.isArray(payload?.flaws) ? payload.flaws : [];
      state.flawsCatalog = flaws.map((entry) => ({
        name: String(entry.name || '').trim(),
        category: String(entry.category || '').trim(),
        description: String(entry.description || '').trim(),
        source: String(entry.source || '').trim(),
        prerequisites: Array.isArray(entry.prerequisites) ? entry.prerequisites : [],
        prerequisitesText: String(entry.prerequisites_text || '').trim(),
      })).filter((entry) => {
        const hasMeaningfulContent = Boolean(entry.name || entry.category || entry.description || entry.source);
        return hasMeaningfulContent;
      });
      state.flawsLoaded = true;
      render();
    })
    .catch(() => {
      state.flawsLoaded = true;
      state.flawsCatalog = [];
      render();
    });
}

export function syncExceptionStatsInputs(state, root) {
  const sizeInput = root.querySelector('#guided-size');
  const moralityInput = root.querySelector('#guided-morality');
  if (sizeInput) {
    sizeInput.value = String(state.size ?? 5);
  }
  if (moralityInput) {
    moralityInput.value = String(state.morality ?? 7);
  }
}

export function validateStep(state, root) {
  if (state.step === 1) {
    state.concept = (root.querySelector('#guided-concept')?.value || '').trim();
    if (!state.concept) {
      return 'Please enter a character concept.';
    }
  }

  if (state.step === 2 && (!state.virtue || !state.vice)) {
    return 'Choose one Virtue and one Vice.';
  }

  if (state.step === 3 && (!state.attributePriority.best || !state.attributePriority.worst || !state.attributePriority.middle)) {
    return 'Choose best and worst attribute categories.';
  }

  if (state.step >= 4 && state.step <= 6) {
    const category = state.step === 4 ? 'power' : state.step === 5 ? 'finesse' : 'resistance';
    const expected = state.attributePriority.best === category ? 5 : state.attributePriority.middle === category ? 4 : state.attributePriority.worst === category ? 3 : 0;
    const spent = getAttributeSpent(state, category);
    if (spent !== expected) {
      return `${category} attributes must spend exactly ${expected} points.`;
    }
  }

  if (state.step === 7 && (!state.skillPriority.best || !state.skillPriority.worst || !state.skillPriority.middle)) {
    return 'Choose best and worst skill categories.';
  }

  if (state.step >= 8 && state.step <= 10) {
    const category = state.step === 8 ? 'mental' : state.step === 9 ? 'physical' : 'social';
    const expected = state.skillPriority.best === category ? 11 : state.skillPriority.middle === category ? 7 : state.skillPriority.worst === category ? 4 : 0;
    const spent = getSkillSpent(state, category);
    if (spent !== expected) {
      return `${category} skills must spend exactly ${expected} dots.`;
    }
  }

  if (state.step === 11) {
    const spent = state.selectedMerits.reduce((sum, merit) => sum + Number(merit.rating || 0), 0);
    if (spent !== 7) {
      return `Merits must total exactly 7 points to continue (currently ${spent}).`;
    }
  }

  if (state.step === 13) {
    const sizeInput = root.querySelector('#guided-size');
    const moralityInput = root.querySelector('#guided-morality');
    state.size = Number.parseInt(sizeInput?.value ?? state.size, 10);
    state.morality = Number.parseInt(moralityInput?.value ?? state.morality, 10);
    if (!Number.isFinite(state.size) || state.size < 1) {
      state.size = 5;
    }
    if (!Number.isFinite(state.morality) || state.morality < 1) {
      state.morality = 7;
    }
    syncExceptionStatsInputs(state, root);
    return '';
  }

  if (state.step === 16) {
    const characterNameInput = root.querySelector('#guided-character-name');
    const playerNameInput = root.querySelector('#guided-player-name');
    const characterAgeInput = root.querySelector('#guided-character-age');
    state.characterName = (characterNameInput?.value || '').trim();
    state.playerName = (playerNameInput?.value || '').trim();
    state.characterAge = (characterAgeInput?.value || '').trim();
    if (!state.characterName) {
      return 'Character name is required.';
    }
    if (!state.playerName) {
      return 'Player is required.';
    }
    if (!state.characterAge) {
      return 'Age is required.';
    }
    return '';
  }

  return '';
}

export function exportWizardPayload(state) {
  return buildResultJson(state);
}

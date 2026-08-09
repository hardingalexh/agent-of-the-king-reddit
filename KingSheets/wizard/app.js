import { createWizardState, STEP_LABELS } from './state.js';
import {
  buildResultJson,
  computeDerivedValues,
  titleize,
} from './logic.js';
import { renderChoiceSteps } from './steps/basic.js';
import { renderTraitBudgets } from './steps/trait-budget.js';
import { renderMeritsStep, renderFlawsStep } from './steps/catalog.js';
import {
  loadFlawsCatalog,
  loadMeritsCatalog,
  loadTraitDefinitions,
  syncExceptionStatsInputs,
  validateStep,
} from './steps/data.js';
import {
  renderDerivedStats,
  renderHeader,
  renderReview,
  renderStepper,
  renderSummary,
  renderStepNavigation,
  renderWizardShell,
} from './steps/review.js';

const CONFIG_ROOT = document.getElementById('guided-wizard-config');
const CONFIG = (() => {
  const raw = CONFIG_ROOT?.textContent || '{}';
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch (error) {
    // fall back to global window values below
  }
  return {};
})();

const DEFAULT_PLAYER_NAME = String(CONFIG.player_name || window.__GUIDED_WIZARD_PLAYER_NAME__ || '').trim();
const CURRENT_USER_ID = String(CONFIG.user_id || window.__GUIDED_WIZARD_USER_ID__ || '').trim();
const state = createWizardState(DEFAULT_PLAYER_NAME, CURRENT_USER_ID);

const root = document;
const prevButton = root.querySelector('#guided-prev');
const nextButton = root.querySelector('#guided-next');
const exportPdfButton = root.querySelector('#guided-export-pdf');
const saveExportPdfButton = root.querySelector('#guided-save-export-pdf');
const characterNameInput = root.querySelector('#guided-character-name');
const playerNameInput = root.querySelector('#guided-player-name');
const characterAgeInput = root.querySelector('#guided-character-age');
const conceptInput = root.querySelector('#guided-concept');
const sizeInput = root.querySelector('#guided-size');
const moralityInput = root.querySelector('#guided-morality');
let saveExportInFlight = false;

function buildChoices(containerId, options, selectedValue, onSelect) {
  const container = root.querySelector(`#${containerId}`);
  if (!container) {
    return;
  }
  container.innerHTML = '';
  options.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'guided-choice';
    if (item.value === selectedValue) {
      button.classList.add('is-selected');
    }
    const label = item.label || item.value || '';
    button.innerHTML = `<strong>${label}</strong>${item.description ? `<small>${item.description}</small>` : ''}`;
    button.addEventListener('click', () => onSelect(item.value));
    container.appendChild(button);
  });
}

function buildDotRows(containerId, fields, valueMap, onDecrement, onIncrement, getRowMeta) {
  const container = root.querySelector(`#${containerId}`);
  if (!container) {
    return;
  }
  container.innerHTML = '';
  fields.forEach((fieldName) => {
    const meta = typeof getRowMeta === 'function' ? getRowMeta(fieldName) : {};
    const row = document.createElement('div');
    row.className = 'guided-row';

    const labelWrap = document.createElement('div');
    labelWrap.className = 'guided-row-label';

    const label = document.createElement('span');
    label.textContent = titleize(fieldName);
    labelWrap.appendChild(label);

    const helpText = String(meta.helpText || '').trim();
    if (helpText) {
      const helpButton = document.createElement('button');
      helpButton.type = 'button';
      helpButton.className = 'guided-help-toggle';
      helpButton.innerHTML = '?';
      helpButton.setAttribute('aria-label', `Explain ${titleize(fieldName)}`);
      helpButton.title = helpText;
      labelWrap.appendChild(helpButton);
    }

    if (helpText) {
      const description = document.createElement('div');
      description.className = 'guided-help-description';
      description.textContent = helpText;
      labelWrap.appendChild(description);
    }

    row.appendChild(labelWrap);

    const controls = document.createElement('div');
    controls.className = 'guided-row-controls';

    const minus = document.createElement('button');
    minus.type = 'button';
    minus.className = 'guided-dot-button';
    minus.innerHTML = '<i class="fa-solid fa-minus" aria-hidden="true"></i>';
    minus.disabled = Boolean(meta.canDecrease === false);
    minus.setAttribute('aria-label', `Decrease ${titleize(fieldName)}`);
    minus.addEventListener('click', () => onDecrement(fieldName));

    const dotTrack = document.createElement('div');
    dotTrack.className = 'guided-dot-track';
    for (let dotIndex = 1; dotIndex <= 5; dotIndex += 1) {
      const dot = document.createElement('span');
      dot.className = 'guided-dot';
      if (dotIndex <= valueMap[fieldName]) {
        dot.classList.add('is-filled');
      }
      dotTrack.appendChild(dot);
    }

    const plus = document.createElement('button');
    plus.type = 'button';
    plus.className = 'guided-dot-button';
    plus.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
    plus.disabled = Boolean(meta.canIncrease === false);
    plus.setAttribute('aria-label', `Increase ${titleize(fieldName)}`);
    if (plus.disabled) {
      plus.title = 'Not enough points to purchase another dot.';
    }
    if (meta.doubleCostAvailable) {
      plus.classList.add('guided-dot-button--double');
      plus.title = 'This raises 4 to 5 and spends 2 points (double cost).';
    }
    plus.addEventListener('click', () => onIncrement(fieldName));

    controls.appendChild(minus);
    controls.appendChild(dotTrack);
    controls.appendChild(plus);
    row.appendChild(controls);
    container.appendChild(row);
  });
}

function bindIdentityInputs() {
  if (conceptInput) {
    conceptInput.value = state.concept;
    conceptInput.oninput = (event) => {
      state.concept = String(event.target.value || '').trim();
    };
  }
  if (characterNameInput) {
    characterNameInput.value = state.characterName;
    characterNameInput.oninput = (event) => {
      state.characterName = String(event.target.value || '');
    };
  }
  if (playerNameInput) {
    playerNameInput.value = state.playerName;
    playerNameInput.oninput = (event) => {
      state.playerName = String(event.target.value || '');
    };
  }
  if (characterAgeInput) {
    characterAgeInput.value = state.characterAge;
    characterAgeInput.oninput = (event) => {
      state.characterAge = String(event.target.value || '');
    };
  }
  if (sizeInput) {
    sizeInput.value = String(state.size ?? 5);
    sizeInput.oninput = (event) => {
      state.size = Number.parseInt(event.target.value, 10);
      if (!Number.isFinite(state.size) || state.size < 1) {
        state.size = 5;
      }
      sizeInput.value = String(state.size);
    };
  }
  if (moralityInput) {
    moralityInput.value = String(state.morality ?? 7);
    moralityInput.oninput = (event) => {
      state.morality = Number.parseInt(event.target.value, 10);
      if (!Number.isFinite(state.morality) || state.morality < 1) {
        state.morality = 7;
      }
      moralityInput.value = String(state.morality);
    };
  }
}

function render() {
  renderWizardShell(state, root);
  renderHeader(state, root);
  renderChoiceSteps(state, root, buildChoices, render);
  renderTraitBudgets(state, root, buildDotRows, render);
  renderMeritsStep(state, root, render);
  renderFlawsStep(state, root, render);
  syncExceptionStatsInputs(state, root);
  renderDerivedStats(state, root);
  renderStepper(state, root);
  renderSummary(state, root);
  renderReview(state, root);
  renderStepNavigation(state, root, prevButton, nextButton, exportPdfButton, saveExportPdfButton, saveExportInFlight, CURRENT_USER_ID);
  bindIdentityInputs();
}

function moveStep(delta) {
  const validationError = validateStep(state, root);
  if (delta > 0 && validationError) {
    window.alert(validationError);
    return;
  }
  const nextStep = state.step + delta;
  if (nextStep < 1 || nextStep > STEP_LABELS.length) {
    return;
  }
  state.step = nextStep;
  render();
}

prevButton?.addEventListener('click', () => moveStep(-1));
nextButton?.addEventListener('click', () => moveStep(1));

exportPdfButton?.addEventListener('click', async () => {
  const validationError = validateStep(state, root);
  if (validationError) {
    window.alert(validationError);
    return;
  }
  try {
    const response = await fetch('/king-sheets/pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/pdf',
      },
      body: JSON.stringify(buildResultJson(state)),
    });
    if (!response.ok) {
      throw new Error('PDF generation failed');
    }
    const blob = await response.blob();
    const safeName = (state.concept || 'guided-character').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${safeName}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
  } catch (error) {
    window.alert(String(error?.message || error));
  }
});

saveExportPdfButton?.addEventListener('click', async () => {
  const validationError = validateStep(state, root);
  if (validationError || !CURRENT_USER_ID || saveExportInFlight) {
    return;
  }
  saveExportInFlight = true;
  render();
  try {
    const response = await fetch(`/king-sheets/save-and-pdf?user_id=${encodeURIComponent(CURRENT_USER_ID)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/pdf',
      },
      body: JSON.stringify(buildResultJson(state)),
    });
    if (!response.ok) {
      throw new Error('Save + PDF generation failed');
    }
    const blob = await response.blob();
    const safeName = (state.concept || 'guided-character').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${safeName}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
    window.setTimeout(() => {
      window.location.href = `/king-sheets?user_id=${encodeURIComponent(CURRENT_USER_ID)}`;
    }, 250);
  } catch (error) {
    window.alert(String(error?.message || error));
  } finally {
    saveExportInFlight = false;
    render();
  }
});

loadTraitDefinitions(state, render);
loadMeritsCatalog(state, render);
loadFlawsCatalog(state, render);
render();

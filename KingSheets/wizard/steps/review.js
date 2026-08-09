import { BASE_TEMPLATE, STEP_LABELS } from '../state.js';
import { buildResultJson, computeDerivedValues, titleize } from '../logic.js';

export function renderReview(state, root) {
  const review = root.querySelector('#guided-review');
  if (review) {
    review.textContent = JSON.stringify(buildResultJson(state), null, 2);
  }
}

export function renderDerivedStats(state, root) {
  const rulesReference = BASE_TEMPLATE.rules_reference || {};
  const healthFormula = String(rulesReference.health_formula || 'Stamina + Size').trim();
  const willpowerFormula = String(rulesReference.willpower_formula || 'Resolve + Composure').trim();
  const speedFormula = String(rulesReference.speed_formula || 'Strength + Dexterity + 5').trim();
  const defenseFormula = String(rulesReference.defense_formula || 'Lowest of Dexterity or Wits').trim();
  const initiativeFormula = String(rulesReference.initiative_formula || 'Dexterity + Composure').trim();
  const startingMoralityDefault = String(rulesReference.starting_morality || '7').trim();

  const stamina = Number(state.attributes.stamina || 0);
  const size = Number(state.size || 0);
  const resolve = Number(state.attributes.resolve || 0);
  const composure = Number(state.attributes.composure || 0);
  const strength = Number(state.attributes.strength || 0);
  const dexterity = Number(state.attributes.dexterity || 0);
  const wits = Number(state.attributes.wits || 0);
  const derived = computeDerivedValues(state);

  const healthFormulaEl = root.querySelector('#guided-derived-health-formula');
  const healthValueEl = root.querySelector('#guided-derived-health');
  const willpowerFormulaEl = root.querySelector('#guided-derived-willpower-formula');
  const willpowerValueEl = root.querySelector('#guided-derived-willpower');
  const speedFormulaEl = root.querySelector('#guided-derived-speed-formula');
  const speedValueEl = root.querySelector('#guided-derived-speed');
  const defenseFormulaEl = root.querySelector('#guided-derived-defense-formula');
  const defenseValueEl = root.querySelector('#guided-derived-defense');
  const initiativeFormulaEl = root.querySelector('#guided-derived-initiative-formula');
  const initiativeValueEl = root.querySelector('#guided-derived-initiative');
  const moralityDefaultEl = root.querySelector('#guided-derived-morality-default');
  const moralityValueEl = root.querySelector('#guided-derived-morality');

  if (healthFormulaEl) healthFormulaEl.textContent = healthFormula;
  if (healthValueEl) healthValueEl.textContent = `Health: ${derived.health} = Stamina (${stamina}) + Size (${size})`;
  if (willpowerFormulaEl) willpowerFormulaEl.textContent = willpowerFormula;
  if (willpowerValueEl) willpowerValueEl.textContent = `Willpower: ${derived.willpower} = Resolve (${resolve}) + Composure (${composure})`;
  if (speedFormulaEl) speedFormulaEl.textContent = speedFormula;
  if (speedValueEl) speedValueEl.textContent = `Speed: ${derived.speed} = Strength (${strength}) + Dexterity (${dexterity}) + 5`;
  if (defenseFormulaEl) defenseFormulaEl.textContent = defenseFormula;
  if (defenseValueEl) defenseValueEl.textContent = `Defense: ${derived.defense} = Lowest of Dexterity (${dexterity}) or Wits (${wits})`;
  if (initiativeFormulaEl) initiativeFormulaEl.textContent = initiativeFormula;
  if (initiativeValueEl) initiativeValueEl.textContent = `Initiative: ${derived.initiative} = Dexterity (${dexterity}) + Composure (${composure})`;
  if (moralityDefaultEl) moralityDefaultEl.textContent = startingMoralityDefault;
  if (moralityValueEl) moralityValueEl.textContent = `Starting Morality: ${state.morality ?? 7}`;
}

export function renderStepper(state, root) {
  const stepper = root.querySelector('#guided-stepper');
  if (!stepper) {
    return;
  }
  stepper.innerHTML = '';
  STEP_LABELS.forEach((label, index) => {
    const item = document.createElement('div');
    item.className = 'guided-stepper-item';
    const stepNumber = index + 1;
    if (stepNumber < state.step) {
      item.classList.add('is-done');
    }
    if (stepNumber === state.step) {
      item.classList.add('is-active');
    }
    item.textContent = `${stepNumber}. ${label}`;
    stepper.appendChild(item);
  });
}

export function renderSummary(state, root) {
  const summary = root.querySelector('#guided-summary');
  if (!summary) {
    return;
  }
  summary.innerHTML = `
    <div>Concept: ${state.concept || 'not set'}</div>
    <div>Virtue: ${state.virtue || '?'}</div>
    <div>Vice: ${state.vice || '?'}</div>
    <div>Attributes: ${state.attributePriority.best || '?'} / ${state.attributePriority.middle || '?'} / ${state.attributePriority.worst || '?'}</div>
    <div>Skills: ${state.skillPriority.best || '?'} / ${state.skillPriority.middle || '?'} / ${state.skillPriority.worst || '?'}</div>
    <div>Merits: ${state.selectedMerits.length}</div>
    <div>Flaws: ${state.selectedFlaws.length}</div>
  `;
}

export function renderHeader(state, root) {
  const stepTitle = root.querySelector('#guided-step-title');
  const stepCount = root.querySelector('#guided-step-count');
  const conceptReminder = root.querySelector('#guided-concept-reminder');
  if (stepTitle) {
    stepTitle.textContent = `Step ${state.step}: ${STEP_LABELS[state.step - 1]}`;
  }
  if (stepCount) {
    stepCount.textContent = `${state.step} / ${STEP_LABELS.length}`;
  }
  if (conceptReminder) {
    if (state.step > 1) {
      const conceptText = state.concept || '(not set yet)';
      conceptReminder.textContent = `Concept: ${conceptText}`;
      conceptReminder.style.display = 'block';
    } else {
      conceptReminder.style.display = 'none';
    }
  }
}

export function renderWizardShell(state, root) {
  const wizardGrid = root.querySelector('#guided-wizard-grid');
  const sidebar = root.querySelector('#guided-sidebar');
  const mainPanel = root.querySelector('#guided-main-panel');
  root.querySelectorAll('.guided-step').forEach((panel) => {
    panel.classList.toggle('is-active', Number(panel.dataset.step) === state.step);
  });

  const catalogStepActive = state.step === 11 || state.step === 12;
  if (wizardGrid) {
    wizardGrid.classList.toggle('is-merits-focus', catalogStepActive);
  }
  if (mainPanel) {
    mainPanel.classList.toggle('is-merits-step', catalogStepActive);
  }
  if (sidebar) {
    sidebar.style.display = catalogStepActive ? 'none' : 'block';
  }
}

export function renderStepNavigation(state, root, prevButton, nextButton, exportPdfButton, saveExportPdfButton, saveExportInFlight, currentUserId) {
  const isFinalStep = state.step === STEP_LABELS.length;
  const meritsStepInvalid = state.step === 11 && state.selectedMerits.reduce((sum, merit) => sum + Number(merit.rating || 0), 0) !== 7;
  if (prevButton) {
    prevButton.disabled = state.step === 1;
  }
  if (nextButton) {
    nextButton.disabled = meritsStepInvalid;
    nextButton.style.display = isFinalStep ? 'none' : 'inline-flex';
  }
  if (exportPdfButton) {
    exportPdfButton.style.display = isFinalStep ? 'inline-flex' : 'none';
  }
  if (saveExportPdfButton) {
    saveExportPdfButton.style.display = isFinalStep ? 'inline-flex' : 'none';
    saveExportPdfButton.disabled = !currentUserId || saveExportInFlight;
    saveExportPdfButton.textContent = saveExportInFlight ? 'Saving & Downloading…' : 'Save & Download PDF';
    saveExportPdfButton.title = currentUserId ? '' : 'A user_id is required to save to the dashboard.';
  }
}

import { ATTRIBUTE_FIELDS, SKILL_FIELDS } from '../state.js';
import { canIncreaseAttribute, canIncreaseSkill, getTraitDefinition, getAttributeSpent, getSkillSpent, titleize } from '../logic.js';

export function renderTraitBudgets(state, root, buildDotRows, rerender) {
  if (state.step >= 4 && state.step <= 6) {
    const category = state.step === 4 ? 'power' : state.step === 5 ? 'finesse' : 'resistance';
    const rows = ATTRIBUTE_FIELDS[category] || [];
    const getRowMeta = (fieldName) => ({
      helpText: getTraitDefinition(state, fieldName, 'attribute'),
      canDecrease: state.attributes[fieldName] > 1,
      canIncrease: canIncreaseAttribute(state, fieldName),
      doubleCostAvailable: state.attributes[fieldName] === 4,
    });
    buildDotRows(`guided-${category}-rows`, rows, state.attributes, (fieldName) => {
      if (state.attributes[fieldName] <= 1) {
        return;
      }
      state.attributes[fieldName] -= 1;
      rerender();
    }, (fieldName) => {
      if (!canIncreaseAttribute(state, fieldName)) {
        return;
      }
      state.attributes[fieldName] += 1;
      rerender();
    }, getRowMeta);
  }

  if (state.step >= 8 && state.step <= 10) {
    const category = state.step === 8 ? 'mental' : state.step === 9 ? 'physical' : 'social';
    const rows = SKILL_FIELDS[category] || [];
    const getRowMeta = (fieldName) => ({
      helpText: getTraitDefinition(state, fieldName, 'skill'),
      canDecrease: state.skills[fieldName] > 0,
      canIncrease: canIncreaseSkill(state, fieldName),
      doubleCostAvailable: state.skills[fieldName] === 4,
    });
    buildDotRows(`guided-${category}-rows`, rows, state.skills, (fieldName) => {
      if (state.skills[fieldName] <= 0) {
        return;
      }
      state.skills[fieldName] -= 1;
      rerender();
    }, (fieldName) => {
      if (!canIncreaseSkill(state, fieldName)) {
        return;
      }
      state.skills[fieldName] += 1;
      rerender();
    }, getRowMeta);
  }

  ['power', 'finesse', 'resistance'].forEach((category) => {
    const expected = state.attributePriority.best === category ? 5 : state.attributePriority.middle === category ? 4 : state.attributePriority.worst === category ? 3 : 0;
    const spent = getAttributeSpent(state, category);
    const el = root.querySelector(`#guided-${category}-budget`);
    if (el) {
      el.textContent = `Spent ${spent} / ${expected} points.`;
    }
  });

  ['mental', 'physical', 'social'].forEach((category) => {
    const expected = state.skillPriority.best === category ? 11 : state.skillPriority.middle === category ? 7 : state.skillPriority.worst === category ? 4 : 0;
    const spent = getSkillSpent(state, category);
    const el = root.querySelector(`#guided-${category}-budget`);
    if (el) {
      el.textContent = `Spent ${spent} / ${expected} dots.`;
    }
  });

  const attrSummary = root.querySelector('#guided-attr-priority-summary');
  if (attrSummary && !attrSummary.textContent) {
    attrSummary.textContent = `Best: ${titleize(state.attributePriority.best || '') || '?'} | Middle: ${titleize(state.attributePriority.middle || '') || '?'} | Worst: ${titleize(state.attributePriority.worst || '') || '?'}`;
  }
}

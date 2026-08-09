import { ATTRIBUTE_CATEGORIES, SKILL_CATEGORIES, VICES, VIRTUES } from '../state.js';
import { deriveMiddle, titleize } from '../logic.js';

export function renderChoiceSteps(state, root, buildChoices, rerender) {
  buildChoices('guided-vice-grid', VICES, state.vice, (value) => {
    state.vice = value;
    rerender();
  });

  buildChoices('guided-virtue-grid', VIRTUES, state.virtue, (value) => {
    state.virtue = value;
    rerender();
  });

  buildChoices(
    'guided-attr-best',
    ATTRIBUTE_CATEGORIES.map((value) => ({ value, label: titleize(value), description: '' })),
    state.attributePriority.best,
    (value) => {
      state.attributePriority.best = value;
      if (state.attributePriority.worst === value) {
        state.attributePriority.worst = '';
      }
      state.attributePriority.middle = deriveMiddle(state.attributePriority.best, state.attributePriority.worst, ATTRIBUTE_CATEGORIES);
      rerender();
    },
  );

  buildChoices(
    'guided-attr-worst',
    ATTRIBUTE_CATEGORIES.filter((value) => value !== state.attributePriority.best).map((value) => ({ value, label: titleize(value), description: '' })),
    state.attributePriority.worst,
    (value) => {
      state.attributePriority.worst = value;
      state.attributePriority.middle = deriveMiddle(state.attributePriority.best, state.attributePriority.worst, ATTRIBUTE_CATEGORIES);
      rerender();
    },
  );

  buildChoices(
    'guided-skill-best',
    SKILL_CATEGORIES.map((value) => ({ value, label: titleize(value), description: '' })),
    state.skillPriority.best,
    (value) => {
      state.skillPriority.best = value;
      if (state.skillPriority.worst === value) {
        state.skillPriority.worst = '';
      }
      state.skillPriority.middle = deriveMiddle(state.skillPriority.best, state.skillPriority.worst, SKILL_CATEGORIES);
      rerender();
    },
  );

  buildChoices(
    'guided-skill-worst',
    SKILL_CATEGORIES.filter((value) => value !== state.skillPriority.best).map((value) => ({ value, label: titleize(value), description: '' })),
    state.skillPriority.worst,
    (value) => {
      state.skillPriority.worst = value;
      state.skillPriority.middle = deriveMiddle(state.skillPriority.best, state.skillPriority.worst, SKILL_CATEGORIES);
      rerender();
    },
  );

  const attrSummary = root.querySelector('#guided-attr-priority-summary');
  if (attrSummary) {
    attrSummary.textContent = `Best: ${titleize(state.attributePriority.best || '') || '?'} | Middle: ${titleize(state.attributePriority.middle || '') || '?'} | Worst: ${titleize(state.attributePriority.worst || '') || '?'}`;
  }

  const skillSummary = root.querySelector('#guided-skill-priority-summary');
  if (skillSummary) {
    skillSummary.textContent = `Best: ${state.skillPriority.best || '?'} | Middle: ${state.skillPriority.middle || '?'} | Worst: ${state.skillPriority.worst || '?'}`;
  }
}

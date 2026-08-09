import {
  ATTRIBUTE_CATEGORIES,
  ATTRIBUTE_FIELDS,
  BASE_TEMPLATE,
  SKILL_CATEGORIES,
  SKILL_FIELDS,
  STEP_LABELS,
  VICES,
  VIRTUES,
  createWizardState,
} from './state.js';

export function titleize(value) {
  return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getTraitDefinition(state, fieldName, kind = 'attribute') {
  const key = `${kind}:${String(fieldName || '').trim()}`;
  return state.traitDefinitions[key] || '';
}

export function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function deriveMiddle(best, worst, categories) {
  return categories.find((value) => value !== best && value !== worst) || '';
}

export function attributeCost(dots) {
  if (dots <= 4) {
    return dots - 1;
  }
  return 5;
}

export function skillCost(dots) {
  if (dots <= 4) {
    return dots;
  }
  return 6;
}

export function budgetForCategory(priorityState, category, budgetMap) {
  if (priorityState.best === category) {
    return budgetMap.best;
  }
  if (priorityState.middle === category) {
    return budgetMap.middle;
  }
  if (priorityState.worst === category) {
    return budgetMap.worst;
  }
  return 0;
}

export function getAttributeSpent(state, category) {
  return (ATTRIBUTE_FIELDS[category] || []).reduce((sum, field) => sum + attributeCost(state.attributes[field]), 0);
}

export function getSkillSpent(state, category) {
  return (SKILL_FIELDS[category] || []).reduce((sum, field) => sum + skillCost(state.skills[field]), 0);
}

export function findAttributeCategory(fieldName) {
  return ATTRIBUTE_CATEGORIES.find((category) => ATTRIBUTE_FIELDS[category].includes(fieldName)) || '';
}

export function findSkillCategory(fieldName) {
  return SKILL_CATEGORIES.find((category) => SKILL_FIELDS[category].includes(fieldName)) || '';
}

export function canIncreaseAttribute(state, fieldName) {
  if (state.attributes[fieldName] >= 5) {
    return false;
  }
  const category = findAttributeCategory(fieldName);
  const budget = budgetForCategory(state.attributePriority, category, { best: 5, middle: 4, worst: 3 });
  if (!budget) {
    return false;
  }
  const currentDots = state.attributes[fieldName];
  const extraCost = attributeCost(currentDots + 1) - attributeCost(currentDots);
  return getAttributeSpent(state, category) + extraCost <= budget;
}

export function canIncreaseSkill(state, fieldName) {
  if (state.skills[fieldName] >= 5) {
    return false;
  }
  const category = findSkillCategory(fieldName);
  const budget = budgetForCategory(state.skillPriority, category, { best: 11, middle: 7, worst: 4 });
  if (!budget) {
    return false;
  }
  const currentDots = state.skills[fieldName];
  const extraCost = skillCost(currentDots + 1) - skillCost(currentDots);
  return getSkillSpent(state, category) + extraCost <= budget;
}

export function meritRatingToText(ratingArray) {
  const ratings = Array.isArray(ratingArray)
    ? Array.from(new Set(ratingArray.map((value) => Number(value)).filter((value) => Number.isFinite(value)))).sort((left, right) => left - right)
    : [];
  if (!ratings.length) {
    return '-';
  }
  if (ratings.length === 1) {
    return String(ratings[0]);
  }

  const isSequential = ratings.length >= 3 && ratings.every((value, index) => index === 0 || value === ratings[index - 1] + 1);
  if (isSequential) {
    return `${ratings[0]}-${ratings[ratings.length - 1]}`;
  }

  return ratings.join(' or ');
}

export function getSelectedMeritRatingByName(state, name) {
  const target = String(name || '').trim().toLowerCase();
  const merit = state.selectedMerits.find((entry) => String(entry.name || '').trim().toLowerCase() === target);
  return merit ? Number(merit.rating || 0) : 0;
}

export function getAttributeValueByLabel(state, label) {
  const key = ATTRIBUTE_LABEL_TO_KEY[String(label || '').trim()];
  if (!key) {
    return null;
  }
  return Number(state.attributes[key] || 0);
}

export function getSkillValueByLabel(state, label) {
  const key = SKILL_LABEL_TO_KEY[String(label || '').trim()];
  if (!key) {
    return null;
  }
  return Number(state.skills[key] || 0);
}

export function evaluateNamedRequirement(state, name, requiredRating) {
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return false;
  }

  const threshold = Number.isFinite(Number(requiredRating)) ? Number(requiredRating) : 1;
  const attributeValue = getAttributeValueByLabel(state, cleanName);
  if (attributeValue !== null) {
    return attributeValue >= threshold;
  }

  const skillValue = getSkillValueByLabel(state, cleanName);
  if (skillValue !== null) {
    return skillValue >= threshold;
  }

  const meritRating = getSelectedMeritRatingByName(state, cleanName);
  return meritRating >= threshold;
}

export function getAttributeValueByKey(state, targetName) {
  const key = String(targetName || '').trim();
  if (!key) {
    return null;
  }
  const value = Number(state.attributes[key] || 0);
  return Number.isFinite(value) ? value : null;
}

export function getSkillValueByKey(state, targetName) {
  const key = String(targetName || '').trim();
  if (!key) {
    return null;
  }
  const value = Number(state.skills[key] || 0);
  return Number.isFinite(value) ? value : null;
}

export function evaluateAttributeClause(state, clause) {
  if (!clause || typeof clause !== 'object') {
    return { met: true, enforceable: false, reason: 'Unsupported prerequisite' };
  }

  const target = String(clause.target || '').trim();
  const threshold = Number.isFinite(Number(clause.min)) ? Number(clause.min) : 0;
  if (!target) {
    return { met: true, enforceable: false, reason: 'Missing prerequisite target' };
  }

  if (target === 'resistance_attribute') {
    const met = ATTRIBUTE_FIELDS.resistance.some((key) => Number(state.attributes[key] || 0) >= threshold);
    return { met, enforceable: true, reason: '' };
  }

  if (target === 'mental_attribute') {
    const met = ATTRIBUTE_FIELDS.power.some((key) => Number(state.attributes[key] || 0) >= threshold);
    return { met, enforceable: true, reason: '' };
  }

  const value = getAttributeValueByKey(state, target);
  if (value === null) {
    return { met: true, enforceable: false, reason: `Unsupported attribute prerequisite: ${target}` };
  }

  return { met: value >= threshold, enforceable: true, reason: '' };
}

export function evaluateSkillClause(state, clause) {
  if (!clause || typeof clause !== 'object') {
    return { met: true, enforceable: false, reason: 'Unsupported prerequisite' };
  }

  const target = String(clause.target || '').trim();
  const threshold = Number.isFinite(Number(clause.min)) ? Number(clause.min) : 0;
  if (!target) {
    return { met: true, enforceable: false, reason: 'Missing prerequisite target' };
  }

  if (target === 'mental_skill') {
    const met = SKILL_FIELDS.mental.some((key) => Number(state.skills[key] || 0) >= threshold);
    return { met, enforceable: true, reason: '' };
  }

  if (target === 'skill') {
    const met = Object.values(state.skills).some((value) => Number(value || 0) >= threshold);
    return { met, enforceable: true, reason: '' };
  }

  const value = getSkillValueByKey(state, target);
  if (value === null) {
    return { met: true, enforceable: false, reason: `Unsupported skill prerequisite: ${target}` };
  }

  return { met: value >= threshold, enforceable: true, reason: '' };
}

export function evaluateMeritClause(state, clause) {
  if (!clause || typeof clause !== 'object') {
    return { met: true, enforceable: false, reason: 'Unsupported prerequisite' };
  }

  const target = String(clause.target || '').trim();
  const threshold = Number.isFinite(Number(clause.min)) ? Number(clause.min) : 0;
  if (!target) {
    return { met: true, enforceable: false, reason: 'Missing prerequisite target' };
  }

  const meritRating = getSelectedMeritRatingByName(state, target);
  return { met: meritRating >= threshold, enforceable: true, reason: '' };
}

export function evaluateSkillCountClause(state, clause) {
  if (!clause || typeof clause !== 'object') {
    return { met: true, enforceable: false, reason: 'Unsupported prerequisite' };
  }

  const threshold = Number.isFinite(Number(clause.min)) ? Number(clause.min) : 0;
  const requiredCount = Number.isFinite(Number(clause.count)) ? Number(clause.count) : 2;
  const count = Object.values(state.skills).filter((value) => Number(value || 0) >= threshold).length;
  return { met: count >= requiredCount, enforceable: true, reason: '' };
}

export function evaluatePrerequisiteClause(state, clause) {
  if (!clause || typeof clause !== 'object') {
    return { met: true, enforceable: false, reason: 'Unsupported prerequisite' };
  }

  switch (clause.type) {
    case 'attribute':
      return evaluateAttributeClause(state, clause);
    case 'skill':
      return evaluateSkillClause(state, clause);
    case 'merit':
      return evaluateMeritClause(state, clause);
    case 'skill_count':
      return evaluateSkillCountClause(state, clause);
    case 'any': {
      const clauses = Array.isArray(clause.clauses) ? clause.clauses : [];
      if (!clauses.length) {
        return { met: true, enforceable: false, reason: 'Missing any-group clauses' };
      }
      const results = clauses.map((item) => evaluatePrerequisiteClause(state, item));
      const enforceableResults = results.filter((item) => item.enforceable);
      if (!enforceableResults.length) {
        return { met: true, enforceable: false, reason: 'Informational any-group prerequisite' };
      }
      return { met: enforceableResults.some((item) => item.met), enforceable: true, reason: '' };
    }
    default:
      return { met: true, enforceable: false, reason: `Informational prerequisite: ${String(clause.type || 'custom').trim()}` };
  }
}

export function evaluateMeritPrerequisites(state, prerequisites, prerequisitesText) {
  const structured = Array.isArray(prerequisites) ? prerequisites : [];
  if (structured.length) {
    const unmet = [];
    let hasEnforceableClause = false;
    structured.forEach((clause) => {
      const result = evaluatePrerequisiteClause(state, clause);
      if (result.enforceable) {
        hasEnforceableClause = true;
        if (!result.met) {
          unmet.push(result.reason || 'Prerequisite not met');
        }
      }
    });

    if (!hasEnforceableClause) {
      return { met: true, reason: '', enforceable: false, informational: String(prerequisitesText || '').trim() };
    }

    if (!unmet.length) {
      return { met: true, reason: '', enforceable: true, informational: String(prerequisitesText || '').trim() };
    }

    return { met: false, reason: `Prerequisites not met: ${unmet.join('; ')}`, enforceable: true, informational: String(prerequisitesText || '').trim() };
  }

  const raw = String(prerequisitesText || '').trim();
  if (!raw) {
    return { met: true, reason: '', enforceable: false, informational: '' };
  }

  return { met: true, reason: '', enforceable: false, informational: raw };
}

export function selectedMeritPoints(state) {
  return state.selectedMerits.reduce((sum, merit) => sum + Number(merit.rating || 0), 0);
}

export function computeDerivedValues(state) {
  const stamina = Number(state.attributes.stamina || 0);
  const size = Number(state.size || 0);
  const resolve = Number(state.attributes.resolve || 0);
  const composure = Number(state.attributes.composure || 0);
  const strength = Number(state.attributes.strength || 0);
  const dexterity = Number(state.attributes.dexterity || 0);
  const wits = Number(state.attributes.wits || 0);

  return {
    health: stamina + size,
    willpower: resolve + composure,
    speed: strength + dexterity + 5,
    defense: Math.min(dexterity, wits),
    initiative: dexterity + composure,
  };
}

export function buildResultJson(state) {
  const data = JSON.parse(JSON.stringify(BASE_TEMPLATE));
  const derived = computeDerivedValues(state);
  data.character_details.name = state.characterName;
  data.character_details.player = state.playerName;
  data.character_details.age = state.characterAge;
  data.character_details.concept = state.concept;
  data.character_details.virtue = state.virtue;
  data.character_details.vice = state.vice;

  data.attributes.mental.intelligence = state.attributes.intelligence;
  data.attributes.mental.wits = state.attributes.wits;
  data.attributes.mental.resolve = state.attributes.resolve;
  data.attributes.physical.strength = state.attributes.strength;
  data.attributes.physical.dexterity = state.attributes.dexterity;
  data.attributes.physical.stamina = state.attributes.stamina;
  data.attributes.social.presence = state.attributes.presence;
  data.attributes.social.manipulation = state.attributes.manipulation;
  data.attributes.social.composure = state.attributes.composure;

  SKILL_CATEGORIES.forEach((category) => {
    SKILL_FIELDS[category].forEach((fieldName) => {
      data.skills[category][fieldName] = state.skills[fieldName];
    });
  });

  data.guided_creation = {
    attribute_priority: state.attributePriority,
    skill_priority: state.skillPriority,
  };
  data.other_details.merits = state.selectedMerits.map((merit) => ({ name: merit.name, rating: merit.rating }));
  data.other_details.flaws = state.selectedFlaws.map((flaw) => ({
    name: flaw.name,
    category: flaw.category,
    description: flaw.description,
    source: flaw.source,
    is_custom: Boolean(flaw.is_custom),
  }));
  data.other_details.size = state.size;
  data.other_details.health = derived.health;
  data.other_details.willpower = derived.willpower;
  data.other_details.speed = derived.speed;
  data.other_details.defense = derived.defense;
  data.other_details.initiative_mod = derived.initiative;
  data.other_details.morality = state.morality;
  data.other_details.experience = String(data.other_details.experience || '').trim();
  return data;
}

export const ATTRIBUTE_LABEL_TO_KEY = {
  Strength: 'strength',
  Dexterity: 'dexterity',
  Stamina: 'stamina',
  Presence: 'presence',
  Manipulation: 'manipulation',
  Composure: 'composure',
  Intelligence: 'intelligence',
  Wits: 'wits',
  Resolve: 'resolve',
};

export const SKILL_LABEL_TO_KEY = {
  'Animal Ken': 'animal_ken',
  Empathy: 'empathy',
  Expression: 'expression',
  Intimidation: 'intimidation',
  Persuasion: 'persuasion',
  Socialize: 'socialize',
  Streetwise: 'streetwise',
  Subterfuge: 'subterfuge',
  Academics: 'academics',
  Computer: 'computer',
  Crafts: 'crafts',
  Investigation: 'investigation',
  Medicine: 'medicine',
  Occult: 'occult',
  Politics: 'politics',
  Science: 'science',
  Athletics: 'athletics',
  Brawl: 'brawl',
  Drive: 'drive',
  Firearms: 'firearms',
  Larceny: 'larceny',
  Stealth: 'stealth',
  Survival: 'survival',
  Weaponry: 'weaponry',
};

export { BASE_TEMPLATE, STEP_LABELS, VICES, VIRTUES, createWizardState } from './state.js';

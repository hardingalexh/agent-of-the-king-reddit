export const VICES = [
  { value: 'Pride', description: 'You value your own accomplishments and believe you deserve recognition.' },
  { value: 'Greed', description: 'You are driven by the desire to acquire and possess more.' },
  { value: 'Lust', description: 'You are driven by desire and seek gratification through passion.' },
  { value: 'Envy', description: 'You resent what others have and desire what belongs to them.' },
  { value: 'Gluttony', description: 'You indulge your appetites and have difficulty denying yourself pleasure.' },
  { value: 'Wrath', description: 'You respond to problems with anger, aggression, or violence.' },
  { value: 'Sloth', description: 'You avoid effort and responsibility, preferring the path of least resistance.' },
];

export const VIRTUES = [
  { value: 'Faith', description: 'You place your trust in something greater than yourself.' },
  { value: 'Hope', description: 'You believe that things can become better, even in difficult circumstances.' },
  { value: 'Charity', description: 'You are motivated by compassion and a desire to help others.' },
  { value: 'Fortitude', description: 'You endure hardship and refuse to give up when things become difficult.' },
  { value: 'Justice', description: 'You believe people should be treated fairly and that wrongs should be corrected.' },
  { value: 'Prudence', description: 'You think carefully before acting and consider the consequences of your choices.' },
  { value: 'Temperance', description: 'You exercise restraint and seek balance rather than excess.' },
];

export const ATTRIBUTE_CATEGORIES = ['power', 'finesse', 'resistance'];
export const ATTRIBUTE_FIELDS = {
  power: ['intelligence', 'strength', 'presence'],
  finesse: ['dexterity', 'wits', 'manipulation'],
  resistance: ['stamina', 'resolve', 'composure'],
};
export const SKILL_CATEGORIES = ['mental', 'physical', 'social'];
export const SKILL_FIELDS = {
  mental: ['academics', 'computer', 'crafts', 'investigation', 'medicine', 'occult', 'politics', 'science'],
  physical: ['athletics', 'brawl', 'drive', 'firearms', 'larceny', 'stealth', 'survival', 'weaponry'],
  social: ['animal_ken', 'empathy', 'expression', 'intimidation', 'persuasion', 'socialize', 'streetwise', 'subterfuge'],
};

export const BASE_TEMPLATE = {
  sheet_type: 'NWoD 1-Page Character Sheet',
  system: 'World of Darkness',
  setting: 'Mortals',
  source_pdf: 'KingSheets/Systems/World of Darkness/Mortals/NWoD1-Page_Editable.pdf',
  character_details: {
    name: '', player: '', age: '', concept: '', virtue: '', vice: '', chronicle: '', faction: '', group_name: '',
  },
  attributes: {
    mental: { intelligence: '', wits: '', resolve: '' },
    physical: { strength: '', dexterity: '', stamina: '' },
    social: { presence: '', manipulation: '', composure: '' },
  },
  skills: {
    mental: { academics: '', computer: '', crafts: '', investigation: '', medicine: '', occult: '', politics: '', science: '' },
    physical: { athletics: '', brawl: '', drive: '', firearms: '', larceny: '', stealth: '', survival: '', weaponry: '' },
    social: { animal_ken: '', empathy: '', expression: '', intimidation: '', persuasion: '', socialize: '', streetwise: '', subterfuge: '' },
  },
  other_details: {
    merits: [], flaws: [], health: '', willpower: '', size: '', speed: '', defense: '', armor: '', initiative_mod: '', experience: '', morality: '', weapons: [], equipment: [],
  },
  rules_reference: {
    attributes: '5/4/3', skills: '11/7/4 (+3 specialties)', merits: '7', health_formula: 'Stamina + Size', willpower_formula: 'Resolve + Composure',
    size_reference: '5 for adult humans', defense_formula: 'Lowest of Dexterity or Wits', initiative_formula: 'Dexterity + Composure', speed_formula: 'Strength + Dexterity + 5', starting_morality: '7',
  },
  copyright: 'Copyright 2004 White Wolf Publishing http://www.worldofdarkness.com',
};

export const STEP_LABELS = [
  'Concept',
  'Virtue and Vice',
  'Attribute Categories',
  'Power Attributes',
  'Finesse Attributes',
  'Resistance Attributes',
  'Skill Categories',
  'Mental Skills',
  'Physical Skills',
  'Social Skills',
  'Merits',
  'Flaws',
  'Exception Stats',
  'Derived Stats',
  'Review',
  'Character Details',
];

export function createWizardState(defaultPlayerName = '', defaultUserId = '') {
  const state = {
    step: 1,
    concept: '',
    virtue: '',
    vice: '',
    traitDefinitions: {},
    attributePriority: { best: '', middle: '', worst: '' },
    skillPriority: { best: '', middle: '', worst: '' },
    attributes: {},
    skills: {},
    meritsCatalog: [],
    meritsLoaded: false,
    meritSearch: '',
    selectedMerits: [],
    flawsCatalog: [],
    flawsLoaded: false,
    flawSearch: '',
    customFlawName: '',
    selectedFlaws: [],
    size: 5,
    morality: 7,
    characterName: '',
    playerName: String(defaultPlayerName || ''),
    characterAge: '',
    userId: String(defaultUserId || ''),
  };

  Object.values(ATTRIBUTE_FIELDS).forEach((fields) => {
    fields.forEach((field) => {
      state.attributes[field] = 1;
    });
  });
  Object.values(SKILL_FIELDS).forEach((fields) => {
    fields.forEach((field) => {
      state.skills[field] = 0;
    });
  });

  return state;
}

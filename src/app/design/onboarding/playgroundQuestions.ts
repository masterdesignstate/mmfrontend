import type { EditorEdit, EditorQuestion } from '@/services/api';
import {
  ALCOHOL,
  CIGARETTES,
  DIET,
  EDUCATION,
  ETHNICITY,
  EXERCISE,
  FAITH,
  FEMALE,
  HAVE_KIDS,
  IDEOLOGY,
  MALE,
  MARIJUANA,
  MANDATORY_QUESTION_PROMPTS,
  MANDATORY_QUESTION_TITLES,
  POLITICS,
  RELATIONSHIP,
  RELIGION,
  VAPE,
  WANT_KIDS,
  isMandatoryQuestionNumber,
} from '@/constants/mandatoryQuestions';

const SCALE = [1, 2, 3, 4, 5];
const PREFIX = 'playground_onboarding_';

function row(number: number, name: string, text: string, stops = SCALE): EditorQuestion {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    id: `playground-${number}-${slug}`,
    number,
    name,
    text,
    group: MANDATORY_QUESTION_TITLES[number] || '',
    stops,
    labels: {},
    skipMe: false,
    skipMatch: false,
    me: null,
    span: null,
    active: false,
    importance: 3,
    note: '',
    required: false,
    shared: true,
  };
}

function named(number: number, names: string[], textFor: (name: string) => string, stops = SCALE) {
  return names.map(name => row(number, name, textFor(name), stops));
}

function single(number: number) {
  const title = MANDATORY_QUESTION_TITLES[number];
  const stops = number === HAVE_KIDS ? [1, 5] : SCALE;
  return [row(number, title, MANDATORY_QUESTION_PROMPTS[number], stops)];
}

const QUESTIONS: Record<number, EditorQuestion[]> = {
  [RELATIONSHIP]: named(RELATIONSHIP, ['Friend', 'Hookup', 'Date', 'Partner'], name => {
    const interest: Record<string, string> = { Friend: 'friends', Hookup: 'hookups', Date: 'dating', Partner: 'a partner' };
    return `How much are you interested in ${interest[name]}?`;
  }),
  [FEMALE]: single(FEMALE),
  [MALE]: single(MALE),
  [ETHNICITY]: named(ETHNICITY, [
    'African', 'Black', 'Central Asian', 'East Asian', 'Latino', 'Middle Eastern',
    'Native American', 'Other', 'Pacific Islander', 'South Asian', 'Southeast Asian', 'White',
  ], name => `To what extent does ${name} describe you?`),
  [EDUCATION]: named(EDUCATION, [
    'Doctorate', 'Masters', 'Undergraduate', 'Trade', 'High School', 'Pre High School',
  ], name => `What is your experience with ${name} education?`, [1, 3, 5]),
  [DIET]: named(DIET, ['Vegan', 'Vegetarian', 'Pescatarian', 'Mediterranean', 'Omnivore', 'Carnivore'],
    name => name === 'Omnivore' ? 'Do you eat meat?' : `Do you identify as ${name.toLowerCase()}?`, [1, 5]),
  [EXERCISE]: single(EXERCISE),
  [ALCOHOL]: single(ALCOHOL),
  [CIGARETTES]: single(CIGARETTES),
  [VAPE]: single(VAPE),
  [MARIJUANA]: single(MARIJUANA),
  [RELIGION]: single(RELIGION),
  [POLITICS]: single(POLITICS),
  [WANT_KIDS]: single(WANT_KIDS),
  [HAVE_KIDS]: single(HAVE_KIDS),
  [FAITH]: named(FAITH, [
    'Christian', 'Muslim', 'Jewish', 'Buddhist', 'Pagan', 'Other',
    'Spiritual', 'Atheist', 'Agnostic', 'Nonspiritual', 'Hindu',
  ], name => `How strongly do you identify as ${name}?`),
  [IDEOLOGY]: named(IDEOLOGY, ['Left', 'Right', 'Moderate', 'Independent', 'Anarchist', 'Apolitical'],
    name => `How strongly do you identify as ${name}?`),
};

export function playgroundQuestions(number: number): EditorQuestion[] {
  return (QUESTIONS[number] || []).map(question => ({ ...question }));
}

const draftKey = (number: number) => `${PREFIX}draft_${number}`;
const savedKey = (number: number) => `${PREFIX}saved_${number}`;
const answeredKey = `${PREFIX}answered`;

export function playgroundDraftKey(number: number) {
  return draftKey(number);
}

export function readPlaygroundAnswered(): number[] {
  try {
    const raw = sessionStorage.getItem(answeredKey);
    const values = raw ? JSON.parse(raw) : [];
    return Array.isArray(values) ? values.filter(isMandatoryQuestionNumber) : [];
  } catch {
    return [];
  }
}

export function readPlaygroundSaved(number: number): Record<string, EditorEdit> {
  try {
    const raw = sessionStorage.getItem(savedKey(number));
    const saved = raw ? JSON.parse(raw) : {};
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

export function savePlaygroundAnswer(number: number, rows: EditorQuestion[], edits: Record<string, EditorEdit>) {
  const saved = Object.fromEntries(rows.map(question => [question.id, { ...edits[question.id] }]));
  sessionStorage.setItem(savedKey(number), JSON.stringify(saved));
  sessionStorage.removeItem(draftKey(number));
  const answered = new Set(readPlaygroundAnswered());
  answered.add(number);
  sessionStorage.setItem(answeredKey, JSON.stringify([...answered]));
}

export function clearPlayground() {
  const keys: string[] = [];
  for (let index = 0; index < sessionStorage.length; index += 1) {
    const key = sessionStorage.key(index);
    if (key?.startsWith(PREFIX)) keys.push(key);
  }
  keys.forEach(key => sessionStorage.removeItem(key));
}

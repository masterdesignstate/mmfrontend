import type { AnswerValueLabel } from '@/utils/answerValues';
import { DEFAULT_SCALE_LABELS } from '@/constants/answerLabels';

/**
 * Canonical numbering for the mandatory onboarding questions.
 *
 * Gender, Habits and Kids used to pack two or three sub-questions behind a single
 * `question_number`, which forced the onboarding page to label every slider row. They are
 * now standalone questions. Faith and Ideology were optional until September 2026, when they
 * joined the mandatory block. Marijuana follows Vape. Faith follows Religion and
 * Ideology follows Politics, and the stored numbers follow that walk: Faith is 13,
 * Politics 14, Ideology 15, Want Kids 16, Have Kids 17. Optional questions start
 * at 18. Answers stayed on the same questions when the numbers moved.
 * Import from here rather than writing the literals — the numbers appear in routing,
 * scale captions, exclusion rules and profile icons, and they are easy to miss one at a time.
 *
 * Mirrors `mmbackend/api/mandatory_questions.py`; keep the two in step.
 */
export const RELATIONSHIP = 1;
export const FEMALE = 2;
export const MALE = 3;
export const ETHNICITY = 4;
export const EDUCATION = 5;
export const DIET = 6;
export const EXERCISE = 7;
export const ALCOHOL = 8;
export const CIGARETTES = 9;
export const VAPE = 10;
export const MARIJUANA = 11;
export const RELIGION = 12;
export const FAITH = 13;
export const POLITICS = 14;
export const IDEOLOGY = 15;
export const WANT_KIDS = 16;
export const HAVE_KIDS = 17;

export const LAST_MANDATORY_QUESTION_NUMBER = HAVE_KIDS;
export const FIRST_OPTIONAL_QUESTION_NUMBER = LAST_MANDATORY_QUESTION_NUMBER + 1;

export const isMandatoryQuestionNumber = (questionNumber?: number | null): boolean => {
  const number = Number(questionNumber);
  return Number.isInteger(number) && number >= RELATIONSHIP && number <= LAST_MANDATORY_QUESTION_NUMBER;
};

export const isOptionalQuestionNumber = (questionNumber?: number | null): boolean =>
  Number(questionNumber) > LAST_MANDATORY_QUESTION_NUMBER;

/** Questions whose answers are a set of sub-questions sharing one number. */
export const GROUPED_QUESTION_NUMBERS = [ETHNICITY, EDUCATION, DIET, FAITH] as const;

/** The mandatory grouped questions — answered by picking a card, not by moving a slider. */
export const GROUPED_MANDATORY_NUMBERS: number[] = [ETHNICITY, EDUCATION, DIET, FAITH, IDEOLOGY];

/**
 * Yes/no pickers with no slider, for both Me and the ideal match: a tapped option saves 5
 * and every other option saves 1. Mirrors BINARY_QUESTION_NUMBERS in the backend.
 */
export const BINARY_QUESTION_NUMBERS: number[] = [EDUCATION, DIET, FAITH, IDEOLOGY];

/** Shown under the question wherever someone picks from several options. */
export const PICK_ANY_SUBTEXT = "Answer any that apply, and skip the ones that don't.";
export const showsPickAnySubtext = (questionNumber: number): boolean =>
  questionNumber === RELATIONSHIP || GROUPED_MANDATORY_NUMBERS.includes(questionNumber);

/** Placeholder for every note box on an answer. */
export const NOTE_PLACEHOLDER = 'Add context to your answer (optional)';

/**
 * Mandatory questions rendered as a single unlabelled slider per section — everything
 * except Relationship (four rows) and the grouped pickers.
 */
export const SINGLE_SLIDER_QUESTION_NUMBERS = [
  FEMALE, MALE, EXERCISE, ALCOHOL, CIGARETTES, VAPE, MARIJUANA, RELIGION, POLITICS, WANT_KIDS, HAVE_KIDS,
] as const;

/**
 * Want Kids captions, in one place.
 *
 * The wording lived in eight separate literals — two slider scales, two profile chip option
 * lists, two answer-label lookups, the onboarding step and the caption map — so renaming the
 * middle value meant finding all eight. Everything derives from here now.
 */
export const WANT_KIDS_ANSWER_LABELS: Record<number, string> = {
  1: "Don't Want",
  2: 'Doubtful',
  3: 'Open',
  4: 'Eventually',
  5: 'Certain',
};

/** The same captions upper-cased, which is how slider scales render them. */
export const WANT_KIDS_SCALE_CAPTIONS: Record<number, string> = Object.fromEntries(
  Object.entries(WANT_KIDS_ANSWER_LABELS).map(([value, label]) => [Number(value), label.toUpperCase()])
);

export const WANT_KIDS_LABELS: AnswerValueLabel[] = Object.entries(WANT_KIDS_ANSWER_LABELS).map(
  ([value, label]) => ({ value, answer_text: label.toUpperCase() })
);

/** Political engagement captions, in one place for the slider, profile and scale lookups. */
export const POLITICS_ANSWER_LABELS: Record<number, string> = {
  1: 'Uninvolved',
  2: 'Interested',
  3: 'Engaged',
  4: 'Active',
  5: 'Dedicated',
};

export const POLITICS_SCALE_CAPTIONS: Record<number, string> = Object.fromEntries(
  Object.entries(POLITICS_ANSWER_LABELS).map(([value, label]) => [Number(value), label.toUpperCase()])
);

const FREQUENCY_LABELS: AnswerValueLabel[] = [
  { value: '1', answer_text: 'NEVER' },
  { value: '2', answer_text: 'RARELY' },
  { value: '3', answer_text: 'SOMETIMES' },
  { value: '4', answer_text: 'REGULARLY' },
  { value: '5', answer_text: 'DAILY' },
];

export interface OnboardingStep {
  number: number;
  /** Short label shown on question cards, e.g. "8. Alcohol". */
  label: string;
  /** The question as asked about yourself. */
  prompt: string;
  /** The ideal match wording, when idealMatchPrompt() can't derive it from `prompt`. */
  idealPrompt?: string;
  /** Path the step lives at, without the `user_id` query string. */
  route: string;
  /**
   * Everything the single-slider steps need to render before the API answers, so the page
   * paints immediately instead of showing a spinner. Absent for the grouped steps, which
   * pick a sub-question on their own page first.
   */
  question?: {
    id: string;
    labels: AnswerValueLabel[];
    /** Starting slider position when the user has no stored answer yet. */
    defaultAnswer?: number;
  };
}

const questionRoute = (questionNumber: number) => `/auth/question/${questionNumber}`;

/**
 * The onboarding flow in order. Progress, next/back navigation and the introcard's
 * "resume where you left off" map all read from this list. Marijuana follows Vape,
 * Faith follows Religion, and Ideology follows Politics. The numbers follow that order.
 */
export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    number: RELATIONSHIP,
    label: 'Relationships',
    prompt: 'What kinds of relationships are you looking for?',
    route: '/auth/relationship',
  },
  {
    number: FEMALE,
    label: 'Female gender',
    prompt: 'How much does the female gender reflect your identity?',
    idealPrompt: 'To what extent would your ideal match identify as female?',
    route: questionRoute(FEMALE),
    question: {
      id: '45e0858e-8870-4378-ac4a-02e1043b5c2e',
      labels: DEFAULT_SCALE_LABELS,
    },
  },
  {
    number: MALE,
    label: 'Male gender',
    prompt: 'How much does the male gender reflect your identity?',
    idealPrompt: 'To what extent would your ideal match identify as male?',
    route: questionRoute(MALE),
    question: {
      id: 'bfc597fe-fa90-46b3-9ac8-e98968b46efa',
      labels: DEFAULT_SCALE_LABELS,
    },
  },
  {
    number: ETHNICITY,
    label: 'Ethnicity',
    prompt: 'What ethnicity best describes you?',
    route: '/auth/ethnicity',
  },
  {
    number: EDUCATION,
    label: 'Education',
    prompt: 'What is your highest level of education?',
    route: '/auth/education',
  },
  {
    number: DIET,
    label: 'Diet',
    prompt: 'Which diet best describes you?',
    route: '/auth/diet',
  },
  {
    number: EXERCISE,
    label: 'Exercise',
    prompt: 'How frequently do you exercise?',
    route: questionRoute(EXERCISE),
    question: {
      id: '69340c6a-ab20-441c-b3d6-5564d9808998',
      labels: FREQUENCY_LABELS,
    },
  },
  {
    number: ALCOHOL,
    label: 'Alcohol',
    prompt: 'How often do you drink alcohol?',
    route: questionRoute(ALCOHOL),
    question: {
      id: 'befc610f-6fda-4b0e-9b5a-8100ec0d14e7',
      labels: FREQUENCY_LABELS,
    },
  },
  {
    number: CIGARETTES,
    label: 'Cigarettes',
    prompt: 'How often do you smoke cigarettes?',
    route: questionRoute(CIGARETTES),
    question: {
      id: '13d18dd3-00c1-4f86-9337-24fc07e24091',
      labels: FREQUENCY_LABELS,
    },
  },
  {
    number: VAPE,
    label: 'Vape',
    prompt: 'How often do you vape?',
    route: questionRoute(VAPE),
    question: {
      id: '07453d3e-5f22-4b73-9cd5-a09520b412b5',
      labels: FREQUENCY_LABELS,
    },
  },
  {
    number: MARIJUANA,
    label: 'Marijuana',
    prompt: 'How often do you smoke marijuana?',
    route: questionRoute(MARIJUANA),
    question: {
      id: 'c4a1e8d2-6b37-4f91-8d5a-1e9c0b7a3f64',
      labels: FREQUENCY_LABELS,
    },
  },
  {
    number: RELIGION,
    label: 'Religion',
    prompt: 'How often do you practice religion?',
    route: questionRoute(RELIGION),
    question: {
      id: '66545c20-b2df-4e26-80fc-756a54cd51f3',
      labels: FREQUENCY_LABELS,
    },
  },
  {
    number: FAITH,
    label: 'Faith',
    prompt: 'What faith do you identify with?',
    route: '/auth/faith',
  },
  {
    number: POLITICS,
    label: 'Political engagement',
    prompt: 'How politically engaged are you?',
    route: questionRoute(POLITICS),
    question: {
      id: 'dde017cd-7065-4ac0-9413-cac7e155e93e',
      labels: Object.entries(POLITICS_SCALE_CAPTIONS).map(([value, answer_text]) => ({ value, answer_text })),
    },
  },
  {
    number: IDEOLOGY,
    label: 'Political ideology',
    prompt: 'What ideology do you identify with?',
    route: '/auth/ideology',
  },
  {
    number: WANT_KIDS,
    label: 'Wanting children',
    prompt: 'Do you want children?',
    route: questionRoute(WANT_KIDS),
    question: {
      id: 'b3d3b8c8-f1ef-43ce-8e36-1b78b75848c6',
      labels: WANT_KIDS_LABELS,
    },
  },
  {
    number: HAVE_KIDS,
    label: 'Having children',
    prompt: 'Do you have kids?',
    route: questionRoute(HAVE_KIDS),
    // Yes/no: only the two ends are selectable, and the old Kids page started on "HAVE".
    question: {
      id: '4be86e73-87be-4c81-a66a-5490255f3e3b',
      labels: [
        { value: '1', answer_text: "DON'T HAVE" },
        { value: '5', answer_text: 'HAVE' },
      ],
      defaultAnswer: 5,
    },
  },
];

/** List order for the mandatory questions. Unknown numbers stay after the known steps. */
export const compareOnboardingOrder = (a: number, b: number) => {
  const index = (number: number) => {
    const found = ONBOARDING_STEPS.findIndex(step => step.number === number);
    return found === -1 ? ONBOARDING_STEPS.length + number : found;
  };
  return index(a) - index(b);
};

const STEPS_BY_NUMBER = new Map(ONBOARDING_STEPS.map(step => [step.number, step]));

/** Titles and prompts for the mandatory questions, for surfaces that render them by number. */
export const MANDATORY_QUESTION_TITLES: Record<number, string> = Object.fromEntries(
  ONBOARDING_STEPS.map(step => [step.number, step.label])
);

export const MANDATORY_QUESTION_PROMPTS: Record<number, string> = Object.fromEntries(
  ONBOARDING_STEPS.map(step => [step.number, step.prompt])
);

export const getOnboardingStep = (questionNumber?: number | null): OnboardingStep | undefined =>
  STEPS_BY_NUMBER.get(Number(questionNumber));

/** Route map keyed by question number, for resuming onboarding at the first unanswered step. */
export const ONBOARDING_ROUTES: Record<number, string> = Object.fromEntries(
  ONBOARDING_STEPS.map(step => [step.number, step.route])
);

export const getNextOnboardingRoute = (questionNumber: number): string | null => {
  const index = ONBOARDING_STEPS.findIndex(step => step.number === questionNumber);
  if (index < 0 || index === ONBOARDING_STEPS.length - 1) return null;
  return ONBOARDING_STEPS[index + 1].route;
};

export const getPreviousOnboardingRoute = (questionNumber: number): string | null => {
  const index = ONBOARDING_STEPS.findIndex(step => step.number === questionNumber);
  if (index <= 0) return null;
  return ONBOARDING_STEPS[index - 1].route;
};

/** Progress bar fill for a step, the whole mandatory block mapped across the full bar. */
export const getOnboardingProgressPercent = (questionNumber?: number | null): number => {
  const index = ONBOARDING_STEPS.findIndex(step => step.number === Number(questionNumber));
  if (index < 0) return 0;
  return Math.round(((index + 1) / ONBOARDING_STEPS.length) * 100);
};

import { ETHNICITY } from '@/constants/mandatoryQuestions';

export const HAWAIIAN_ETHNICITY_QUESTION_ID = '2ef95f1a-3b2f-48f5-adb6-1c31d89ed904';
export const DUPLICATE_OTHER_ETHNICITY_QUESTION_ID = '14f4f27b-0e50-4b4a-8172-5d9e6a6eb39d';

type EthnicityQuestionLike = {
  id?: string;
  question_name?: string;
  question_number?: number;
  group_number?: number;
  text?: string;
};

type AnswerWithQuestion<TQuestion extends EthnicityQuestionLike = EthnicityQuestionLike> = {
  question?: string | TQuestion;
};

const ETHNICITY_PHRASES: Record<string, string> = {
  White: 'white',
  Black: 'Black or African descent',
  Native: 'Native American',
  Hispanic: 'Hispanic/Latino',
  Asian: 'Asian',
  Other: 'another ethnicity',
  Hawaiian: 'another ethnicity',
};

/** Me wording for one ethnicity option. The match side is derived from this. */
export function ethnicityDescribesPrompt(storedName: string): string {
  const phrase = ETHNICITY_PHRASES[storedName] || storedName;
  return `To what extent does ${phrase} describe you?`;
}

const OTHER_ETHNICITY_TEXT = ethnicityDescribesPrompt('Other');

// The database stores this option as "Native"; everywhere that lists the options shows the
// full name. Only question objects are renamed — onboarding keeps its answered-options record
// in the stored spelling, so normalizeEthnicityQuestionName leaves it alone.
const NATIVE_ETHNICITY_STORED_NAME = 'Native';
const NATIVE_ETHNICITY_DISPLAY_NAME = 'Native American';

/** The stored option name for a displayed one, for lookups keyed on what the database holds. */
export function toStoredEthnicityName(questionName: string): string {
  return questionName === NATIVE_ETHNICITY_DISPLAY_NAME ? NATIVE_ETHNICITY_STORED_NAME : questionName;
}

function isEthnicityQuestion(question: EthnicityQuestionLike, questionNumber?: number): boolean {
  return questionNumber === ETHNICITY || question.question_number === ETHNICITY;
}

function isHawaiianQuestion(question: EthnicityQuestionLike): boolean {
  return question.id === HAWAIIAN_ETHNICITY_QUESTION_ID || question.question_name === 'Hawaiian';
}

function isDuplicateOtherQuestion(question: EthnicityQuestionLike): boolean {
  return question.id === DUPLICATE_OTHER_ETHNICITY_QUESTION_ID || question.question_name === 'Other';
}

export function normalizeEthnicityQuestionName(questionName?: string | null): string {
  if (!questionName) return '';
  return ({ Hawaiian: 'Other', Native: 'Native American', Hispanic: 'Latino' } as Record<string, string>)[questionName] || questionName;
}

export function normalizeEthnicityQuestion<T extends EthnicityQuestionLike>(question: T): T {
  if (!isEthnicityQuestion(question)) return question;

  if (question.question_name === 'Hispanic') return { ...question, question_name: 'Latino' };
  if (question.question_name === NATIVE_ETHNICITY_STORED_NAME) {
    return { ...question, question_name: NATIVE_ETHNICITY_DISPLAY_NAME } as T;
  }

  if (!isHawaiianQuestion(question) && !isDuplicateOtherQuestion(question)) {
    return question;
  }

  return {
    ...question,
    id: HAWAIIAN_ETHNICITY_QUESTION_ID,
    question_name: 'Other',
    group_number: 6,
    text: OTHER_ETHNICITY_TEXT,
  } as T;
}

export function normalizeEthnicityQuestions<T extends EthnicityQuestionLike>(
  questions: T[],
  questionNumber?: number
): T[] {
  const hasHawaiianQuestion = questions.some(
    (question) => isEthnicityQuestion(question, questionNumber) && isHawaiianQuestion(question)
  );

  const normalizedQuestions = questions
    .filter((question) => {
      if (!hasHawaiianQuestion || !isEthnicityQuestion(question, questionNumber)) return true;
      if (question.id === HAWAIIAN_ETHNICITY_QUESTION_ID) return true;
      return !isDuplicateOtherQuestion(question);
    })
    .map((question) => normalizeEthnicityQuestion(question));

  if (questionNumber === ETHNICITY) {
    return [...normalizedQuestions].sort((a, b) => (a.group_number || 0) - (b.group_number || 0));
  }

  return normalizedQuestions;
}

export function normalizeEthnicityAnswer<T extends AnswerWithQuestion>(answer: T): T {
  if (!answer.question || typeof answer.question !== 'object') return answer;

  return {
    ...answer,
    question: normalizeEthnicityQuestion(answer.question),
  };
}

export function normalizeEthnicityAnswers<T extends AnswerWithQuestion>(answers: T[]): T[] {
  return answers.map((answer) => normalizeEthnicityAnswer(answer));
}

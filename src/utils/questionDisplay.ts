import {
  MANDATORY_QUESTION_PROMPTS,
  MANDATORY_QUESTION_TITLES,
} from '@/constants/mandatoryQuestions';

interface DisplayQuestion {
  question_number?: number | null;
  question_name?: string | null;
  question_type?: string | null;
  group_name?: string | null;
  group_name_text?: string | null;
  text?: string | null;
}

/**
 * How a question is written out, in one place.
 *
 * The composition lived in eight call sites with three different fallback chains, so the
 * same question could read differently depending on which screen you were looking at.
 *
 * A **grouped** question (ethnicity, education, diet, faith) is a set of sub-questions under
 * one heading, so it keeps both parts: "4. Ethnicity" above "What ethnicity best describes
 * you?".
 *
 * Everything else is a single question, and its "title" is only ever a category label that
 * restates the prompt. Those used to render as "16. Want Kids" above "Do you want children?";
 * now the prompt *is* the heading, so a split question reads "16. Do you want children?" — the
 * same shape a plain question already had ("25. How good is this website?").
 */
const isGrouped = (question?: DisplayQuestion | null): boolean =>
  question?.question_type === 'grouped';

const AUXILIARIES: Record<string, string> = {
  do: 'does', are: 'is', have: 'has', were: 'was',
  did: 'did', would: 'would', could: 'could', can: 'can', will: 'will', should: 'should',
};
const matchCase = (source: string, text: string) =>
  /^[A-Z]/.test(source) ? text.charAt(0).toUpperCase() + text.slice(1) : text;
/** Words that put a following "you" in subject position ("if you could", "who you are"). */
const BEFORE_SUBJECT = /\b(?:if|when|who|what|than|how|once|whether|because|where|person|life|believe|feel like)\s+$/i;

/** Second person to "they", for the words around the one place that names the ideal match. */
const toThey = (text: string) =>
  text
    .replace(/\byou're\b/gi, word => matchCase(word, "they're"))
    .replace(/\byou've\b/gi, word => matchCase(word, "they've"))
    .replace(/\byourself\b/gi, 'themselves')
    .replace(/\byours\b/gi, 'theirs')
    .replace(/\byour\b/gi, word => matchCase(word, 'their'))
    .replace(/\byou\b/gi, (word, offset: number, whole: string) => {
      const before = whole.slice(0, offset);
      if (/\bI love $/.test(before)) return word;
      // "more space than you?" compares; "who you are" has a verb of its own.
      const hasVerb = /^\s+\w/.test(whole.slice(offset + word.length));
      return matchCase(word, hasVerb && BEFORE_SUBJECT.test(before) ? 'they' : 'them');
    });

/**
 * The stored prompt is the Me wording. This rephrases it so it is clearly about the person
 * you want: the first "do you" (or "are you", "would you"…) names the ideal match and every
 * other "you" becomes "they". A question that never addresses the reader, or that can't be
 * turned around cleanly, is quoted instead so it never reads the same as the Me question.
 */
export const idealMatchPrompt = (text: string) => {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const quoted = `How would your ideal match answer: “${trimmed}”`;

  const direct = trimmed.match(/\b(do|are|have|were|did|would|could|can|will|should) you\b(?!')/i);
  if (direct?.index !== undefined) {
    const auxiliary = matchCase(direct[1], AUXILIARIES[direct[1].toLowerCase()]);
    return `${toThey(trimmed.slice(0, direct.index))}${auxiliary} your ideal match${toThey(trimmed.slice(direct.index + direct[0].length))}`;
  }

  const first = trimmed.match(/\b(your|you)\b(?!')/i);
  if (first?.index === undefined) return quoted;
  const before = trimmed.slice(0, first.index);
  const possessive = first[1].toLowerCase() === 'your';
  if (/\byou'/i.test(before) || (!possessive && (!before || BEFORE_SUBJECT.test(before)))) return quoted;
  return `${before}your ideal match${possessive ? "'s" : ''}${toThey(trimmed.slice(first.index + first[0].length))}`;
};

/** Keep a leading question number, and rephrase only the prompt after it. */
export const idealMatchHeading = (heading: string) => {
  const match = heading.match(/^(\d+\.\s+)([\s\S]+)$/);
  if (!match) return idealMatchPrompt(heading);
  return `${match[1]}${idealMatchPrompt(match[2])}`;
};

/** The question's own wording, without the number. */
export const getQuestionPrompt = (
  questionNumber?: number | null,
  question?: DisplayQuestion | null
): string => {
  const number = Number(questionNumber);
  return (
    MANDATORY_QUESTION_PROMPTS[number] ||
    question?.group_name_text?.trim() ||
    question?.text?.trim() ||
    ''
  );
};

/** The heading text, without the number. */
export const getQuestionTitle = (
  questionNumber?: number | null,
  question?: DisplayQuestion | null
): string => {
  const number = Number(questionNumber);

  if (isGrouped(question)) {
    return (
      MANDATORY_QUESTION_TITLES[number] ||
      question?.group_name?.trim() ||
      question?.question_name?.trim() ||
      ''
    );
  }

  return getQuestionPrompt(questionNumber, question) || MANDATORY_QUESTION_TITLES[number] || '';
};

/** The heading with its number, e.g. `16. Do you want children?`. */
export const getQuestionHeading = (
  questionNumber?: number | null,
  question?: DisplayQuestion | null
): string => {
  const title = getQuestionTitle(questionNumber, question);
  return questionNumber ? `${questionNumber}. ${title}` : title;
};

/**
 * The line under the heading — empty when it would only repeat it, which is the case for
 * every question that is not grouped.
 */
export const getQuestionSubtitle = (
  questionNumber?: number | null,
  question?: DisplayQuestion | null
): string => {
  if (!isGrouped(question)) return '';
  const prompt = getQuestionPrompt(questionNumber, question);
  return prompt === getQuestionTitle(questionNumber, question) ? '' : prompt;
};

'use client';

import { ExtentSlider } from '@/app/design/EthnicitySample';
import { buildQuestionScaleLabels } from '@/utils/questionScales';
import type { EditorQuestion, MatchSpan } from '@/services/api';

export function questionLabels(q: EditorQuestion) {
  return buildQuestionScaleLabels({ question_number: q.number,
    answers: q.stops.map(value => ({ value, answer_text: q.labels[value] || '' })) });
}

export function fullRange(q: EditorQuestion): MatchSpan {
  return [q.stops[0], q.stops[q.stops.length - 1]];
}

export default function MatchRangeSlider({ question, span, onChange, gradientThumb = false, captions = true }: {
  question: EditorQuestion; span: MatchSpan; onChange: (span: MatchSpan) => void;
  gradientThumb?: boolean; captions?: boolean;
}) {
  const labels = questionLabels(question);
  return <div className="min-w-0">
    <ExtentSlider label={question.name || question.text} stops={question.stops} gradientThumb={gradientThumb}
      value={{ min: span[0], max: span[1] }} onChange={({ min, max }) => onChange([min, max])} />
    {captions && <div className="mx-auto flex max-w-sm justify-between gap-3 text-xs text-gray-600">
      <span>{labels[0]?.answer_text}</span><span>{labels.at(-1)?.answer_text}</span>
    </div>}
  </div>;
}

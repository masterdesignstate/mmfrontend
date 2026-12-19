'use client';

import { ExtentSlider } from '@/app/design/EthnicitySample';
import { ANSWER_SLIDER_ROW_WIDTH, ScaleLabelStrip } from './AnswerSliderRow';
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
    {/* The same caption strip the Me slider shows (every label, under its stop), so the
        ideal match step reads the scale the same way. */}
    {captions && <div className={`${ANSWER_SLIDER_ROW_WIDTH} mt-1`}><ScaleLabelStrip labels={labels} /></div>}
  </div>;
}

'use client';

import { useRouter } from 'next/navigation';
import AnswerSliderRow, { ANSWER_SLIDER_ROW_WIDTH } from '@/components/AnswerSliderRow';
import OnboardingShell, { OnboardingTitle } from '@/components/OnboardingShell';
import { DEFAULT_SCALE_LABELS } from '@/constants/answerLabels';
import { ETHNICITY } from '@/constants/mandatoryQuestions';
import animations from '../ethnicityAnimations.module.css';
import { ExtentSlider, ImportanceBlock, NoteField } from '../EthnicitySample';
import { ETHNICITY_STEPS, FULL_SPAN, MANDATORY_CARDS, themAnswer, useQuestionPreview } from '../useQuestionPreview';

const OPTIONS = [
  ['white', 'White', 'white'], ['black', 'Black'], ['native', 'Native American'],
  ['latino', 'Latino'], ['east-asian', 'East Asian'], ['south-asian', 'South Asian'],
  ['southeast-asian', 'Southeast Asian'], ['middle-eastern', 'Middle Eastern'],
  ['north-african', 'North African'], ['pacific-islander', 'Pacific Islander'],
  ['multiracial', 'Multiracial', 'being multiracial'], ['other', 'Other', 'another ethnicity'],
] as const;

export default function EthnicityStepsPage() {
  const router = useRouter();
  const preview = useQuestionPreview(ETHNICITY_STEPS);
  const { progress, save } = preview;
  const { draft } = progress;
  const { step, focused } = draft;
  const side = step === 0 ? 'me' : 'them';
  const selected = focused[side];
  const option = OPTIONS.find(([id]) => id === selected);
  const label = option?.[1];
  const phrase = option?.[2] ?? label;
  const update = (changes: Partial<typeof draft>) => save({ ...progress, draft: { ...draft, ...changes } });
  const range = selected ? draft.them[selected] : undefined;
  const preference = range && themAnswer(range);
  const hasAnswers = Object.keys(draft[side]).length > 0;

  const toggleChip = (id: string) => {
    const deselect = selected === id;
    const focus = { ...focused, [side]: deselect ? undefined : id };
    if (side === 'me') {
      const me = { ...draft.me };
      if (deselect) delete me[id];
      else me[id] ??= 3;
      update({ focused: focus, me });
    } else {
      const them = { ...draft.them };
      if (deselect) delete them[id];
      else them[id] ??= FULL_SPAN;
      update({ focused: focus, them });
    }
  };

  const clearSide = () => update({ [side]: {}, focused: { ...focused, [side]: undefined } });

  const goBack = () => {
    if (step === 2) update({ step: 1 });
    else if (step === 1) update({ step: 0 });
    else router.push(MANDATORY_CARDS);
  };

  const goNext = () => {
    if (step === 0) {
      update({ step: 1 });
    } else if (step === 1) {
      update({ step: 2 });
    } else {
      const them = Object.fromEntries(Object.entries(draft.them).map(([id, span]) => [id, themAnswer(span)]));
      if (save({
        ...progress,
        draft: { ...draft, step: 0 },
        ethnicity: { me: draft.me, them, importance: draft.importance, note: draft.note },
      })) router.push(MANDATORY_CARDS);
    }
  };

  const subject = side === 'me' ? 'you' : 'your ideal match';
  const question = step === 2
    ? 'How important is this to you?'
    : phrase
      ? `To what extent does ${phrase} describe ${subject}?`
      : `What ethnicity best describes ${subject}?`;

  return (
    <OnboardingShell
      headerAction={preview.headerAction}
      progressPercent={Math.round(((step + 1) / 3) * 100)}
      onBack={goBack}
      onNext={goNext}
      disabled={!preview.ready || (step < 2 && !hasAnswers)}
    >
      <div className="mx-auto w-full min-w-0 max-w-[100%] sm:max-w-[640px] md:max-w-[630px] lg:max-w-[792px]">
        <OnboardingTitle
          step={`${ETHNICITY}. Ethnicity`}
          question={question}
          questionKey={`${step}-${selected ?? 'none'}`}
        />
        {step < 2 ? (
          <>
            <div
              aria-hidden={Boolean(selected)}
              className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                selected ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
              }`}
            >
              <div className="min-h-0">
                <p className="mb-4 text-center text-sm text-gray-600">Choose each that applies and adjust its value.</p>
              </div>
            </div>
            <div className={`flex min-w-0 flex-wrap justify-center gap-2 ${ANSWER_SLIDER_ROW_WIDTH}`}>
              {OPTIONS.map(([id, name]) => {
                const active = id === selected;
                const saved = id in draft[side];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={saved}
                    aria-expanded={active}
                    onClick={() => toggleChip(id)}
                    className={`flex min-h-9 w-[calc((100%-0.5rem)/2)] cursor-pointer items-center justify-center rounded-full px-2.5 py-1.5 text-center text-sm font-semibold leading-snug transition-colors md:w-[calc((100%-1rem)/3)] ${
                      active ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm ring-1 ring-purple-700'
                      : saved ? 'bg-white text-purple-900 shadow-sm'
                      : 'bg-white text-purple-900/70 ring-1 ring-purple-200 hover:ring-purple-400'
                    }`}
                    style={saved && !active ? {
                      border: '1px solid transparent',
                      background: 'linear-gradient(#fff, #fff) padding-box, linear-gradient(to bottom right, #9333ea, #581c87) border-box',
                    } : undefined}
                  >
                    {name}
                  </button>
                );
              })}
            </div>

            <div className={`${ANSWER_SLIDER_ROW_WIDTH} mt-2 flex h-7 items-end justify-end`}>
              {selected && Object.keys(draft[side]).length > 1 && (
                <button
                  type="button"
                  onClick={clearSide}
                  className={`${animations.clear} cursor-pointer text-sm font-semibold text-black`}
                >
                  Clear
                </button>
              )}
            </div>

            {selected && label && (
              <div key={`${side}-${selected}`} className={`${animations.slide} mt-1`}>
                {side === 'me' ? (
                  <AnswerSliderRow
                    label={question}
                    labels={DEFAULT_SCALE_LABELS}
                    value={draft.me[selected]}
                    onChange={value => update({ me: { ...draft.me, [selected]: value } })}
                    hideRowLabel
                  />
                ) : range && preference && (
                  <>
                    <ExtentSlider
                      label={label}
                      value={range}
                      onChange={span => update({ them: { ...draft.them, [selected]: span } })}
                    />
                    <p className="sr-only" aria-live="polite">
                      {preference.openToAll ? 'Open to All' : `Answer ${preference.value} · ${preference.excluded.length ? `Exclude ${preference.excluded.join(', ')}` : 'No exclusions'}`}
                    </p>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="mt-5">
            <ImportanceBlock value={draft.importance} onChange={importance => update({ importance })} />
            <NoteField value={draft.note} onChange={note => update({ note })} />
          </div>
        )}
        {preview.message}
      </div>
    </OnboardingShell>
  );
}

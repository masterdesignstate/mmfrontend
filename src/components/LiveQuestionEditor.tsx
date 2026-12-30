'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { mutate } from 'swr';
import { apiService, type EditorEdit, type EditorQuestion } from '@/services/api';
import { showAnswerToast } from '@/components/AnswerToast';
import { markQuestionAnswered, unmarkQuestionAnswered } from '@/utils/optimisticAnswers';
import { LOG_OUT_ERROR, logOut } from '@/utils/logOut';
import {
  BINARY_QUESTION_NUMBERS, DIET, FIRST_OPTIONAL_QUESTION_NUMBER, PICK_ANY_SUBTEXT, RELATIONSHIP,
  getOnboardingStep, showsPickAnySubtext,
} from '@/constants/mandatoryQuestions';
import { ImportanceBlock, NoteField } from '@/app/design/EthnicitySample';
import animations from '@/app/design/ethnicityAnimations.module.css';
import { idealMatchPrompt } from '@/utils/questionDisplay';
import OnboardingShell, { QuestionHeading } from './OnboardingShell';
import InfoTip from './InfoTip';
import AnswerSliderRow, { ANSWER_SLIDER_ROW_WIDTH } from './AnswerSliderRow';
import MatchRangeSlider, { fullRange, questionLabels } from './MatchRangeSlider';
import {
  playgroundDraftKey, playgroundQuestions, readPlaygroundSaved, savePlaygroundAnswer,
} from '@/app/design/onboarding/playgroundQuestions';

type Phase = 'span' | 'me' | 'importance';
type Draft = { index: number; edits: Record<string, EditorEdit>; focus: string };
type DraftStore = { key: string; session: boolean };
const emptyDraft = (): Draft => ({ index: 0, edits: {}, focus: '' });

const DIET_CHIP_ORDER = ['Vegan', 'Vegetarian', 'Pescatarian', 'Mediterranean', 'Omnivore', 'Carnivore'];

function orderedQuestions(number: number, data: EditorQuestion[]) {
  if (number !== DIET) return [...data].sort((a, b) => a.name.localeCompare(b.name));
  const rank = (name: string) => {
    const index = DIET_CHIP_ORDER.indexOf(name);
    return index === -1 ? DIET_CHIP_ORDER.length : index;
  };
  return [...data].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

function readDraft(store: DraftStore | null): Draft {
  if (!store) return emptyDraft();
  try {
    const raw = (store.session ? sessionStorage : localStorage).getItem(store.key);
    return raw ? JSON.parse(raw) : emptyDraft();
  } catch {
    return emptyDraft();
  }
}

/**
 * One row of the answer settings card: the label and its "?" on the left, the purple switch
 * (the same one Settings uses) on the right.
 */
function SettingSwitch({ label, help, checked, onChange }: {
  label: string; help: string; checked: boolean; onChange: (checked: boolean) => void;
}) {
  return <div className="flex items-center justify-between gap-4 px-4 py-3">
    <span className="flex min-w-0 items-center gap-2">
      <span className="text-sm font-medium text-gray-900">{label}</span>
      <InfoTip label={`About ${label}`} openOnHover placement="top">{help}</InfoTip>
    </span>
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
      style={{ backgroundColor: checked ? '#672DB7' : '#ADADAD' }}>
      <span className="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform"
        style={{ transform: checked ? 'translateX(20px)' : 'translateX(2px)' }} />
    </button>
  </div>;
}

export function OnboardingLogout({ resume }: { resume?: number }) {
  const router = useRouter();
  const [error, setError] = useState('');
  return <div><button className="cursor-pointer rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-900"
    onClick={async () => {
      try {
        const user = localStorage.getItem('user_id');
        if (user && resume) localStorage.setItem('live_onboarding_resume_' + user, String(resume));
        await logOut();
        router.replace('/auth/login');
      } catch { setError(LOG_OUT_ERROR); }
    }}>Log out</button>{error && <p role="alert">{error}</p>}</div>;
}

function SliderDrawer<T extends { id: string }>({ open, question, children }: {
  open: boolean;
  question: T | undefined;
  children: (question: T) => ReactNode;
}) {
  const held = useRef<T | null>(question ?? null);
  if (question) held.current = question;
  const shown = question ?? held.current;
  return (
    <div className={`${animations.drawer} ${open ? animations.open : ''}`}>
      <div inert={open ? undefined : true}>
        {shown && <div key={shown.id} className={`${animations.enter} mb-1 mt-1 pb-3`}>{children(shown)}</div>}
      </div>
    </div>
  );
}

/** Neutral placeholder while a question loads, so no step's wording shows before its turn. */
function QuestionSkeleton() {
  return <div role="status" aria-label="Loading question" className="animate-pulse">
    <div className="mx-auto mb-8 h-7 w-3/4 max-w-[420px] rounded-full bg-gray-100" />
    <div className={`h-5 rounded-full bg-gray-100 ${ANSWER_SLIDER_ROW_WIDTH}`} />
  </div>;
}

const middleStop = (q: EditorQuestion) => q.stops[Math.floor(q.stops.length / 2)];

/**
 * Answers one question. Mandatory questions take three steps: ideal match, me, importance.
 * Optional ones show the same three on a single page.
 */
export default function LiveQuestionEditor({ number, onboarding = false, preview = false, onClose, onSaved }: {
  number: number; onboarding?: boolean; preview?: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [rows, setRows] = useState<EditorQuestion[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [storage, setStorage] = useState<DraftStore | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const savedRef = useRef(false);
  // Fetched up front so Save is one keepalive request that survives the editor leaving the page.
  const csrfRef = useRef<Promise<string | undefined> | null>(null);
  useEffect(() => {
    if (preview) return;
    csrfRef.current = apiService.getCsrfToken().catch(() => undefined);
  }, [preview]);

  useEffect(() => {
    let live = true;
    setError('');
    const apply = (data: EditorQuestion[], store: DraftStore | null) => {
      if (!data.length) throw new Error('This question is unavailable.');
      setDraft(readDraft(store));
      setStorage(store);
      setRows(orderedQuestions(number, data));
    };
    if (preview) {
      try {
        const saved = readPlaygroundSaved(number);
        const data = playgroundQuestions(number).map(question => ({ ...question, ...saved[question.id] }));
        apply(data, { key: playgroundDraftKey(number), session: true });
      } catch (err) {
        if (live) setError(err instanceof Error ? err.message : 'Could not open this question.');
      }
      return () => { live = false; };
    }
    apiService.editorQuestions(number).then(data => {
      if (!live) return;
      const key = onboarding ? `live_onboarding_draft_${localStorage.getItem('user_id')}_${number}` : '';
      apply(data, key ? { key, session: false } : null);
    }).catch(err => { if (live) setError(err.message); });
    return () => { live = false; };
  }, [number, onboarding, preview, attempt]);

  function change(next: Draft) {
    setError('');
    setDraft(next);
    if (storage) {
      try { (storage.session ? sessionStorage : localStorage).setItem(storage.key, JSON.stringify(next)); }
      catch { setError('This browser could not save your draft.'); }
    }
  }
  const items = rows.map(q => ({ ...q, ...draft.edits[q.id] }));
  const relationship = number === RELATIONSHIP;
  const binary = BINARY_QUESTION_NUMBERS.includes(number);
  const optional = number >= FIRST_OPTIONAL_QUESTION_NUMBER;
  const singlePage = optional && items.length <= 1;
  const phases: Phase[] = [];
  if (!singlePage && !relationship && items.some(q => !q.skipMatch)) phases.push('span');
  if (!singlePage && (items.some(q => !q.skipMe) || relationship)) phases.push('me');
  phases.push('importance');
  const phase = phases[Math.min(draft.index, phases.length - 1)];
  const eligible = items.filter(q => phase === 'span' ? !q.skipMatch : phase === 'me' ? relationship || !q.skipMe : true);
  const chips = items.length > 1;
  const selected = chips ? eligible.find(q => q.id === draft.focus) : eligible[0];
  const ref = items.find(q => q.me !== null) || items[0];
  const update = (id: string, fields: EditorEdit, focus = draft.focus) =>
    change({ ...draft, focus, edits: { ...draft.edits, [id]: { ...draft.edits[id], ...fields } } });
  const patchSelected = (fields: EditorEdit) => {
    const edits = { ...draft.edits };
    for (const q of items.filter(q => singlePage || q.me !== null || q.span !== null)) edits[q.id] = { ...edits[q.id], ...fields };
    change({ ...draft, edits });
  };
  const navigate = (index: number) => change({ ...draft, index, focus: '' });
  const narrowed = (q: (typeof items)[number]) => {
    if (!q.span) return false;
    const [min, max] = fullRange(q);
    return q.span[0] !== min || q.span[1] !== max;
  };
  // Yes/no options. An older in-between answer reads as whichever end it is closer to, and an
  // ideal match left open to all reads as not picked.
  const picked = (q: (typeof items)[number]) =>
    phase === 'span' ? Boolean(q.span && q.span[0] >= 3) : q.me !== null && q.me >= 3;
  /** Tapping any option settles the whole step: every option is saved as 5 or 1. */
  const pick = (isPicked: (q: (typeof items)[number]) => boolean) => {
    const edits = { ...draft.edits };
    for (const q of eligible) {
      const value = isPicked(q) ? q.stops[q.stops.length - 1] : q.stops[0];
      edits[q.id] = { ...edits[q.id], ...(phase === 'span' ? { span: [value, value] } : { me: value }) };
    }
    change({ ...draft, edits });
  };
  const showClear = binary
    ? phase !== 'importance' && eligible.some(picked)
    : Boolean(chips && selected && phase !== 'importance' && (
      phase === 'span' ? eligible.some(narrowed) : eligible.some(q => q.me !== null)
    ));
  const clearAll = () => {
    if (binary) {
      pick(() => false);
      return;
    }
    const edits = { ...draft.edits };
    for (const q of eligible) {
      if (phase === 'span') {
        if (q.span) edits[q.id] = { ...edits[q.id], span: fullRange(q) };
      } else if (q.me !== null) {
        edits[q.id] = { ...edits[q.id], me: null };
      }
    }
    change({ ...draft, focus: phase === 'span' ? draft.focus : '', edits });
  };
  const next = () => {
    setError('');
    if (phase !== 'importance') {
      const untouched = eligible.every(q => q[phase] !== null && draft.edits[q.id]?.[phase] === undefined);
      if (binary ? !untouched && !eligible.some(picked) : chips && !eligible.some(q => q[phase] !== null)) {
        setError('Choose at least one option to continue.');
        return;
      }
      const edits = { ...draft.edits };
      if (!chips && selected && selected[phase] === null) {
        edits[selected.id] = { ...edits[selected.id], [phase]: phase === 'span' ? fullRange(selected) : middleStop(selected) };
      }
      change({ index: draft.index + 1, focus: '', edits });
      return;
    }
    if (savedRef.current) return;
    savedRef.current = true;
    const edits = Object.fromEntries(Object.entries(draft.edits).filter(([id]) => rows.some(q => q.id === id)));
    if (singlePage) {
      // Sliders left where they started are still answers: open to all, and the middle for Me.
      for (const q of items) {
        if (q.span === null && !q.skipMatch) edits[q.id] = { ...edits[q.id], span: fullRange(q) };
        if (q.me === null && !q.skipMe) edits[q.id] = { importance: q.importance, ...edits[q.id], me: middleStop(q) };
      }
    }
    for (const q of items) {
      if (q.me !== null && rows.find(old => old.id === q.id)?.me === null)
        edits[q.id] = { importance: ref.importance, ...edits[q.id] };
    }
    if (preview) {
      try {
        savePlaygroundAnswer(number, rows, edits);
        if (storage) sessionStorage.removeItem(storage.key);
        showAnswerToast('Answered');
        onSaved();
      } catch (err) {
        savedRef.current = false;
        setError(err instanceof Error ? err.message : 'Could not save your answer.');
      }
      return;
    }
    markQuestionAnswered(number);
    showAnswerToast('Answered');
    onSaved();
    const draftStore = storage;
    const csrf = csrfRef.current ?? Promise.resolve(undefined);
    void csrf.then(token => apiService.saveQuestion(number, edits, token)).then(() => {
      if (draftStore) localStorage.removeItem(draftStore.key);
      window.dispatchEvent(new CustomEvent('question-saved', { detail: { number } }));
      return mutate(key => typeof key === 'string' && (key.includes('/answers/') || key.includes('/questions/') || key.endsWith('/' + localStorage.getItem('user_id') + '/')), undefined, { revalidate: true });
    }).catch(() => {
      unmarkQuestionAnswered(number);
      showAnswerToast("Couldn't save");
    });
  };
  const step = getOnboardingStep(number);
  const meQuestion = step?.prompt || (chips && rows[0]?.group) || rows[0]?.text || '';
  const matchQuestion = step?.idealPrompt || idealMatchPrompt(meQuestion);
  const importanceQuestion = 'How important is this to you?';
  const only = items[0];
  const meSlider = (q: (typeof items)[number]) =>
    <AnswerSliderRow hideRowLabel label={q.text} labels={questionLabels(q)} value={q.me ?? middleStop(q)} onChange={me => update(q.id, { me })} />;
  const matchSlider = (q: (typeof items)[number]) =>
    <MatchRangeSlider question={q} span={q.span || fullRange(q)} onChange={span => update(q.id, { span })} />;
  return <OnboardingShell headerBrand={<b>Compatible<span className="text-[#672DB7]">First</span></b>}
    headerAction={onboarding && !preview && <OnboardingLogout resume={number} />}
    onBack={() => draft.index ? navigate(draft.index - 1) : onClose()}
    onNext={next} disabled={!rows.length} loading={saving} nextLabel={singlePage || (rows.length && phase === 'importance') ? 'Save' : 'Next'}
    progressPercent={singlePage ? null : rows.length ? 100 * (draft.index + 1) / phases.length : 0}>
    <div className="mx-auto w-full min-w-0 max-w-[100%] sm:max-w-[640px] md:max-w-[630px] lg:max-w-[792px]">
      {!rows.length && !error && <QuestionSkeleton />}
      {!!rows.length && <>
        {!singlePage && <QuestionHeading key={phase} number={number}
          question={phase === 'importance' ? importanceQuestion : phase === 'span' ? matchQuestion : meQuestion}
          subtext={phase !== 'importance' && showsPickAnySubtext(number) ? PICK_ANY_SUBTEXT : undefined} />}
        {singlePage && <div className="space-y-8 sm:space-y-10">
          {!only.skipMatch && <section aria-label="Ideal match">
            <QuestionHeading number={number} question={matchQuestion} />
            {matchSlider(only)}
          </section>}
          {!only.skipMe && <section aria-label="Me">
            <QuestionHeading as={only.skipMatch ? 'h1' : 'h2'} number={only.skipMatch ? number : undefined} question={meQuestion} />
            {meSlider(only)}
          </section>}
          <QuestionHeading as="h2" question={importanceQuestion} />
        </div>}
        {phase !== 'importance' && chips && (
          <div className={`flex min-w-0 flex-wrap justify-center gap-2 ${ANSWER_SLIDER_ROW_WIDTH}`}>{eligible.map(q => {
            const active = binary ? picked(q) : selected?.id === q.id;
            const saved = binary ? active : phase === 'span' ? narrowed(q) : q.me !== null;
            const width = number === DIET ? 'w-[calc((100%-1rem)/3)]' : 'w-[calc((100%-0.5rem)/2)] md:w-[calc((100%-1rem)/3)]';
            const shape = `flex min-h-9 ${width} cursor-pointer items-center justify-center rounded-full px-2.5 py-1.5 text-center text-sm font-semibold leading-snug transition-colors`;
            return <button key={q.id} type="button" aria-pressed={saved} aria-expanded={binary ? undefined : active}
              className={saved && !active ? `${shape} bg-white text-purple-900 shadow-sm` : `${shape} ring-1 transition-colors ${active ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm ring-purple-700' : 'bg-white text-purple-900/70 ring-purple-200 hover:ring-purple-400'}`}
              style={saved && !active ? { border: '1px solid transparent', background: 'linear-gradient(#fff, #fff) padding-box, linear-gradient(to bottom right, #9333ea, #581c87) border-box' } : undefined}
              onClick={() => binary ? pick(other => other.id === q.id ? !active : picked(other)) : update(q.id, { [phase]: active ? null : q[phase] ?? (phase === 'span' ? fullRange(q) : middleStop(q)) }, active ? '' : q.id)}>{q.name || q.text}</button>;
          })}</div>
        )}
        {phase !== 'importance' && chips && (
          <div className={`${ANSWER_SLIDER_ROW_WIDTH} mt-2 flex h-7 items-end justify-end`}>
            {showClear && (
              <button type="button" onClick={clearAll} className={`${animations.clear} cursor-pointer text-sm font-semibold text-black`}>
                Clear
              </button>
            )}
          </div>
        )}
        {phase !== 'importance' && chips && !binary && <SliderDrawer open={Boolean(selected)} question={selected}>
          {(shown) => phase === 'span' ? matchSlider(shown) : meSlider(shown)}
        </SliderDrawer>}
        {phase !== 'importance' && !chips && selected && <div key={phase + selected.id} className={`${animations.slide} mt-1`}>
          {phase === 'span' ? matchSlider(selected) : meSlider(selected)}
        </div>}
        {phase === 'importance' && ref && <>
          <ImportanceBlock showHeading={false} value={ref.importance} onChange={importance => patchSelected({ importance })} />
          <NoteField value={ref.note} onChange={note => patchSelected({ note })} />
          {/* Optional questions only: mandatory answers are always shared and required. */}
          {optional && !onboarding && <div className={`mt-4 divide-y divide-purple-100 rounded-xl border border-purple-200 bg-white ${ANSWER_SLIDER_ROW_WIDTH}`}>
            <SettingSwitch label="Share my answer" checked={ref.shared} onChange={shared => patchSelected({ shared })}
              help="Show your answer to this question on your profile. Turn it off to keep it private; it still counts toward your matches." />
            <SettingSwitch label="Required for me" checked={ref.required} onChange={required => patchSelected({ required })}
              help="Mark this as a must-answer. In Results, My Required only shows people who have answered every question you require." />
          </div>}
        </>}
      </>}
      {!onboarding && optional && rows.some(q => q.me !== null || q.active) && (
        <button type="button" disabled={saving} className={`mt-6 block text-center text-sm font-semibold text-gray-500 hover:text-red-700 ${ANSWER_SLIDER_ROW_WIDTH}`}
          onClick={async () => {
            setSaving(true);
            try {
              await apiService.saveQuestion(number, Object.fromEntries(rows.map(q => [q.id, { me: null, span: null }])));
              await mutate(key => typeof key === 'string' && (key.includes('/questions/') || key.includes('/answers/')), undefined, { revalidate: true });
              onSaved();
            } catch (err) { setError(err instanceof Error ? err.message : 'Could not clear the answer.'); }
            finally { setSaving(false); }
          }}>Clear answer</button>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error} {!rows.length && <button onClick={() => setAttempt(attempt + 1)}>Retry</button>}</p>}
    </div>
  </OnboardingShell>;
}

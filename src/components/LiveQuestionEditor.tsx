'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { mutate } from 'swr';
import { apiService, type EditorEdit, type EditorQuestion } from '@/services/api';
import {
  FEMALE, FIRST_OPTIONAL_QUESTION_NUMBER, MALE, MANDATORY_QUESTION_TITLES, RELATIONSHIP,
} from '@/constants/mandatoryQuestions';
import { ImportanceBlock, NoteField } from '@/app/design/EthnicitySample';
import animations from '@/app/design/ethnicityAnimations.module.css';
import { idealMatchPrompt } from '@/utils/questionDisplay';
import OnboardingShell from './OnboardingShell';
import AnswerSliderRow from './AnswerSliderRow';
import MatchRangeSlider, { fullRange, questionLabels } from './MatchRangeSlider';

type Phase = 'span' | 'me' | 'importance';
type Draft = { index: number; edits: Record<string, EditorEdit>; focus: string };
const emptyDraft = (): Draft => ({ index: 0, edits: {}, focus: '' });

export function OnboardingLogout({ resume }: { resume?: number }) {
  const router = useRouter();
  const [error, setError] = useState('');
  return <div><button className="cursor-pointer rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-900"
    onClick={async () => {
      try {
        const user = localStorage.getItem('user_id');
        if (user && resume) localStorage.setItem('live_onboarding_resume_' + user, String(resume));
        await apiService.logOut();
        router.replace('/auth/login');
      } catch { setError('Could not log out. Try again.'); }
    }}>Log out</button>{error && <p role="alert">{error}</p>}</div>;
}

export default function LiveQuestionEditor({ number, onboarding = false, onClose, onSaved }: {
  number: number; onboarding?: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [rows, setRows] = useState<EditorQuestion[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [storage, setStorage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setError('');
    apiService.editorQuestions(number).then(data => {
      if (!live) return;
      if (!data.length) throw new Error('This question is unavailable.');
      const key = onboarding ? `live_onboarding_draft_${localStorage.getItem('user_id')}_${number}` : '';
      let initial = emptyDraft();
      try {
        const raw = key && localStorage.getItem(key);
        if (raw) initial = JSON.parse(raw);
      } catch { /* Recover from an incomplete browser draft. */ }
      setDraft(initial);
      setStorage(key);
      setRows(data.sort((a, b) => a.name.localeCompare(b.name)));
    }).catch(err => { if (live) setError(err.message); });
    return () => { live = false; };
  }, [number, onboarding, attempt]);

  function change(next: Draft) {
    setDraft(next);
    if (storage) {
      try { localStorage.setItem(storage, JSON.stringify(next)); }
      catch { setError('This browser could not save your draft.'); }
    }
  }
  const items = rows.map(q => ({ ...q, ...draft.edits[q.id] }));
  const relationship = number === RELATIONSHIP;
  const phases: Phase[] = [];
  if (!relationship && items.some(q => !q.skipMatch)) phases.push('span');
  if (items.some(q => !q.skipMe) || relationship) phases.push('me');
  phases.push('importance');
  const phase = phases[Math.min(draft.index, phases.length - 1)];
  const eligible = items.filter(q => phase === 'span' ? !q.skipMatch : phase === 'me' ? relationship || !q.skipMe : true);
  const chips = items.length > 1;
  const selected = chips ? eligible.find(q => q.id === draft.focus) : eligible[0];
  const title = number === FEMALE || number === MALE ? 'Gender' : MANDATORY_QUESTION_TITLES[number] || rows[0]?.group || rows[0]?.text;
  const ref = items.find(q => q.me !== null) || items[0];
  const update = (id: string, fields: EditorEdit, focus = draft.focus) =>
    change({ ...draft, focus, edits: { ...draft.edits, [id]: { ...draft.edits[id], ...fields } } });
  const patchSelected = (fields: EditorEdit) => {
    const edits = { ...draft.edits };
    for (const q of items.filter(q => q.me !== null || q.span !== null)) edits[q.id] = { ...edits[q.id], ...fields };
    change({ ...draft, edits });
  };
  const navigate = (index: number) => change({ ...draft, index, focus: '' });
  const next = async () => {
    setError('');
    if (phase !== 'importance') {
      if (chips && !eligible.some(q => q[phase] !== null)) {
        setError('Choose at least one option to continue.');
        return;
      }
      const edits = { ...draft.edits };
      if (!chips && selected && selected[phase] === null) {
        edits[selected.id] = { ...edits[selected.id], [phase]: phase === 'span' ? fullRange(selected) : selected.stops[Math.floor(selected.stops.length / 2)] };
      }
      change({ index: draft.index + 1, focus: '', edits });
      return;
    }
    setSaving(true);
    try {
      const edits = { ...draft.edits };
      for (const q of items) {
        if (q.me !== null && rows.find(old => old.id === q.id)?.me === null)
          edits[q.id] = { importance: ref.importance, ...edits[q.id] };
      }
      await apiService.saveQuestion(number, edits);
      if (storage) localStorage.removeItem(storage);
      await mutate(key => typeof key === 'string' && (key.includes('/answers/') || key.includes('/questions/') || key.endsWith('/' + localStorage.getItem('user_id') + '/')), undefined, { revalidate: true });
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save your answer.'); }
    finally { setSaving(false); }
  };
  const phaseTitle = phase === 'span' ? 'My ideal match' : phase === 'me' ? (relationship ? 'What I’m looking for' : 'Me') : 'Importance';
  return <OnboardingShell headerBrand={<b>Compatible <span className="text-[#672DB7]">First</span></b>}
    headerAction={onboarding && <OnboardingLogout resume={number} />}
    onBack={() => draft.index ? navigate(draft.index - 1) : onClose()}
    onNext={next} disabled={!rows.length} loading={saving} nextLabel={phase === 'importance' ? 'Save' : 'Next'}
    progressPercent={rows.length ? 100 * (draft.index + 1) / phases.length : 0}>
    <div className="mx-auto w-full max-w-xl space-y-5 py-4 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      {!!rows.length && <>
        {phase !== 'importance' && <h2 className="text-lg font-semibold text-purple-900">{phaseTitle}</h2>}
        {phase !== 'importance' && chips && <>
          <div aria-hidden={!!selected} className={`grid transition-all duration-300 motion-reduce:transition-none ${selected ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
            <p className="overflow-hidden text-sm text-gray-600">Choose each that applies and adjust its value.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{eligible.map(q => {
            const active = selected?.id === q.id;
            const saved = q[phase] !== null;
            return <button key={q.id} type="button" aria-pressed={saved} aria-expanded={active}
              className={`min-h-10 cursor-pointer rounded-full border px-2 text-sm font-semibold ${active ? 'border-transparent bg-gradient-to-br from-purple-600 to-purple-900 text-white' : saved ? 'border-purple-700 text-purple-900' : 'border-purple-200 text-purple-800 hover:border-purple-400'}`}
              onClick={() => update(q.id, { [phase]: active ? null : q[phase] ?? (phase === 'span' ? fullRange(q) : q.stops[Math.floor(q.stops.length / 2)]) }, active ? '' : q.id)}>{q.name || q.text}</button>;
          })}</div>
        </>}
        {selected && phase !== 'importance' && <div key={phase + selected.id} className={animations.slide}>
          <p className="mb-4 font-medium">{phase === 'span' ? idealMatchPrompt(selected.text) : selected.text}</p>
          {phase === 'span' ? <MatchRangeSlider question={selected} span={selected.span || fullRange(selected)} onChange={span => update(selected.id, { span })} />
            : <AnswerSliderRow hideRowLabel label={selected.text} labels={questionLabels(selected)} value={selected.me ?? selected.stops[Math.floor(selected.stops.length / 2)]} onChange={me => update(selected.id, { me })} />}
        </div>}
        {phase === 'importance' && ref && <>
          <ImportanceBlock value={ref.importance} onChange={importance => patchSelected({ importance })} />
          <NoteField value={ref.note} onChange={note => patchSelected({ note })} />
          {!onboarding && <div className="flex justify-center gap-4 text-sm">
            {number >= FIRST_OPTIONAL_QUESTION_NUMBER && <label><input type="checkbox" checked={ref.required} onChange={e => patchSelected({ required: e.target.checked })} /> Required for me</label>}
            <label><input type="checkbox" checked={ref.shared} onChange={e => patchSelected({ shared: e.target.checked })} /> Share my answer</label>
          </div>}
        </>}
      </>}
      {!onboarding && number >= FIRST_OPTIONAL_QUESTION_NUMBER && rows.some(q => q.me !== null || q.active) && (
        <button type="button" disabled={saving} className="text-sm font-semibold text-purple-900"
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

'use client';

import { useState } from 'react';
import { RELATIONSHIP } from '@/constants/mandatoryQuestions';
import type { EditorQuestion, MatchRanges } from '@/services/api';
import MatchRangeSlider, { fullRange } from './MatchRangeSlider';

export default function ExcludedQuestionsSection({ rows, loaded, error, drafts, onChange }: {
  rows: EditorQuestion[]; loaded: boolean; error: string; drafts: MatchRanges;
  onChange: (drafts: MatchRanges) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const active = rows.filter(q => q.id in drafts ? drafts[q.id] !== null : q.active);
  const activeIds = new Set(active.map(q => q.id));
  const candidates = rows.filter(q => !activeIds.has(q.id) &&
    (q.number === RELATIONSHIP ? q.me !== null : !q.skipMatch) &&
    [q.name, q.group, q.text].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="mb-8 min-w-0 rounded-2xl bg-gradient-to-br from-purple-50 to-white p-5 shadow-sm ring-1 ring-purple-200">
    <div className="flex items-center justify-between">
      <h4 className="font-semibold text-purple-900">My ideal match</h4>
      {active.length > 0 && <button className="cursor-pointer text-sm font-semibold text-purple-800"
        onClick={() => { onChange(Object.fromEntries(active.map(q => [q.id, null]))); setAdding(false); }}>Clear</button>}
    </div>
    <p className="mb-4 mt-2 text-sm text-gray-600">Choose a question and set the answers you’re looking for.</p>
    {error ? <p role="alert">{error}</p> : loaded && <>
      {active.map(q => <div key={q.id} className="mb-3 w-full min-w-0 rounded-2xl border border-purple-200 bg-white p-3">
        <p tabIndex={0} title={q.text} aria-label={q.text} className="truncate text-sm font-medium">{q.text}</p>
        <MatchRangeSlider question={q} span={drafts[q.id] || q.span || fullRange(q)}
          onChange={span => onChange({ ...drafts, [q.id]: span })} />
      </div>)}
      <button type="button" className="cursor-pointer rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-900"
        onClick={() => { setAdding(!adding); setSearch(''); }}>{adding ? 'Close picker' : 'Add question'}</button>
      {adding && <div className="mt-3">
        <input autoFocus aria-label="Search questions" placeholder="Search questions" value={search}
          onChange={e => setSearch(e.target.value)} className="w-full rounded-lg border p-2 text-sm" />
        <ul className="mt-2 max-h-60 overflow-y-auto">{candidates.map(q => <li key={q.id}>
          <button type="button" className="w-full cursor-pointer rounded px-2 py-2 text-left text-sm hover:bg-purple-50"
            onClick={() => { onChange({ ...drafts, [q.id]: q.span || fullRange(q) }); setAdding(false); }}>{q.text}</button>
        </li>)}</ul>{!candidates.length && <p className="p-2 text-sm">No matching questions.</p>}
      </div>}
    </>}
  </section>;
}

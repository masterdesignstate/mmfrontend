'use client';

import { useEffect, useRef, useState } from 'react';
import { RELATIONSHIP } from '@/constants/mandatoryQuestions';
import type { EditorQuestion, MatchRanges, MatchSpan } from '@/services/api';
import MatchRangeSlider, { fullRange } from './MatchRangeSlider';

/**
 * A pill per question; the slider only shows in the popover of the pill that is open.
 * Remove is only offered for a chip added in this visit (onRemove set). A saved chip is the
 * person's own answer, so there is nothing to remove: dragging to the full range opens it up.
 */
function QuestionChip({ question, span, open, onOpen, onClose, onChange, onRemove }: {
  question: EditorQuestion; span: MatchSpan; open: boolean;
  onOpen: () => void; onClose: () => void;
  onChange: (span: MatchSpan) => void; onRemove?: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [first, last] = fullRange(question);
  const narrowed = span[0] !== first || span[1] !== last;
  const popoverId = `match-chip-${question.id}`;

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    popoverRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const outside = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) closeRef.current();
    };
    // Capture phase, so Escape closes this popover before it can close the filter panel.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current();
      chipRef.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  return <div ref={wrapRef} className="relative w-full min-w-0">
    <button ref={chipRef} type="button" title={question.text}
      aria-expanded={open} aria-controls={popoverId}
      onClick={() => (open ? onClose() : onOpen())}
      className={`block w-full min-w-0 cursor-pointer truncate rounded-full bg-white px-4 py-2.5 text-left text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-300 ${
        narrowed
          ? 'text-purple-900 ring-2 ring-[#672DB7] hover:shadow-sm'
          : 'text-gray-700 ring-1 ring-purple-200 hover:ring-purple-300'
      } ${open ? 'shadow-md' : ''}`}>
      {question.text}
    </button>
    {open && <div ref={popoverRef} id={popoverId} role="dialog" aria-label={question.text}
      className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-purple-200">
      <MatchRangeSlider question={question} span={span} onChange={onChange} />
      <div className={`mt-3 flex items-center ${onRemove ? 'justify-between' : 'justify-end'}`}>
        {onRemove && <button type="button" onClick={onRemove}
          className="cursor-pointer text-sm font-semibold text-gray-500 hover:text-gray-800">Remove</button>}
        <button type="button" onClick={() => { onClose(); chipRef.current?.focus(); }}
          className="cursor-pointer rounded-full bg-gradient-to-br from-purple-600 to-purple-900 px-4 py-1.5 text-sm font-semibold text-white">Done</button>
      </div>
    </div>}
  </div>;
}

export default function ExcludedQuestionsSection({ rows, loaded, error, drafts, onChange }: {
  rows: EditorQuestion[]; loaded: boolean; error: string; drafts: MatchRanges;
  onChange: (drafts: MatchRanges) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  // A saved chip shows while its answer leaves someone out; one dragged to the full range and
  // applied stops showing. `narrows` falls back to `active` until the backend sends it.
  const saved = (q: EditorQuestion) => q.narrows ?? q.active;
  const active = rows.filter(q => q.id in drafts || saved(q));
  const activeIds = new Set(active.map(q => q.id));
  const candidates = rows.filter(q => !activeIds.has(q.id) &&
    (q.number === RELATIONSHIP ? q.me !== null : !q.skipMatch) &&
    [q.name, q.group, q.text].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const close = () => setOpenId(null);
  // The chips are the person's saved answers, not a filter on top of them, so this section
  // never clears anything: a saved chip always shows (its range is what narrows Results), and
  // removing a chip added in this visit, or undoing the visit, only drops unsaved drafts.
  const discardDraft = (id: string) => {
    const next = { ...drafts };
    delete next[id];
    onChange(next);
  };
  const changed = Object.keys(drafts).length > 0;
  return <section className="mb-8 min-w-0 rounded-2xl bg-gradient-to-br from-purple-50 to-white p-5 shadow-sm ring-1 ring-purple-200">
    <div className="flex items-center justify-between">
      <h4 className="font-semibold text-purple-900">My ideal match</h4>
      {changed && <button type="button" className="cursor-pointer text-sm font-semibold text-purple-800"
        onClick={() => { onChange({}); setAdding(false); close(); }}>Undo changes</button>}
    </div>
    <p className="mb-4 mt-0.5 text-sm text-gray-600">Choose a question and set the answers you’re looking for.</p>
    {error ? <p role="alert">{error}</p> : loaded && <>
      {active.length > 0 && <div className="mb-3 flex flex-col gap-2">
        {active.map(q => <QuestionChip key={q.id} question={q} open={openId === q.id}
          span={drafts[q.id] || q.span || fullRange(q)}
          onOpen={() => { setOpenId(q.id); setAdding(false); }} onClose={close}
          onChange={span => onChange({ ...drafts, [q.id]: span })}
          onRemove={saved(q) ? undefined : () => { discardDraft(q.id); close(); }} />)}
      </div>}
      <button type="button" className="cursor-pointer rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-900"
        onClick={() => { setAdding(!adding); setSearch(''); close(); }}>{adding ? 'Close picker' : 'Add question'}</button>
      {adding && <div className="mt-3">
        <input autoFocus aria-label="Search questions" placeholder="Search questions" value={search}
          onChange={e => setSearch(e.target.value)} className="w-full rounded-lg border p-2 text-sm" />
        <ul className="mt-2 max-h-60 overflow-y-auto">{candidates.map(q => <li key={q.id}>
          <button type="button" className="w-full cursor-pointer rounded px-2 py-2 text-left text-sm hover:bg-purple-50"
            onClick={() => { onChange({ ...drafts, [q.id]: q.span || fullRange(q) }); setAdding(false); setOpenId(q.id); }}>{q.text}</button>
        </li>)}</ul>{!candidates.length && <p className="p-2 text-sm">No matching questions.</p>}
      </div>}
    </>}
  </section>;
}

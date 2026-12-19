'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RELATIONSHIP } from '@/constants/mandatoryQuestions';
import type { EditorQuestion, MatchRanges, MatchSpan } from '@/services/api';
import MatchRangeSlider, { fullRange } from './MatchRangeSlider';

/**
 * A pill per question; the slider only shows in the popover of the pill that is open.
 * Remove takes the question off the section; the answer stays as it is.
 */
function QuestionChip({ question, label, span, open, onOpen, onClose, onChange, onRemove }: {
  question: EditorQuestion; label: string; span: MatchSpan; open: boolean;
  onOpen: () => void; onClose: () => void;
  onChange: (span: MatchSpan) => void; onRemove: () => void;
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
    <button ref={chipRef} type="button" title={label}
      aria-expanded={open} aria-controls={popoverId}
      onClick={() => (open ? onClose() : onOpen())}
      className={`block w-full min-w-0 cursor-pointer truncate rounded-full bg-white px-4 py-2.5 text-left text-sm font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-300 ${
        narrowed
          ? 'text-purple-900 ring-2 ring-[#672DB7] hover:shadow-sm'
          : 'text-gray-700 ring-1 ring-purple-200 hover:ring-purple-300'
      } ${open ? 'shadow-md' : ''}`}>
      {label}
    </button>
    {open && <div ref={popoverRef} id={popoverId} role="dialog" aria-label={label}
      className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-purple-200">
      <MatchRangeSlider question={question} span={span} onChange={onChange} />
      <div className="mt-3 flex items-center justify-between">
        <button type="button" onClick={onRemove}
          className="cursor-pointer text-sm font-semibold text-gray-500 hover:text-gray-800">Remove</button>
        <button type="button" onClick={() => { onClose(); chipRef.current?.focus(); }}
          className="cursor-pointer rounded-full bg-gradient-to-br from-purple-600 to-purple-900 px-4 py-1.5 text-sm font-semibold text-white">Done</button>
      </div>
    </div>}
  </div>;
}

/** Two questions with the same wording need their option name to tell them apart. */
function chipLabel(q: EditorQuestion, rows: EditorQuestion[]) {
  const shared = rows.filter(other => other.text === q.text).length > 1;
  return shared && q.name ? `${q.text} · ${q.name}` : q.text;
}

/**
 * Pick questions to show in the section: a dialog over the filter panel, so the panel keeps
 * its place instead of growing a scrolling list inside it. Several can be ticked at once.
 */
function QuestionPicker({ rows, candidates, onAdd, onClose }: {
  rows: EditorQuestion[]; candidates: EditorQuestion[];
  onAdd: (ids: string[]) => void; onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const term = search.trim().toLowerCase();
  const shown = candidates.filter(q => [q.name, q.group, q.text].join(' ').toLowerCase().includes(term));
  useEffect(() => {
    // Capture phase, so Escape closes the picker before it can close the filter panel.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [onClose]);
  return createPortal(<div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label="Add questions" onClick={e => e.stopPropagation()}
      className="flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-xl">
      <div className="border-b border-gray-200 p-5">
        <h3 className="text-lg font-semibold text-gray-900">Add questions</h3>
        <input autoFocus aria-label="Search questions" placeholder="Search your answered questions" value={search}
          onChange={e => setSearch(e.target.value)}
          className="mt-3 w-full rounded-xl border border-purple-200 px-3 py-2 text-sm outline-none focus:border-purple-400" />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {shown.map(q => {
          const on = picked.includes(q.id);
          return <li key={q.id}>
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${on ? 'bg-purple-50' : 'hover:bg-gray-50'}`}>
              <input type="checkbox" checked={on} className="h-4 w-4 shrink-0 accent-[#672DB7]"
                onChange={() => setPicked(on ? picked.filter(id => id !== q.id) : [...picked, q.id])} />
              <span className="text-gray-900">{chipLabel(q, rows)}</span>
            </label>
          </li>;
        })}
        {!shown.length && <li className="p-4 text-center text-sm text-gray-500">
          {candidates.length ? 'No matching questions.' : 'Every question you answered is already here.'}
        </li>}
      </ul>
      <div className="flex items-center justify-end gap-3 border-t border-gray-200 p-4">
        <button type="button" onClick={onClose} className="cursor-pointer px-3 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900">Cancel</button>
        <button type="button" disabled={!picked.length} onClick={() => onAdd(picked)}
          className="cursor-pointer rounded-full bg-gradient-to-br from-purple-600 to-purple-900 px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {picked.length > 1 ? `Add ${picked.length}` : 'Add'}
        </button>
      </div>
    </div>
  </div>, document.body);
}

export default function ExcludedQuestionsSection({ rows, loaded, error, drafts, onChange, panel, onPanelChange }: {
  rows: EditorQuestion[]; loaded: boolean; error: string; drafts: MatchRanges;
  onChange: (drafts: MatchRanges) => void;
  /** Question ids shown in this section, changed during this visit; null when unchanged. */
  panel: string[] | null;
  onPanelChange: (panel: string[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // A shortcut view onto the person's answers: it starts empty, they pick which of their
  // answered questions to show, and each chip's two-way slider edits that real answer on
  // Apply. Remove and Clear only take questions off the view and never change an answer.
  const answered = (q: EditorQuestion) => (q.number === RELATIONSHIP || !q.skipMe ? q.me !== null : q.span !== null)
    && (q.number === RELATIONSHIP || !q.skipMatch);
  const eligible = rows.filter(answered);
  const shownIds = (panel ?? rows.filter(q => q.onPanel).map(q => q.id)).filter(id => eligible.some(q => q.id === id));
  const shown = new Set(shownIds);
  const active = eligible.filter(q => shown.has(q.id));
  const candidates = eligible.filter(q => !shown.has(q.id));
  const close = () => setOpenId(null);
  const takeOff = (ids: string[]) => {
    const next = { ...drafts };
    for (const id of ids) delete next[id];
    onChange(next);
    onPanelChange(shownIds.filter(id => !ids.includes(id)));
  };
  return <section className="mb-8 min-w-0 rounded-2xl bg-gradient-to-br from-purple-50 to-white p-5 shadow-sm ring-1 ring-purple-200">
    <div className="flex items-center justify-between">
      <h4 className="font-semibold text-purple-900">My ideal match</h4>
      {active.length > 0 && <button type="button" className="cursor-pointer text-sm font-semibold text-purple-800"
        onClick={() => { takeOff(shownIds); close(); }}>Clear</button>}
    </div>
    <p className="mb-4 mt-0.5 text-sm text-gray-600">Choose a question and set the answers you’re looking for.</p>
    {error ? <p role="alert">{error}</p> : loaded && <>
      {active.length > 0 && <div className="mb-3 flex flex-col gap-2">
        {active.map(q => <QuestionChip key={q.id} question={q} label={chipLabel(q, rows)} open={openId === q.id}
          span={drafts[q.id] || q.span || fullRange(q)}
          onOpen={() => setOpenId(q.id)} onClose={close}
          onChange={span => onChange({ ...drafts, [q.id]: span })}
          onRemove={() => { takeOff([q.id]); close(); }} />)}
      </div>}
      <button type="button" disabled={!candidates.length}
        className="cursor-pointer rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-900 disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => { setAdding(true); close(); }}>Add question</button>
      {adding && <QuestionPicker rows={rows} candidates={candidates} onClose={() => setAdding(false)}
        onAdd={ids => { onPanelChange([...shownIds, ...ids]); setAdding(false); }} />}
    </>}
  </section>;
}

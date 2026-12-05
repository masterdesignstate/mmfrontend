import Link from 'next/link';

export interface MandatoryQuestionRow {
  number: number;
  prompt: string;
  answered?: boolean;
  count?: number;
  href?: string;
}

export function QuestionAnswerCount({ count }: { count?: number }) {
  return (
    <span
      aria-label={count === undefined ? 'Answer count unavailable' : `${count} times answered`}
      className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-[#ECECEC] px-2.5 font-medium tabular-nums leading-none text-gray-700 sm:h-8 sm:min-w-8 sm:px-3 ${
        count !== undefined && String(count).length > 3 ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm'
      }`}
    >
      {count ?? '—'}
    </span>
  );
}

export default function MandatoryQuestionList({ rows, showCounts = true }: { rows: MandatoryQuestionRow[]; showCounts?: boolean }) {
  return (
    <section aria-label="Mandatory questions">
      {showCounts && <div className="mb-2 flex justify-end pr-2.5 text-xs font-medium text-black sm:pr-4 sm:text-sm">Times Answered</div>}
      <ol className="space-y-2">
        {rows.map(({ number, prompt, answered, count, href }) => {
          const classes = `flex items-center justify-between gap-2 rounded-lg border px-2.5 py-3 sm:gap-3 sm:px-4 sm:py-4 ${
            answered ? 'border-[#672DB7] bg-purple-50' : 'border-gray-200 bg-white'
          }`;
          const content = (
            <>
              <div className="flex min-w-0 items-start">
                <span className="mr-1.5 shrink-0 text-xs text-gray-500 sm:mr-3 sm:text-sm">{number}.</span>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm text-gray-900 sm:text-base">{prompt}</span>
                  {answered && <span className="text-xs text-[#672DB7] sm:text-sm">✓ Answered</span>}
                </div>
              </div>
              {showCounts && <QuestionAnswerCount count={count} />}
            </>
          );
          return (
            <li key={number}>
              {href ? (
                <Link href={href} className={`${classes} hover:border-purple-300 hover:bg-purple-50`}
                  onClick={event => {
                    const scroller = event.currentTarget.closest('main');
                    if (scroller) sessionStorage.setItem('list-scroll:' + location.pathname, String(scroller.scrollTop));
                  }}>{content}</Link>
              ) : (
                <div className={classes}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

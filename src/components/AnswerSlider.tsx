'use client';

import { useCallback, useRef } from 'react';

import {
  getAnswerValueFromPercentage,
  getAnswerValuePosition,
  getAnswerValues,
  getNearestAnswerValue,
  type AnswerValueLabel,
} from '@/utils/answerValues';

const THUMB_PX = 28;

export interface AnswerSliderProps {
  value: number;
  onChange: (value: number) => void;
  /** Answer options that define the selectable positions. Defaults to the 1–5 scale. */
  labels?: AnswerValueLabel[];
  isOpenToAll?: boolean;
  isImportance?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  /** Whether this answer is allowed to enter the mobile OTA state. */
  otaEnabled?: boolean;
  /** On phones, tapping the value-5 thumb again toggles OTA. */
  onOtaToggle?: () => void;
  /** Soft purple edge, for the slider the person is answering. */
  highlighted?: boolean;
  /** Gradient fill and thumb, matching a gradient answer chip. */
  gradient?: boolean;
  /** A drag, or an Open to All tap, finished. A tap that does not move the thumb does not settle. */
  onSettled?: () => void;
}

/**
 * The one slider used by onboarding, the questions editor and the profile.
 *
 * Interaction is Pointer Events with pointer capture, so a drag keeps tracking after the
 * pointer leaves the track (mouse) and a swipe works on touch without scrolling the page.
 * All value math goes through `@/utils/answerValues`, so a question with a partial scale
 * (e.g. only values 1/3/5) snaps to its real options rather than a hardcoded 1–5.
 */
export default function AnswerSlider({
  value,
  onChange,
  labels,
  isOpenToAll = false,
  isImportance = false,
  disabled = false,
  ariaLabel,
  otaEnabled = false,
  onOtaToggle,
  highlighted = false,
  gradient = false,
  onSettled,
}: AnswerSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingPointerRef = useRef<number | null>(null);
  const pointerGestureRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    otaTapCandidate: boolean;
    startValue: number;
    wasHighlighted: boolean;
  } | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const valueLabels: AnswerValueLabel[] = labels && labels.length > 0 ? labels : [];

  const answerValues = getAnswerValues(valueLabels);
  const minValue = answerValues[0];
  const maxValue = answerValues[answerValues.length - 1];
  const displayValue = getNearestAnswerValue(value, valueLabels);
  const displayPosition = getAnswerValuePosition(value, valueLabels);

  const canToggleOta = !disabled && otaEnabled && Boolean(onOtaToggle);
  const interactive = !disabled && (!isOpenToAll || canToggleOta);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.width === 0) return;
      const next = getAnswerValueFromPercentage((clientX - rect.left) / rect.width, valueLabels);
      valueRef.current = next;
      onChange(next);
    },
    // valueLabels is derived fresh each render; depend on its identity-stable projection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onChange, answerValues.join(',')]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (isOpenToAll && !canToggleOta) return;
    // Capture routes later moves here even when the pointer leaves the track. It can throw
    // for a pointer the browser no longer considers active, so the drag flag is what the
    // move handler actually keys off.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* capture is an optimisation, not a requirement */
    }
    draggingPointerRef.current = event.pointerId;
    const trackRect = trackRef.current?.getBoundingClientRect();
    const isAtFiveThumb = Boolean(
      canToggleOta &&
      !isOpenToAll &&
      displayValue === maxValue &&
      trackRect &&
      Math.abs(event.clientX - trackRect.right) <= THUMB_PX + 8
    );
    const isAtOtaThumb = Boolean(
      canToggleOta &&
      isOpenToAll &&
      trackRect &&
      Math.abs(event.clientX - trackRect.right) <= THUMB_PX + 12
    );
    pointerGestureRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      otaTapCandidate: isOpenToAll ? isAtOtaThumb : isAtFiveThumb,
      startValue: value,
      wasHighlighted: highlighted,
    };
    if (isOpenToAll) return;
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (draggingPointerRef.current !== event.pointerId) return;
    const gesture = pointerGestureRef.current;
    if (gesture && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > 6) {
      gesture.moved = true;
    }
    if (isOpenToAll) return;
    updateFromClientX(event.clientX);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const gesture = pointerGestureRef.current;
    const settled = Boolean(
      gesture && (gesture.moved || gesture.otaTapCandidate || valueRef.current !== gesture.startValue)
    );
    if (gesture?.otaTapCandidate && !gesture.moved) onOtaToggle?.();
    draggingPointerRef.current = null;
    pointerGestureRef.current = null;
    if (settled && gesture?.wasHighlighted) onSettled?.();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handlePointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    draggingPointerRef.current = null;
    pointerGestureRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (
      canToggleOta &&
      (event.key === 'Enter' || event.key === ' ') &&
      (isOpenToAll || displayValue === maxValue)
    ) {
      event.preventDefault();
      onOtaToggle?.();
      return;
    }
    if (isOpenToAll) return;
    const index = answerValues.indexOf(displayValue);
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') nextIndex = index + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') nextIndex = index - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = answerValues.length - 1;

    if (nextIndex === null) return;
    event.preventDefault();
    const clamped = Math.max(0, Math.min(answerValues.length - 1, nextIndex));
    if (answerValues[clamped] !== displayValue) onChange(answerValues[clamped]);
  };

  const activeLabel = valueLabels.find(label => Number(label.value) === displayValue)?.answer_text;

  return (
    // py-3 on mobile gives the 20px track a ~44px hit area without changing its look.
    <div
      className={`relative flex w-full select-none items-center py-3 ${
        interactive ? 'cursor-pointer' : 'cursor-default'
      }`}
      style={{ touchAction: 'none', userSelect: 'none' }}
      role="slider"
      tabIndex={interactive ? 0 : -1}
      aria-label={ariaLabel}
      aria-disabled={!interactive}
      aria-valuemin={minValue}
      aria-valuemax={maxValue}
      aria-valuenow={isOpenToAll ? undefined : displayValue}
      aria-valuetext={isOpenToAll ? 'Open to all' : activeLabel || String(displayValue)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onDragStart={(event) => event.preventDefault()}
    >
      <div ref={trackRef} className="relative h-5 w-full">
        {!isOpenToAll && (
          <span className={`pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-xs ${gradient && displayPosition > 0 ? 'text-white' : 'text-gray-500'}`}>
            {minValue}
          </span>
        )}

        {!isOpenToAll &&
          answerValues.slice(1, -1).map(markerValue => {
            const markerPosition = getAnswerValuePosition(markerValue, valueLabels);
            return (
            <span
              key={markerValue}
              className={`pointer-events-none absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-xs ${gradient && markerPosition <= displayPosition ? 'text-white' : 'text-gray-500'}`}
              style={{ left: `${markerPosition}%` }}
              aria-hidden
            >
              {markerValue}
            </span>
            );
          })}

        {isOpenToAll && (
          <div
            className="mobile-ota-thumb-glow pointer-events-none absolute top-1/2 z-30 h-7 w-7 -translate-y-1/2 rounded-full border border-gray-300 bg-white shadow-sm"
            style={{ left: `calc(100% - ${THUMB_PX}px)` }}
            aria-hidden
          />
        )}

        <div
          className={`relative h-5 w-full overflow-hidden rounded-[20px] border transition-[border-color,box-shadow] duration-300 ${
            isOpenToAll ? 'mobile-ota-track-glow' : ''
          }`}
          style={{
            backgroundColor: isOpenToAll ? '#672DB7' : '#F5F5F5',
            borderColor: isOpenToAll ? '#672DB7' : highlighted ? 'rgba(103, 45, 183, 0.28)' : '#ADADAD',
            boxShadow: highlighted
              ? '0 0 6px rgba(103, 45, 183, 0.16)'
              : '0 0 0 rgba(103, 45, 183, 0)',
          }}
        >
          {gradient && !isOpenToAll && displayPosition > 0 && (
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-br from-purple-600 to-purple-900"
              style={{ width: `${displayPosition}%` }}
            />
          )}
        </div>

        {!isOpenToAll && (
          <div
            className="pointer-events-none absolute top-1/2 z-30 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-gray-300 text-sm font-semibold"
            style={{
              backgroundColor: isImportance || gradient ? 'white' : '#672DB7',
              color: isImportance || gradient ? '#672DB7' : 'white',
              boxShadow: isImportance || gradient
                ? '0 2px 8px rgba(0,0,0,0.15), 0 1px 3px rgba(0,0,0,0.1)'
                : '0 1px 3px rgba(0,0,0,0.12)',
              left:
                displayPosition === 0
                  ? '0px'
                  : displayPosition === 100
                  ? `calc(100% - ${THUMB_PX}px)`
                  : `calc(${displayPosition}% - ${THUMB_PX / 2}px)`,
            }}
          >
            <span style={{ color: isImportance || gradient ? '#672DB7' : 'white' }}>{displayValue}</span>
          </div>
        )}

        {!isOpenToAll && (
          <span className={`pointer-events-none absolute right-2 top-1/2 z-10 -translate-y-1/2 text-xs ${gradient && displayPosition === 100 ? 'text-white' : 'text-gray-500'}`}>
            {maxValue}
          </span>
        )}
      </div>
    </div>
  );
}

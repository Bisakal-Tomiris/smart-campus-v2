/**
 * Standalone availability logic for the Smart Campus Room Availability Checker.
 *
 * Extracted so it can be unit-tested independently of React/UI concerns.
 * Pure function — never mutates the `bookings` array (AC5).
 */

import { MAX_BOOKING_LENGTH, MINUTES_PER_DAY, type Decision } from './lib/types';

export type { Decision };

export interface CanBookBooking {
  start: number; // minutes from 00:00
  end: number;   // minutes from 00:00
}

export { MAX_BOOKING_LENGTH, MINUTES_PER_DAY };

export interface CanBookResult {
  decision: Decision;
  reasons: string[];
}

export interface CanBookParams {
  /** Candidate interval start in minutes from midnight. */
  start: number;
  /** Candidate interval end in minutes from midnight. */
  end: number;
  /** Current time in minutes from midnight — start must be strictly after this. */
  now: number;
  /** Whether the selected room is blocked (AC3). */
  blocked: boolean;
  /** Existing bookings for the selected room. */
  bookings: CanBookBooking[];
}

/**
 * Shared pure core that evaluates a candidate interval against AC1–AC4.
 *
 * `reasonFormatters` lets callers customize message wording without
 * duplicating any validation logic.
 *
 * AC1: 0 <= start < end <= 1440, and start must be strictly after `now`.
 *      Enforced FIRST — if start <= now we short-circuit and return
 *      Unavailable immediately without checking room schedule overlaps.
 * AC2: Booking length (end - start) must not exceed 120 minutes.
 * AC3: Room must not be blocked.
 * AC4: Interval must not overlap an existing booking (touching endpoints OK).
 * AC5: Pure function — never mutates `bookings`.
 */
export function evaluateInterval(
  start: number,
  end: number,
  now: number,
  blocked: boolean,
  bookings: CanBookBooking[],
  formatters: {
    invalidInterval: () => string;
    startNotAfterNow: () => string;
    tooLong: (duration: number) => string;
    roomBlocked: () => string;
    overlap: (booking: CanBookBooking) => string;
  },
): CanBookResult {
  // AC1 (part 1) — structural interval validity.
  if (start < 0 || end > MINUTES_PER_DAY || start >= end) {
    return {
      decision: 'unavailable',
      reasons: [formatters.invalidInterval()],
    };
  }

  // AC1 (part 2) — start must be strictly after current time.
  // Short-circuit: do NOT process room schedule overlaps for past intervals.
  if (start <= now) {
    return {
      decision: 'unavailable',
      reasons: [formatters.startNotAfterNow()],
    };
  }

  const reasons: string[] = [];

  // AC2 — maximum booking length.
  const duration = end - start;
  if (duration > MAX_BOOKING_LENGTH) {
    reasons.push(formatters.tooLong(duration));
  }

  // AC3 — room-level block.
  if (blocked) {
    reasons.push(formatters.roomBlocked());
  }

  // AC4 — overlap with existing bookings (touching endpoints allowed).
  for (const b of bookings) {
    if (start < b.end && b.start < end) {
      reasons.push(formatters.overlap(b));
    }
  }

  return { decision: reasons.length === 0 ? 'available' : 'unavailable', reasons };
}

/**
 * Feedback for a booking that exceeds the maximum length (AC2, AC6).
 *
 * States the requested duration, how far it is over the limit and what the
 * user can do about it. Shared by `canBook` and the UI adapter so the wording
 * lives in one place. Wording only: it never affects the decision.
 */
export function formatTooLongMessage(duration: number): string {
  const over = duration - MAX_BOOKING_LENGTH;
  const overLabel = over === 1 ? '1 minute' : `${over} minutes`;
  return (
    `Booking is too long: ${duration} minutes requested, which is ${overLabel} longer than ` +
    `the ${MAX_BOOKING_LENGTH}-minute limit. Choose an earlier end time so the booking is ` +
    `${MAX_BOOKING_LENGTH} minutes or less.`
  );
}

/**
 * Evaluate a candidate interval against all acceptance criteria.
 * Uses the default message wording for unit tests.
 */
export function canBook(params: CanBookParams): CanBookResult {
  const { start, end, now, blocked, bookings } = params;

  return evaluateInterval(start, end, now, blocked, bookings, {
    invalidInterval: () =>
      'The start time must be earlier than the end time, and both must be within the same day (00:00–24:00).',
    startNotAfterNow: () => 'Start time must be strictly after the current time.',
    tooLong: formatTooLongMessage,
    roomBlocked: () => 'The selected room is blocked and cannot be booked.',
    overlap: (b: CanBookBooking) => `Overlaps an existing booking: ${b.start}–${b.end}.`,
  });
}

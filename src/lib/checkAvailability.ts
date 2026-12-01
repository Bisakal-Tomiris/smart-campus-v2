import type { Room, Booking, CandidateInterval, AvailabilityResult } from './types';
import { minutesToLabel } from './time';
import { evaluateInterval, formatTooLongMessage } from '@/booking';

/**
 * Evaluate a candidate interval against all acceptance criteria.
 *
 * Delegates to the shared `evaluateInterval` core for AC1–AC4 logic,
 * then formats messages for the UI using room names and labeled times.
 *
 * AC5: Pure function — never mutates `bookings`.
 */
export function checkAvailability(
  room: Room | null,
  bookings: Booking[],
  candidate: CandidateInterval,
  currentTime: number,
): AvailabilityResult {
  const { start, end } = candidate;

  const roomBookings = room
    ? bookings.filter((b) => b.roomId === room.id)
    : [];

  const blocked = room?.blocked ?? false;

  return evaluateInterval(
    start,
    end,
    currentTime,
    blocked,
    roomBookings.map((b) => ({ start: b.start, end: b.end })),
    {
      invalidInterval: () =>
        'The start time must be earlier than the end time, and both must be within the same day (00:00–24:00).',
      startNotAfterNow: () => 'Start time must be strictly after the current time.',
      tooLong: formatTooLongMessage,
      roomBlocked: () =>
        room ? `${room.name} is currently blocked and cannot be booked.` : '',
      overlap: (b: { start: number; end: number }) => {
        const original = roomBookings.find((rb) => rb.start === b.start && rb.end === b.end);
        const label = original
          ? `${minutesToLabel(b.start)}–${minutesToLabel(b.end)} (${original.bookedBy})`
          : `${minutesToLabel(b.start)}–${minutesToLabel(b.end)}`;
        return `Overlaps an existing booking: ${label}.`;
      },
    },
  );
}

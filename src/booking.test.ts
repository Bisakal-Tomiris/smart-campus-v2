import { describe, it, expect } from 'vitest';
import { canBook, MAX_BOOKING_LENGTH, MINUTES_PER_DAY } from './booking';
import { checkAvailability } from './lib/checkAvailability';
import { SAMPLE_ROOMS, SAMPLE_BOOKINGS } from './lib/sampleData';
import type { CanBookBooking } from './booking';
import type { CandidateInterval } from './lib/types';

// ---------------------------------------------------------------------------
// Helper builders
// ---------------------------------------------------------------------------

const baseBookings: CanBookBooking[] = [
  { start: 540, end: 600 },  // 09:00–10:00
  { start: 780, end: 870 },  // 13:00–14:30
];

function ok(params: {
  start: number;
  end: number;
  now?: number;
  blocked?: boolean;
  bookings?: CanBookBooking[];
}) {
  return canBook({
    start: params.start,
    end: params.end,
    now: params.now ?? 480, // 08:00 default
    blocked: params.blocked ?? false,
    bookings: params.bookings ?? baseBookings,
  });
}

// ---------------------------------------------------------------------------
// AC1: Interval validity and past-time rejection
// ---------------------------------------------------------------------------

describe('AC1: interval validity and past-time rejection', () => {
  it('AC1-T01: valid free interval is available', () => {
    const r = ok({ start: 600, end: 660 }); // 10:00–11:00, after 09:00–10:00 booking
    expect(r.decision).toBe('available');
    expect(r.reasons).toEqual([]);
  });

  it('AC1-T02: start == now is rejected (not strictly after)', () => {
    const r = ok({ start: 480, end: 540, now: 480 });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toEqual(['Start time must be strictly after the current time.']);
  });

  it('AC1-T03: start < now is rejected', () => {
    const r = ok({ start: 300, end: 360, now: 480 });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toEqual(['Start time must be strictly after the current time.']);
  });

  it('AC1-T04: start == end is rejected', () => {
    const r = ok({ start: 600, end: 600 });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons[0]).toContain('earlier than the end time');
  });

  it('AC1-T05: start > end is rejected', () => {
    const r = ok({ start: 660, end: 600 });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons[0]).toContain('earlier than the end time');
  });

  it('AC1-T06: end beyond 1440 is rejected', () => {
    const r = ok({ start: 1420, end: 1500 });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons[0]).toContain('within the same day');
  });

  it('AC1-T07: negative start is rejected', () => {
    const r = ok({ start: -10, end: 60 });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons[0]).toContain('earlier than the end time');
  });

  it('AC1-T08: past-time rejection short-circuits — no overlap or blocked reasons leaked', () => {
    const bookings: CanBookBooking[] = [{ start: 480, end: 540 }];
    const r = canBook({ start: 480, end: 540, now: 480, blocked: true, bookings });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toHaveLength(1);
    expect(r.reasons[0]).toBe('Start time must be strictly after the current time.');
  });

  it('AC1-T09: start at 0 with now at -1 is structurally valid if end > 0', () => {
    const r = canBook({ start: 0, end: 60, now: -1, blocked: false, bookings: [] });
    expect(r.decision).toBe('available');
  });

  it('AC1-T10: end exactly at 1440 is allowed', () => {
    const r = ok({ start: 1380, end: MINUTES_PER_DAY, bookings: [] }); // 23:00–24:00
    expect(r.decision).toBe('available');
  });
});

// ---------------------------------------------------------------------------
// AC2: Duration limit (max 120 minutes)
// ---------------------------------------------------------------------------

describe('AC2: duration limit', () => {
  it('AC2-T01: exactly 120 minutes is allowed', () => {
    const r = ok({ start: 600, end: 720, bookings: [] }); // 10:00–12:00, 120 min
    expect(r.decision).toBe('available');
  });

  it('AC2-T02: 121 minutes is rejected', () => {
    const r = ok({ start: 600, end: 721, bookings: [] });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toEqual([
      'Booking is too long: 121 minutes requested, which is 1 minute longer than the 120-minute limit. ' +
        'Choose an earlier end time so the booking is 120 minutes or less.',
    ]);
  });

  it('AC2-T03: very long duration (600 min) is rejected with correct duration in message', () => {
    const r = ok({ start: 600, end: 1200, bookings: [] });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.some((x) => x.includes('600 minutes'))).toBe(true);
  });

  it('AC2-T04: 1-minute booking is allowed', () => {
    const r = ok({ start: 660, end: 661, bookings: [] });
    expect(r.decision).toBe('available');
  });
});

// ---------------------------------------------------------------------------
// AC3: Blocked room rejection
// ---------------------------------------------------------------------------

describe('AC3: blocked room rejection', () => {
  it('AC3-T01: blocked room is rejected even with otherwise valid interval', () => {
    const r = ok({ start: 600, end: 660, blocked: true });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toContain('The selected room is blocked and cannot be booked.');
  });

  it('AC3-T02: blocked room with no bookings is still rejected', () => {
    const r = ok({ start: 600, end: 660, blocked: true, bookings: [] });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toContain('The selected room is blocked and cannot be booked.');
  });

  it('AC3-T03: unblocked room with valid interval is available', () => {
    const r = ok({ start: 600, end: 660, blocked: false, bookings: [] });
    expect(r.decision).toBe('available');
  });

  it('AC3-T04: checkAvailability rejects blocked room from sample data (Room 104)', () => {
    const room = SAMPLE_ROOMS.find((r) => r.id === 'r4')!;
    const candidate: CandidateInterval = { start: 600, end: 660 };
    const r = checkAvailability(room, SAMPLE_BOOKINGS, candidate, 480);
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.some((x) => x.includes('blocked'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// AC4: Overlap detection and back-to-back (touching endpoints allowed)
// ---------------------------------------------------------------------------

describe('AC4: overlap detection and touching endpoints', () => {
  it('AC4-T01: overlapping interval is rejected', () => {
    const r = ok({ start: 570, end: 630 }); // 09:30–10:30 overlaps 09:00–10:00
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.some((x) => x.startsWith('Overlaps an existing booking'))).toBe(true);
  });

  it('AC4-T02: end touches existing start (back-to-back) is allowed', () => {
    const r = ok({ start: 480, end: 540, now: 420 }); // ends at 09:00 when booking starts 09:00
    expect(r.decision).toBe('available');
  });

  it('AC4-T03: start touches existing end (back-to-back) is allowed', () => {
    const r = ok({ start: 600, end: 660 }); // starts at 10:00 when booking ends 10:00
    expect(r.decision).toBe('available');
  });

  it('AC4-T04: interval fully inside existing booking is rejected', () => {
    const r = ok({ start: 795, end: 825 }); // 13:15–13:45 inside 13:00–14:30
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.some((x) => x.startsWith('Overlaps an existing booking'))).toBe(true);
  });

  it('AC4-T05: interval overlapping two bookings reports both', () => {
    const bookings: CanBookBooking[] = [
      { start: 540, end: 600 },
      { start: 580, end: 650 },
    ];
    const r = ok({ start: 570, end: 620, bookings });
    expect(r.decision).toBe('unavailable');
    const overlapReasons = r.reasons.filter((x) => x.startsWith('Overlaps an existing booking'));
    expect(overlapReasons.length).toBe(2);
  });

  it('AC4-T06: interval fully containing an existing booking is rejected', () => {
    const r = ok({ start: 520, end: 620, now: 480 }); // wraps 09:00–10:00
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.some((x) => x.startsWith('Overlaps an existing booking'))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// AC5: Data immutability — bookings and booking objects never mutated
// ---------------------------------------------------------------------------

describe('AC5: data immutability', () => {
  it('AC5a: does not mutate the bookings array (overlap case)', () => {
    const bookings: CanBookBooking[] = [
      { start: 540, end: 600 },
      { start: 780, end: 870 },
    ];
    const snapshot = JSON.stringify(bookings);
    canBook({ start: 570, end: 630, now: 480, blocked: false, bookings });
    expect(JSON.stringify(bookings)).toBe(snapshot);
  });

  it('AC5b: does not mutate booking objects inside the array', () => {
    const b1: CanBookBooking = { start: 540, end: 600 };
    const b2: CanBookBooking = { start: 780, end: 870 };
    const bookings = [b1, b2];
    canBook({ start: 570, end: 630, now: 480, blocked: false, bookings });
    expect(b1.start).toBe(540);
    expect(b1.end).toBe(600);
    expect(b2.start).toBe(780);
    expect(b2.end).toBe(870);
  });

  it('AC5c: available result also leaves data untouched', () => {
    const bookings: CanBookBooking[] = [{ start: 540, end: 600 }];
    const snapshot = JSON.stringify(bookings);
    const r = canBook({ start: 600, end: 660, now: 480, blocked: false, bookings });
    expect(r.decision).toBe('available');
    expect(JSON.stringify(bookings)).toBe(snapshot);
  });

  it('AC5d: blocked-room path does not mutate bookings', () => {
    const bookings: CanBookBooking[] = [
      { start: 540, end: 600 },
      { start: 780, end: 870 },
    ];
    const snapshot = JSON.stringify(bookings);
    canBook({ start: 600, end: 660, now: 480, blocked: true, bookings });
    expect(JSON.stringify(bookings)).toBe(snapshot);
  });

  it('AC5e: checkAvailability does not mutate SAMPLE_BOOKINGS', () => {
    const snapshot = JSON.stringify(SAMPLE_BOOKINGS);
    const room = SAMPLE_ROOMS[0];
    const candidate: CandidateInterval = { start: 570, end: 630 };
    checkAvailability(room, SAMPLE_BOOKINGS, candidate, 480);
    expect(JSON.stringify(SAMPLE_BOOKINGS)).toBe(snapshot);
  });
});

// ---------------------------------------------------------------------------
// AC6: Validation output clarity and multi-violation reporting
// ---------------------------------------------------------------------------

describe('AC6: validation edge cases and output clarity', () => {
  it('AC6a: multiple violations after AC1 pass are all reported', () => {
    const r = ok({
      start: 570,
      end: 721,      // 151 min > 120 (AC2)
      blocked: true,  // AC3
      // 570–721 overlaps 540–600 (AC4)
    });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.length).toBeGreaterThanOrEqual(3);
    expect(r.reasons.some((x) => x.includes('longer than'))).toBe(true);
    expect(r.reasons.some((x) => x.includes('blocked'))).toBe(true);
    expect(r.reasons.some((x) => x.startsWith('Overlaps'))).toBe(true);
  });

  it('AC6b: empty bookings list with valid interval is available', () => {
    const r = ok({ start: 600, end: 660, bookings: [] });
    expect(r.decision).toBe('available');
  });

  it('AC6c: available result has empty reasons array', () => {
    const r = ok({ start: 600, end: 660, bookings: [] });
    expect(r.decision).toBe('available');
    expect(r.reasons).toEqual([]);
  });

  it('AC6d: unavailable result always has at least one reason', () => {
    const r = ok({ start: 570, end: 630, blocked: true });
    expect(r.decision).toBe('unavailable');
    expect(r.reasons.length).toBeGreaterThanOrEqual(1);
  });

  it('AC6e: structural-invalid reason mentions the day bounds 00:00–24:00', () => {
    const r = ok({ start: 660, end: 600 });
    expect(r.reasons[0]).toContain('00:00–24:00');
  });

  it('AC6f: duration message includes both the limit and the actual duration', () => {
    const r = ok({ start: 600, end: 721, bookings: [] });
    const durMsg = r.reasons.find((x) => x.includes('longer than'));
    expect(durMsg).toBeDefined();
    expect(durMsg!).toContain(`${MAX_BOOKING_LENGTH}`);
    expect(durMsg!).toContain('121');
  });

  it('AC6g: checkAvailability overlap message includes room-specific time labels and booker', () => {
    const room = SAMPLE_ROOMS.find((r) => r.id === 'r1')!;
    const candidate: CandidateInterval = { start: 570, end: 630 }; // overlaps 09:00–10:00
    const r = checkAvailability(room, SAMPLE_BOOKINGS, candidate, 480);
    expect(r.decision).toBe('unavailable');
    const overlap = r.reasons.find((x) => x.startsWith('Overlaps an existing booking'));
    expect(overlap).toBeDefined();
    expect(overlap!).toContain('09:00');
    expect(overlap!).toContain('10:00');
  });
});

// ---------------------------------------------------------------------------
// Regression: duration boundaries 0 / 120 / 121 minutes (Issue #2)
// ---------------------------------------------------------------------------

describe('Regression #2: duration boundaries and over-limit feedback', () => {
  const room101 = SAMPLE_ROOMS.find((r) => r.id === 'r1')!;
  const NOW = 480; // 08:00
  // Room 101 fixtures: 09:00–10:00 and 13:00–14:30, so 10:00–13:00 is free.

  it('REG-01: 0 minutes (start == end) is rejected as an invalid interval, not as too long', () => {
    const r = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 600, end: 600 }, NOW);
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toHaveLength(1);
    expect(r.reasons[0]).toContain('earlier than the end time');
    expect(r.reasons[0]).not.toContain('too long');
  });

  it('REG-02: exactly 120 minutes is available with no reasons', () => {
    const r = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 600, end: 720 }, NOW);
    expect(r).toEqual({ decision: 'available', reasons: [] });
  });

  it('REG-03: 121 minutes is unavailable with one reason that states request, excess, limit and fix', () => {
    const r = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 600, end: 721 }, NOW);
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toEqual([
      'Booking is too long: 121 minutes requested, which is 1 minute longer than the 120-minute limit. ' +
        'Choose an earlier end time so the booking is 120 minutes or less.',
    ]);
  });

  it('REG-04: the excess is pluralised for more than one minute over (135 minutes)', () => {
    const r = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 600, end: 735 }, NOW);
    expect(r.reasons).toHaveLength(1);
    expect(r.reasons[0]).toContain('135 minutes requested');
    expect(r.reasons[0]).toContain('15 minutes longer than');
    expect(r.reasons[0]).not.toContain('1 minutes');
  });

  it('REG-05: canBook and checkAvailability give the same 121-minute message', () => {
    const core = canBook({ start: 600, end: 721, now: NOW, blocked: false, bookings: [] });
    const ui = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 600, end: 721 }, NOW);
    expect(ui.reasons).toEqual(core.reasons);
  });

  it('REG-06: a 121-minute request that also overlaps reports both reasons, duration first', () => {
    // 11:30–13:31 overlaps 13:00–14:30
    const r = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 690, end: 811 }, NOW);
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toHaveLength(2);
    expect(r.reasons[0]).toContain('Booking is too long: 121 minutes requested');
    expect(r.reasons[1]).toContain('Overlaps an existing booking: 13:00–14:30');
  });

  it('REG-07: adjacent intervals stay available (ends at 13:00 where a booking starts)', () => {
    const r = checkAvailability(room101, SAMPLE_BOOKINGS, { start: 660, end: 780 }, NOW);
    expect(r).toEqual({ decision: 'available', reasons: [] });
  });

  it('REG-08: blocked Room 104 stays unavailable for a valid 60-minute request', () => {
    const room104 = SAMPLE_ROOMS.find((r) => r.id === 'r4')!;
    const r = checkAvailability(room104, SAMPLE_BOOKINGS, { start: 600, end: 660 }, NOW);
    expect(r.decision).toBe('unavailable');
    expect(r.reasons).toEqual(['Room 104 is currently blocked and cannot be booked.']);
  });

  it('REG-09: a 121-minute check leaves the booking fixtures unchanged', () => {
    const before = JSON.stringify(SAMPLE_BOOKINGS);
    checkAvailability(room101, SAMPLE_BOOKINGS, { start: 600, end: 721 }, NOW);
    expect(JSON.stringify(SAMPLE_BOOKINGS)).toBe(before);
    expect(SAMPLE_BOOKINGS).toHaveLength(6);
  });
});

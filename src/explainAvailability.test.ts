import { describe, it, expect } from 'vitest';
import {
  explainAvailability,
  deriveReasonCode,
  MAX_EXPLANATION_INPUT_LENGTH,
  type ExplainAvailabilityInput,
} from './lib/explainAvailability';
import { formatTooLongMessage } from './booking';

const availableInput: ExplainAvailabilityInput = {
  roomLabel: 'Room 101',
  startTime: '10:00',
  endTime: '11:00',
  isAvailable: true,
  reasonCode: 'available',
};

describe('explainAvailability adapter', () => {
  it('explains an available slot in at most 2 sentences', async () => {
    const r = await explainAvailability(availableInput);
    expect(r.isFallback).toBe(false);
    expect(r.source).toBe('mock-ai');
    expect(r.explanation).toContain('Room 101');
    expect(r.explanation).toContain('10:00');
    expect(r.explanation).toContain('11:00');
    const sentences = r.explanation.match(/[.!?]+(\s|$)/g) ?? [];
    expect(sentences.length).toBeLessThanOrEqual(2);
  });

  it('explains an unavailable slot with the reason', async () => {
    const r = await explainAvailability({
      ...availableInput,
      isAvailable: false,
      reasonCode: 'overlap',
    });
    expect(r.isFallback).toBe(false);
    expect(r.source).toBe('mock-ai');
    expect(r.explanation).toContain('not free');
    expect(r.explanation).toContain('overlaps an existing booking');
  });

  it('includes a sanitized user question when present', async () => {
    const r = await explainAvailability({
      ...availableInput,
      userQuestion: '  Is a projector free?  ',
    });
    expect(r.isFallback).toBe(false);
    expect(r.explanation).toContain('Is a projector free?');
  });

  it('rejects an empty user note with the fallback', async () => {
    const r = await explainAvailability({ ...availableInput, userQuestion: '' });
    expect(r.isFallback).toBe(true);
    expect(r.source).toBe('mock-ai');
  });

  it('rejects a whitespace-only user note with the fallback', async () => {
    const r = await explainAvailability({ ...availableInput, userQuestion: '   ' });
    expect(r.isFallback).toBe(true);
  });

  it('rejects inputs longer than 200 characters with the fallback', async () => {
    const long = 'x'.repeat(MAX_EXPLANATION_INPUT_LENGTH + 1);
    const withLongQuestion = await explainAvailability({
      ...availableInput,
      userQuestion: long,
    });
    expect(withLongQuestion.isFallback).toBe(true);

    const withLongRoom = await explainAvailability({ ...availableInput, roomLabel: long });
    expect(withLongRoom.isFallback).toBe(true);
  });

  it('treats an omitted question as valid (the UI default path)', async () => {
    const r = await explainAvailability({ ...availableInput, userQuestion: undefined });
    expect(r.isFallback).toBe(false);
  });

  it('accepts the exact call shape the UI sends: empty question normalized to undefined', async () => {
    // Mirrors ResultBanner.handleExplain: question.trim() || undefined
    const uiQuestion = ''.trim() || undefined;
    const r = await explainAvailability({ ...availableInput, userQuestion: uiQuestion });
    expect(r.isFallback).toBe(false);
    expect(r.source).toBe('mock-ai');
    expect(r.explanation).toContain('Room 101');
  });

  it('returns the fallback on simulated API failure', async () => {
    const r = await explainAvailability(availableInput, { simulateFailure: true });
    expect(r.isFallback).toBe(true);
    expect(r.source).toBe('mock-ai');
    expect(r.explanation).toContain('temporarily unavailable');
  });

  it('never mutates the input', async () => {
    const input: ExplainAvailabilityInput = { ...availableInput, userQuestion: ' hello ' };
    const snapshot = JSON.stringify(input);
    await explainAvailability(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('deriveReasonCode', () => {
  it('maps known checker reasons to codes', () => {
    expect(deriveReasonCode([])).toBe('unknown');
    expect(deriveReasonCode(['Overlaps an existing booking: 09:00–10:00.'])).toBe('overlap');
    expect(deriveReasonCode(['Room 104 is currently blocked and cannot be booked.'])).toBe('roomBlocked');
    expect(deriveReasonCode([formatTooLongMessage(121)])).toBe('tooLong');
    expect(deriveReasonCode(['Start time must be strictly after the current time.'])).toBe('startNotAfterNow');
    expect(
      deriveReasonCode([
        'The start time must be earlier than the end time, and both must be within the same day (00:00–24:00).',
      ]),
    ).toBe('invalidInterval');
    expect(deriveReasonCode(['Please select a room first.'])).toBe('unknown');
  });
});

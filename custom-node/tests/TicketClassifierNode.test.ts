/**
 * Unit tests for TicketClassifierNode — classify() function
 *
 * Run with:  npm test
 */

import { classify } from '../src/nodes/TicketClassifierNode';

// ────────────────────────────────────────────────────────────────────────────
// BILLING TESTS
// ────────────────────────────────────────────────────────────────────────────

describe('Billing classification', () => {
  test('TC-01 | billing/high — refund keyword triggers billing + high priority', () => {
    const result = classify(
      'I need a refund immediately',
      'I was overcharged on my last invoice and need a refund ASAP.',
    );
    expect(result.category).toBe('billing');
    expect(result.priority).toBe('high');
    expect(result.tags).toContain('invoice');
    expect(result.reason).toMatch(/invoice/i);
  });

  test('TC-02 | billing/low — subscription keyword, no urgency', () => {
    const result = classify(
      'Question about my subscription plan',
      'I would like to understand the difference between the basic and pro subscription.',
    );
    expect(result.category).toBe('billing');
    expect(result.priority).toBe('low');
    expect(result.tags).toContain('subscription');
  });

  test('TC-03 | billing/high — "charge" appears in message', () => {
    const result = classify(
      'Unexpected charge on account',
      'There was an unexpected charge on my credit card. Please investigate.',
    );
    expect(result.category).toBe('billing');
    expect(result.priority).toBe('high');
  });
});

// ────────────────────────────────────────────────────────────────────────────
// BUG TESTS
// ────────────────────────────────────────────────────────────────────────────

describe('Bug classification', () => {
  test('TC-04 | bug/high — crash in production escalates to high', () => {
    const result = classify(
      'App crash in production',
      'Our production environment is crashing every 5 minutes since the last deploy.',
    );
    expect(result.category).toBe('bug');
    expect(result.priority).toBe('high');
    expect(result.reason).toMatch(/production/i);
  });

  test('TC-05 | bug/low — generic broken report', () => {
    const result = classify(
      'Export feature is broken',
      'The CSV export button does not do anything when I click it.',
    );
    expect(result.category).toBe('bug');
    expect(result.priority).toBe('low');
    expect(result.tags).toContain('broken');
  });

  test('TC-06 | bug/medium — intermittent error', () => {
    const result = classify(
      'Intermittent login error',
      'I sometimes get a 500 error when logging in. It is slow and occasionally fails completely.',
    );
    expect(result.category).toBe('bug');
    // "500" matches bug; "slow" or "sometimes" matches medium
    expect(['medium', 'high']).toContain(result.priority);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// FEATURE REQUEST TESTS
// ────────────────────────────────────────────────────────────────────────────

describe('Feature request classification', () => {
  test('TC-07 | feature_request/low — "can you add" phrase', () => {
    const result = classify(
      'Can you add dark mode?',
      'It would be great if you can add a dark mode option to the dashboard.',
    );
    expect(result.category).toBe('feature_request');
    expect(result.priority).toBe('low');
  });

  test('TC-08 | feature_request/low — enhancement keyword', () => {
    const result = classify(
      'Enhancement request for reporting module',
      'I would love to see an enhancement in the way reports are exported — support for PDF would be nice.',
    );
    expect(result.category).toBe('feature_request');
    expect(result.priority).toBe('low');
    expect(result.tags.length).toBeGreaterThan(0);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// FALLBACK / GENERAL TESTS
// ────────────────────────────────────────────────────────────────────────────

describe('Fallback / General classification', () => {
  test('TC-09 | general/low — no matching keywords (FALLBACK)', () => {
    const result = classify(
      'Hello there',
      'Just wanted to say your product is really great. Keep up the good work!',
    );
    expect(result.category).toBe('general');
    expect(result.priority).toBe('low');
    expect(result.reason).toMatch(/defaulting to general/i);
    expect(result.reason).toMatch(/defaulting to low/i);
  });

  test('TC-10 | general/low — empty-ish message with no keywords', () => {
    const result = classify(
      'Miscellaneous inquiry',
      'I have a question about something.',
    );
    expect(result.category).toBe('general');
    expect(result.priority).toBe('low');
  });
});

// ────────────────────────────────────────────────────────────────────────────
// EDGE CASE TESTS
// ────────────────────────────────────────────────────────────────────────────

describe('Edge cases', () => {
  test('TC-11 | tags array has no duplicates', () => {
    const result = classify(
      'Refund and billing issue — refund needed',
      'I need a refund. My billing is wrong. Refund please.',
    );
    const uniqueTags = new Set(result.tags);
    expect(uniqueTags.size).toBe(result.tags.length);
  });

  test('TC-12 | case-insensitive matching', () => {
    const result = classify(
      'URGENT BUG - CRASH',
      'THE APP IS CRASHING IN PRODUCTION. THIS IS CRITICAL.',
    );
    expect(result.category).toBe('bug');
    expect(result.priority).toBe('high');
  });

  test('TC-13 | billing takes priority over bug when billing keyword appears first', () => {
    // Both billing and bug keywords present — billing checked first in the rules
    const result = classify(
      'Invoice error and crash',
      'There is a crash after I view my invoice.',
    );
    // "invoice" is a billing keyword, checked before bug keywords
    expect(result.category).toBe('billing');
  });

  test('TC-14 | source field is accepted without affecting category', () => {
    const result = classify(
      'General question',
      'How do I reset my password?',
      'website',
    );
    expect(result.category).toBe('general');
  });
});

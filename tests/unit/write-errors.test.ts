import { describe, it, expect } from 'vitest';
import { writeFailure } from '#lib/server/write-errors.js';
describe('safe database write diagnostics', () => {
  it('identifies missing migrations without exposing private exception text', () => {
    const result = writeFailure(
      { code: '42883', message: 'private row content' },
      'comment',
    );
    expect(result.status).toBe(503);
    expect(result.message).toContain('repair_comment_writer.sql');
    expect(result.message).not.toContain('private row');
  });
  it('distinguishes stale collections and permissions from validation', () => {
    expect(writeFailure({ code: '40001' }, 'collection').status).toBe(409);
    expect(writeFailure({ code: '42501' }, 'collection').status).toBe(403);
    expect(
      writeFailure(
        { code: 'P0001', message: 'Choose up to 20 starter issues' },
        'collection',
      ).message,
    ).toContain('20');
  });
});

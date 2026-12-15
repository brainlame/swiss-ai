import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from '#lib/id.js';
afterEach(() => vi.unstubAllGlobals());
describe('browser message IDs', () => {
  it('uses native UUIDs where available', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'native-id' });
    expect(newId()).toBe('native-id');
  });
  it('creates valid version-4 IDs without the secure-context-only randomUUID API', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => bytes.fill(255),
    });
    expect(newId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
  });
});

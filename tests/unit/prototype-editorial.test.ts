import { it, expect } from 'vitest';
import {
  sampleIssueTitles,
  sampleIssueTags,
  prototypeTitle,
  prototypeTags,
} from '../../src/lib/prototype-editorial';
it('provides separate, explicit title and tag examples for every reviewed published issue', () => {
  expect(Object.keys(sampleIssueTitles)).toHaveLength(57);
  expect(Object.keys(sampleIssueTags).sort()).toEqual(
    Object.keys(sampleIssueTitles).sort(),
  );
  for (const [id, title] of Object.entries(sampleIssueTitles)) {
    expect(title.trim().length).toBeGreaterThan(3);
    expect(sampleIssueTags[id].length).toBeGreaterThanOrEqual(1);
    expect(sampleIssueTags[id].length).toBeLessThanOrEqual(3);
  }
  expect(prototypeTitle('6ae4a202-1106-4000-8000-000000000016')).toContain(
    'battery',
  );
  expect(prototypeTags('6ae4a202-1106-4000-8000-000000000025')).toContain(
    'Privacy',
  );
  expect(prototypeTitle('new-issue')).toBe('An AI response to discuss');
  expect(prototypeTags('new-issue')).toEqual(['AI behavior']);
});

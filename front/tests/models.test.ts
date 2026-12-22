import { describe, expect, it } from 'vitest';
import { DIAGRAM_KIND_LABELS, DIAGRAM_KINDS } from '../src/types/models';

describe('Frontend domain model contracts', () => {
  it('defines labels for every supported diagram kind', () => {
    expect(DIAGRAM_KINDS.length).toBe(11);
    for (const kind of DIAGRAM_KINDS) {
      expect(DIAGRAM_KIND_LABELS[kind].length).toBeGreaterThan(0);
    }
  });
});

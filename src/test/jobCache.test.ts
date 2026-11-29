import { describe, expect, it } from 'vitest';
import { mergeUpdatedJobIntoList } from '@/lib/jobCache';
import type { Job } from '@/types/jobs';

describe('mergeUpdatedJobIntoList', () => {
  it('replaces the draft status as soon as publish succeeds', () => {
    const cached = [
      { id: 'job-1', title: 'Engineer', status: 'draft', candidate_count: 4 },
      { id: 'job-2', title: 'Designer', status: 'open', candidate_count: 2 },
    ];

    const result = mergeUpdatedJobIntoList(cached, {
      id: 'job-1',
      title: 'Engineer',
      status: 'open',
    } as Job) as typeof cached;

    expect(result[0]).toEqual({
      id: 'job-1',
      title: 'Engineer',
      status: 'open',
      candidate_count: 4,
    });
    expect(result[1]).toBe(cached[1]);
  });

  it('leaves empty and non-list cache entries unchanged', () => {
    expect(mergeUpdatedJobIntoList(undefined, { id: 'job-1' } as Job)).toBeUndefined();
    expect(mergeUpdatedJobIntoList(null, { id: 'job-1' } as Job)).toBeNull();

    const empty: unknown[] = [];
    expect(mergeUpdatedJobIntoList(empty, { id: 'job-1' } as Job)).toEqual([]);
  });
});

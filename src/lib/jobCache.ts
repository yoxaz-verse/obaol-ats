import type { Job } from '@/types/jobs';

type UpdatedJob = Pick<Job, 'id'> & Partial<Job>;

export function mergeUpdatedJobIntoList(cached: unknown, updatedJob: UpdatedJob): unknown {
  if (!Array.isArray(cached)) return cached;

  return cached.map((job) => {
    if (!job || typeof job !== 'object' || !('id' in job) || job.id !== updatedJob.id) {
      return job;
    }

    return { ...job, ...updatedJob };
  });
}

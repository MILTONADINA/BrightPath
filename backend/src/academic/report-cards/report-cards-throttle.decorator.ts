import { Throttle } from '@nestjs/throttler';

/**
 * Per-caller cap shared by the single and bulk report-card routes. Each call
 * renders a PDF or enqueues a whole-class PDF job, so repeated requests must
 * not flood the renderer or the queue with duplicate work (academic-26).
 */
export const ReportCardThrottle = () =>
  Throttle({ long: { ttl: 60000, limit: 10 } });

import { Queue } from 'bullmq';
import { env } from '../config/env.ts';
import { logConnectionErrors, QUEUES, queueConnection } from './connection.ts';

// مهام تنظيف دورية (≈ $schedule->command('sanctum:prune-expired')->daily())
export const maintenanceQueue = new Queue(QUEUES.maintenance, {
  connection: queueConnection,
  defaultJobOptions: { removeOnComplete: { count: 30 }, removeOnFail: { count: 30 } },
});
logConnectionErrors(maintenanceQueue);

export function scheduleMaintenance() {
  return maintenanceQueue.upsertJobScheduler(
    'cleanup-refresh-tokens',
    { pattern: env.cleanupCron },
    { name: 'cleanup-tokens' },
  );
}

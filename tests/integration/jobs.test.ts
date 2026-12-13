import { beforeEach, describe, expect, it, vi } from 'vitest';

// ≈ اختبار handle() تبع Job بـ Laravel: منشغّل الـ processor مباشرة، بدون worker ولا Redis
// ومنزيّف إرسال الإيميل (≈ Mail::fake()) ووضع الـ jobs بالـ queue (≈ Queue::fake())
vi.mock('../../src/lib/mailer.ts', () => ({ sendMail: vi.fn().mockResolvedValue('<message-id>'), mailer: {} }));
vi.mock('../../src/queues/mail.queue.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/queues/mail.queue.ts')>()),
  queueTaskReminder: vi.fn().mockResolvedValue(undefined),
}));

const { sendMail } = await import('../../src/lib/mailer.ts');
const { queueTaskReminder } = await import('../../src/queues/mail.queue.ts');
const { prisma } = await import('../../src/lib/prisma.ts');
const { processReminderScan } = await import('../../src/jobs/reminder-scan.processor.ts');
const { processMailJob } = await import('../../src/jobs/mail.processor.ts');
const { processTokenCleanup } = await import('../../src/jobs/token-cleanup.processor.ts');
const { resetDatabase } = await import('../helpers/database.ts');
const { createTask, createUser } = await import('../helpers/factories.ts');

const inHours = (hours: number) => new Date(Date.now() + hours * 60 * 60 * 1000);
// job مزيف فيه بس الحقول اللي الـ processor بيقراها
const fakeJob = <T>(name: string, data: T) => ({ name, data }) as never;

describe('reminder scan job', () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
  });

  it('queues one reminder per task due in the next 24 hours, and never twice', async () => {
    const { user } = await createUser();
    const soon = await createTask(user.id, { dueDate: inHours(3) });
    await createTask(user.id, { dueDate: inHours(48) }); // بعيدة
    await createTask(user.id, { dueDate: inHours(-2) }); // فات وقتها
    await createTask(user.id, { dueDate: inHours(5), status: 'done' }); // خلصت
    await createTask(user.id, { dueDate: null });

    await processReminderScan();
    await processReminderScan(); // الدورة الجاية: ما لازم يتكرر

    expect(queueTaskReminder).toHaveBeenCalledTimes(1);
    expect(queueTaskReminder).toHaveBeenCalledWith(soon.id, soon.dueDate);
    const updated = await prisma.task.findUniqueOrThrow({ where: { id: soon.id } });
    expect(updated.reminderSentAt).not.toBeNull();
  });
});

describe('mail job', () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
  });

  it('sends the welcome email to the user', async () => {
    const { user } = await createUser({ email: 'new@example.com' });
    await processMailJob(fakeJob('welcome', { userId: user.id }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'new@example.com' }));
  });

  // بين ما انحط الـ job وما اشتغل، المهمة خلصت: ما منبعت تذكير
  it('skips the reminder if the task was finished in the meantime', async () => {
    const { user } = await createUser();
    const task = await createTask(user.id, { dueDate: inHours(3), status: 'done' });
    const result = await processMailJob(fakeJob('task-reminder', { taskId: task.id }));
    expect(result).toContain('skipped');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('fails without retrying when the user no longer exists', async () => {
    await expect(processMailJob(fakeJob('welcome', { userId: 999 }))).rejects.toThrow('no longer exists');
  });
});

describe('refresh token cleanup job', () => {
  beforeEach(resetDatabase);

  it('deletes expired tokens and old revoked ones, but keeps recently revoked ones for reuse detection', async () => {
    const { user } = await createUser();
    const days = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);
    const token = (tokenHash: string, data: { expiresAt: Date; revokedAt?: Date }) =>
      prisma.refreshToken.create({
        data: { tokenHash: tokenHash.padEnd(64, '0'), familyId: crypto.randomUUID(), userId: user.id, ...data },
      });

    await token('active', { expiresAt: days(10) });
    await token('expired', { expiresAt: days(-1) });
    await token('revokedlongago', { expiresAt: days(10), revokedAt: days(-8) });
    await token('revokedrecently', { expiresAt: days(10), revokedAt: days(-1) });

    expect(await processTokenCleanup()).toContain('deleted 2');
    const left = await prisma.refreshToken.findMany({ select: { tokenHash: true } });
    expect(left.map((t) => t.tokenHash.replace(/0+$/, '')).sort()).toEqual(['active', 'revokedrecently']);
  });
});

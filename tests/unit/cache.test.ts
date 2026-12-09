import { beforeEach, describe, expect, it, vi } from 'vitest';

// vi.mock = منستبدل ملف كامل بنسخة مزيفة (≈ Cache::shouldReceive() أو Mockery بـ Laravel)
// هون منستبدل اتصال Redis مشان نتحكم شو بيرجّع، ونجرّب شو بيصير لما Redis واقف
const fakeRedis = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), del: vi.fn() }));
vi.mock('../../src/lib/redis.ts', () => ({ redis: fakeRedis }));

const { forget, remember } = await import('../../src/shared/cache/cache.ts');

describe('cache remember()', () => {
  beforeEach(() => vi.resetAllMocks());

  it('returns the cached value without calling the database (HIT)', async () => {
    fakeRedis.get.mockResolvedValue(JSON.stringify([{ id: 1 }]));
    const compute = vi.fn();

    const result = await remember('key', compute);

    expect(result).toEqual({ value: [{ id: 1 }], hit: true });
    expect(compute).not.toHaveBeenCalled();
  });

  it('computes and stores the value when the key is missing (MISS)', async () => {
    fakeRedis.get.mockResolvedValue(null);

    const result = await remember('key', async () => [{ id: 2 }], 60);

    expect(result).toEqual({ value: [{ id: 2 }], hit: false });
    expect(fakeRedis.set).toHaveBeenCalledWith('cache:key', JSON.stringify([{ id: 2 }]), 'EX', 60);
  });

  it('still works when Redis is down (falls back to the database)', async () => {
    fakeRedis.get.mockRejectedValue(new Error('ECONNREFUSED'));
    fakeRedis.set.mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await remember('key', async () => 'from the database');

    expect(result).toEqual({ value: 'from the database', hit: false });
  });

  it('forget() does not throw when Redis is down', async () => {
    fakeRedis.del.mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(forget('key')).resolves.toBeUndefined();
  });
});

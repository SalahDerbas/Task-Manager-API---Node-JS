import { describe, expect, it } from 'vitest';
import { buildMeta, paginationSchema, toSkipTake } from '../../src/shared/http/pagination.ts';

// Unit test = بتختبر دالة لحالها، بدون DB ولا HTTP (≈ tests/Unit بـ Laravel)
describe('pagination', () => {
  it('uses page 1 and 15 per page by default', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, perPage: 15 });
  });

  it('turns query string text into numbers', () => {
    expect(paginationSchema.parse({ page: '3', perPage: '10' })).toEqual({ page: 3, perPage: 10 });
  });

  it('refuses page 0 and more than 100 per page', () => {
    expect(paginationSchema.safeParse({ page: 0 }).success).toBe(false);
    expect(paginationSchema.safeParse({ perPage: 101 }).success).toBe(false);
  });

  it('converts page and perPage into skip and take', () => {
    expect(toSkipTake({ page: 1, perPage: 15 })).toEqual({ skip: 0, take: 15 });
    expect(toSkipTake({ page: 3, perPage: 10 })).toEqual({ skip: 20, take: 10 });
  });

  it('rounds totalPages up', () => {
    expect(buildMeta({ page: 1, perPage: 10 }, 21)).toEqual({ page: 1, perPage: 10, total: 21, totalPages: 3 });
    expect(buildMeta({ page: 1, perPage: 10 }, 0).totalPages).toBe(0);
  });
});

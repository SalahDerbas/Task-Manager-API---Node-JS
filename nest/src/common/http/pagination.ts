import { z } from 'zod';

// نفس الملف تبع نسخة Express حرفياً
export const paginationSchema = z.object({
  page: z.coerce.number({ error: 'page must be a number' }).int().min(1, 'page must be at least 1').default(1),
  perPage: z.coerce
    .number({ error: 'perPage must be a number' })
    .int()
    .min(1, 'perPage must be at least 1')
    .max(100, 'perPage must be at most 100')
    .default(15),
});

export type Pagination = z.output<typeof paginationSchema>;

export function toSkipTake({ page, perPage }: Pagination): { skip: number; take: number } {
  return { skip: (page - 1) * perPage, take: perPage };
}

export interface PaginationMeta {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

// الـ service بيرجّع Paginated، والـ ResponseInterceptor بيعرفه وبيحطه بالشكل { data, meta }
// ≈ LengthAwarePaginator بـ Laravel: الـ controller بيرجّعه، والـ framework بيعرف كيف يحوّله JSON
export class Paginated<T> {
  constructor(
    readonly items: T[],
    readonly meta: PaginationMeta,
  ) {}

  static of<T>(items: T[], { page, perPage }: Pagination, total: number): Paginated<T> {
    return new Paginated(items, { page, perPage, total, totalPages: Math.ceil(total / perPage) });
  }
}

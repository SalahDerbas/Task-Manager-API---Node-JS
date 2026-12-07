import { z } from 'zod';

// ≈ ->paginate($perPage) بـ Laravel، بس منعملها بإيدنا:
// Laravel بيقرأ ?page من الـ request لحاله، هون منعمله validate متل أي query string تاني

export const paginationSchema = z.object({
  page: z.coerce.number({ error: 'page must be a number' }).int().min(1, 'page must be at least 1').default(1),
  perPage: z.coerce
    .number({ error: 'perPage must be a number' })
    .int()
    .min(1, 'perPage must be at least 1')
    .max(100, 'perPage must be at most 100') // ⚠️ حد أعلى دايماً، وإلا حدا بيطلب ?perPage=1000000
    .default(15),
});

export type Pagination = z.output<typeof paginationSchema>;

// page و perPage ← skip و take (≈ OFFSET و LIMIT بالـ SQL)
export function toSkipTake({ page, perPage }: Pagination): { skip: number; take: number } {
  return { skip: (page - 1) * perPage, take: perPage };
}

export interface PaginationMeta {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

// ≈ الـ "meta" اللي بيرجّعه Laravel مع ->paginate(): current_page و per_page و total و last_page
export function buildMeta({ page, perPage }: Pagination, total: number): PaginationMeta {
  return { page, perPage, total, totalPages: Math.ceil(total / perPage) };
}

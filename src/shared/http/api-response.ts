import type { Response } from 'express';
import type { PaginationMeta } from './pagination.ts';

// صيغة رد موحّدة لكل الـ API (≈ API Resources / response()->json())
// نجاح: { success: true, data }
// فشل:  { success: false, error: { message, details? } }  ← بيكتبه الـ error handler

export function ok(res: Response, data: unknown, status = 200): void {
  res.status(status).json({ success: true, data });
}

export function created(res: Response, data: unknown): void {
  ok(res, data, 201);
}

export function noContent(res: Response): void {
  res.status(204).end();
}

// ≈ return TaskResource::collection($tasks->paginate()) : البيانات + meta
export function paginated(res: Response, data: unknown[], meta: PaginationMeta): void {
  res.status(200).json({ success: true, data, meta });
}

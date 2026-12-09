import { env } from '../../config/env.ts';
import { redis } from '../../lib/redis.ts';

// ≈ Cache facade بـ Laravel
// قاعدة ذهبية: الـ cache تسريع بس. إذا Redis وقع، التطبيق لازم يكمل شغل من الـ DB

const PREFIX = 'cache:';

export interface Cached<T> {
  value: T;
  hit: boolean; // true = جاية من Redis، false = من الـ DB (منحطها بـ X-Cache header)
}

// ≈ Cache::remember($key, $ttl, fn () => ...)
// إذا المفتاح موجود منرجّعه، وإذا لأ منشغّل الدالة ومنخزّن النتيجة
export async function remember<T>(
  key: string,
  compute: () => Promise<T>,
  ttlSeconds: number = env.cacheTtlSeconds,
): Promise<Cached<T>> {
  try {
    const stored = await redis.get(PREFIX + key);
    if (stored !== null) return { value: JSON.parse(stored) as T, hit: true };
  } catch {
    // Redis واقف: منكمل عادي من الـ DB
  }

  const value = await compute();
  try {
    // EX = مدة الصلاحية بالثواني (≈ $ttl)
    await redis.set(PREFIX + key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // نفس الشي: الـ cache اختياري
  }
  return { value, hit: false };
}

// ≈ Cache::forget($key)
// ⚠️ لازم ننادي هالدالة بعد أي تعديل بيأثر على البيانات المخزّنة، وإلا المستخدم بيشوف بيانات قديمة
export async function forget(...keys: string[]): Promise<void> {
  try {
    await redis.del(...keys.map((key) => PREFIX + key));
  } catch {
    // إذا Redis واقف، ما في شي نمسحه أصلاً (والـ TTL بيمسح القديم لحاله)
  }
}

// أسماء المفاتيح بمكان واحد، مشان ما نغلط بالكتابة
export const cacheKeys = {
  categoriesList: 'categories:list',
} as const;

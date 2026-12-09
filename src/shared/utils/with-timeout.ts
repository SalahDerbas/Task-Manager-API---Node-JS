// بيرمي خطأ إذا الـ promise ما خلص خلال ms
// ليش؟ BullMQ لما Redis واقف بيستنى الاتصال يرجع بدون حد، فالـ request بيعلق للأبد
// منحط سقف للانتظار، ومنقرر نحنا شو منعمل (نكمل بدون إيميل، أو نرجّع 503)
export async function withTimeout<T>(promise: Promise<T>, ms: number, label = 'Operation'): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// شغّلها: npm run demo:async

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// تخيّلها queries على قاعدة البيانات
async function fetchUser(id: number): Promise<{ id: number; name: string }> {
  await sleep(500);
  return { id, name: `User ${id}` };
}

async function failingQuery(): Promise<never> {
  await sleep(100);
  throw new Error('DB connection lost');
}

// 1) Sequential: كل await بيستنى اللي قبله (~1000ms)
console.time('sequential');
const u1 = await fetchUser(1);
const u2 = await fetchUser(2);
console.timeEnd('sequential');
console.log(u1.name, u2.name);

// 2) Parallel: الاثنين بيبلشوا سوا (~500ms) — متل ما بتتمنى بـ PHP وما بتقدر بسهولة
console.time('parallel');
const [u3, u4] = await Promise.all([fetchUser(3), fetchUser(4)]);
console.timeEnd('parallel');
console.log(u3.name, u4.name);

// 3) نسيان await: بترجعلك Promise مش البيانات!
const forgotten = fetchUser(5);
console.log('Without await:', forgotten); // Promise { <pending> }
console.log('With await:   ', await forgotten);

// 4) Error handling: try/catch بيشتغل مع await متل الكود العادي
try {
  await failingQuery();
} catch (err) {
  console.log('Caught:', (err as Error).message);
}

// 5) allSettled: بدك نتيجة الكل حتى لو واحد فشل
const results = await Promise.allSettled([fetchUser(6), failingQuery()]);
console.log(results.map((r) => r.status)); // [ 'fulfilled', 'rejected' ]

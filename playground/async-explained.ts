// شغّلها: node --watch playground/async-explained.ts
// كل جزء مفصول. علّق (comment) الأجزاء اللي ما بدك ياها وجرّب واحد واحد.

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// ─────────────────────────────────────────────
// الجزء 1: callback = "اتصل فيني بعدين"
// ─────────────────────────────────────────────
console.log('--- Part 1: callback ---');
console.log('1. before setTimeout');
setTimeout(() => {
  console.log('3. inside callback (after 500ms)');
}, 500);
console.log('2. after setTimeout (did NOT wait!)');

await sleep(700); // بس لنفصل الأجزاء عن بعض بالـ output

// ─────────────────────────────────────────────
// الجزء 2: نفس المنطق بـ 3 طرق
// "جيب المستخدم، بعدين جيب مهامه، بعدين اطبعهم"
// ─────────────────────────────────────────────
function getUser(id: number): Promise<{ id: number; name: string }> {
  return new Promise((resolve) => {
    setTimeout(() => resolve({ id, name: 'Ahmad' }), 300);
  });
}

function getTasks(userId: number): Promise<string[]> {
  return new Promise((resolve) => {
    setTimeout(() => resolve([`task-1 of user ${userId}`, `task-2 of user ${userId}`]), 300);
  });
}

console.log('\n--- Part 2a: .then() ---');
await getUser(1)
  .then((user) => getTasks(user.id))
  .then((tasks) => console.log('then():', tasks));

console.log('\n--- Part 2b: async/await (looks like PHP!) ---');
async function showUserTasks(): Promise<void> {
  const user = await getUser(1);
  const tasks = await getTasks(user.id);
  console.log('await:', tasks);
}
await showUserTasks();

// ─────────────────────────────────────────────
// الجزء 3: await بيقسم الدالة لقطع
// ─────────────────────────────────────────────
console.log('\n--- Part 3: await splits the function ---');
async function handle(name: string): Promise<void> {
  console.log(`${name}: piece 1 (before first await)`);
  await sleep(1000);
  console.log(`${name}: piece 2 (after first await)`);
  await sleep(1000);
  console.log(`${name}: piece 3 (after second await)`);
}

const a = handle('A'); // بدون await: بيبلّش A وبيرجع فوراً
const b = handle('B'); // بدون await: بيبلّش B وبيرجع فوراً
console.log('main: I called A and B, they are NOT finished yet');
await Promise.all([a, b]); // هلق استنى الاتنين
console.log('main: now A and B are finished');

// ─────────────────────────────────────────────
// الجزء 4: نفس الشي بس مع await قبل كل وحدة
// ─────────────────────────────────────────────
console.log('\n--- Part 4: await each one (sequential) ---');
console.time('sequential total');
await handle('C');
await handle('D');
console.timeEnd('sequential total');

// ─────────────────────────────────────────────
// الجزء 5: async دايماً بترجع Promise
// ─────────────────────────────────────────────
console.log('\n--- Part 5: async always returns a Promise ---');
async function getFive(): Promise<number> {
  return 5;
}
console.log('without await:', getFive());
console.log('with await:   ', await getFive());

// شغّل تجربة وحدة كل مرة:  npm run demo:promises -- 1
// (غيّر الرقم من 1 لـ 10)

const which = process.argv[2] ?? '1';
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// ─────────────────────────────────────────────
// 1) الـ executor تبع new Promise بيتنفذ فوراً (sync)
// ─────────────────────────────────────────────
if (which === '1') {
  console.log('A');
  new Promise<void>((resolve) => {
    console.log('B: inside executor');
    resolve();
  });
  console.log('C');
  // A, B, C
}

// ─────────────────────────────────────────────
// 2) الـ Promise بيتحسم مرة وحدة بس
// ─────────────────────────────────────────────
if (which === '2') {
  const p = new Promise<number>((resolve, reject) => {
    resolve(1);
    resolve(2); // ignored
    reject(new Error('too late')); // ignored
  });
  p.then((v) => console.log('value:', v));
  // value: 1
}

// ─────────────────────────────────────────────
// 3) .then بيرجّع Promise جديد، والقيمة بتنتقل للي بعده
// ─────────────────────────────────────────────
if (which === '3') {
  Promise.resolve(1)
    .then((x) => x + 1) // 2
    .then((x) => x * 10) // 20
    .then((x) => console.log('result:', x));
  // result: 20
}

// ─────────────────────────────────────────────
// 4) نسيان return جوّا .then بيكسر السلسلة
// ─────────────────────────────────────────────
if (which === '4') {
  console.log('--- without return ---');
  await Promise.resolve()
    .then(() => {
      sleep(100).then(() => console.log('inner (slow)'));
    })
    .then(() => console.log('outer: I did NOT wait'));
  await sleep(200);

  console.log('--- with return ---');
  await Promise.resolve()
    .then(() => {
      return sleep(100).then(() => console.log('inner (slow)'));
    })
    .then(() => console.log('outer: I waited'));
}

// ─────────────────────────────────────────────
// 5) مسار الخطأ: throw بيقفز لأقرب catch، وبعدها السلسلة بتكمّل
// ─────────────────────────────────────────────
if (which === '5') {
  Promise.resolve()
    .then(() => {
      throw new Error('boom');
    })
    .then(() => console.log('skipped?'))
    .catch((err: Error) => {
      console.log('caught:', err.message);
      return 'recovered';
    })
    .then((v) => console.log('after catch:', v))
    .finally(() => console.log('finally'));
  // caught: boom, after catch: recovered, finally
}

// ─────────────────────────────────────────────
// 6) async/await = .then مكتوبة بشكل تاني (نفس النتيجة بالحرف)
// ─────────────────────────────────────────────
if (which === '6') {
  const getUser = async (id: number) => ({ id, name: 'Ahmad' });
  const getTasks = async (userId: number) => [`task of ${userId}`];

  function withThen(): Promise<string[]> {
    return getUser(1)
      .then((user) => getTasks(user.id))
      .catch((err) => {
        console.log('error', err);
        return [];
      });
  }

  async function withAwait(): Promise<string[]> {
    try {
      const user = await getUser(1);
      return await getTasks(user.id);
    } catch (err) {
      console.log('error', err);
      return [];
    }
  }

  console.log('then :', await withThen());
  console.log('await:', await withAwait());
}

// ─────────────────────────────────────────────
// 7) return مقابل return await جوّا try
// ─────────────────────────────────────────────
if (which === '7') {
  async function failing(): Promise<string> {
    await sleep(10);
    throw new Error('DB down');
  }

  async function withoutAwait(): Promise<string> {
    try {
      return failing(); // الـ try خلص قبل ما الخطأ يصير
    } catch {
      return 'caught';
    }
  }

  async function withAwait(): Promise<string> {
    try {
      return await failing(); // الـ try لسا ناطر، فبيلقط
    } catch {
      return 'caught';
    }
  }

  const results = await Promise.allSettled([withoutAwait(), withAwait()]);
  console.log('return       →', results[0]);
  console.log('return await →', results[1]);
}

// ─────────────────────────────────────────────
// 8) بلع الخطأ (swallowing): أخطر عادة
// ─────────────────────────────────────────────
if (which === '8') {
  async function saveTask(): Promise<{ id: number }> {
    throw new Error('DB down');
  }

  async function createTaskBad(): Promise<{ id: number } | undefined> {
    try {
      return await saveTask();
    } catch (err) {
      console.log('logged:', (err as Error).message); // سجّلنا... وكمّلنا عادي!
      return undefined;
    }
  }

  const task = await createTaskBad();
  console.log('controller thinks it worked, task =', task);
}

// ─────────────────────────────────────────────
// 9) إعادة رمي الخطأ مع سياق (Error cause)
// ─────────────────────────────────────────────
if (which === '9') {
  async function saveTask(): Promise<void> {
    throw new Error('connection refused');
  }

  async function createTask(): Promise<void> {
    try {
      await saveTask();
    } catch (err) {
      throw new Error('Failed to create task', { cause: err });
    }
  }

  try {
    await createTask();
  } catch (err) {
    const e = err as Error;
    console.log('message:', e.message);
    console.log('cause  :', (e.cause as Error).message);
  }
}

// ─────────────────────────────────────────────
// 10) تحويل callback قديم لـ Promise (Promisify)
// ─────────────────────────────────────────────
if (which === '10') {
  // API قديم بأسلوب Node: callback(error, result)
  function legacyGetUser(id: number, cb: (err: Error | null, user?: { id: number }) => void): void {
    setTimeout(() => {
      if (id <= 0) cb(new Error('invalid id'));
      else cb(null, { id });
    }, 50);
  }

  function getUser(id: number): Promise<{ id: number }> {
    return new Promise((resolve, reject) => {
      legacyGetUser(id, (err, user) => {
        if (err) reject(err);
        else resolve(user!);
      });
    });
  }

  console.log('ok   :', await getUser(7));
  try {
    await getUser(0);
  } catch (err) {
    console.log('error:', (err as Error).message);
  }
}

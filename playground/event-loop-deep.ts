// شغّل تجربة وحدة كل مرة:  node playground/event-loop-deep.ts 1
// (غيّر الرقم من 1 لـ 7)

const which = process.argv[2] ?? '1';

// ─────────────────────────────────────────────
// 1) Call Stack: الدوال بتتراكم فوق بعض وبتفضى بالعكس
// ─────────────────────────────────────────────
if (which === '1') {
  function c() {
    console.log('c');
  }
  function b() {
    c();
    console.log('b');
  }
  function a() {
    b();
    console.log('a');
  }
  a(); // c, b, a
}

// ─────────────────────────────────────────────
// 2) Stack trace = صورة للـ Call Stack لحظة الخطأ
// ─────────────────────────────────────────────
if (which === '2') {
  function saveTask() {
    throw new Error('DB is down');
  }
  function createTask() {
    saveTask();
  }
  function handleRequest() {
    createTask();
  }
  try {
    handleRequest();
  } catch (err) {
    console.log((err as Error).stack);
  }
}

// ─────────────────────────────────────────────
// 3) Microtask vs Macrotask
// ─────────────────────────────────────────────
if (which === '3') {
  console.log(1);
  setTimeout(() => console.log(2), 0);
  Promise.resolve().then(() => console.log(3));
  console.log(4);
  // 1, 4, 3, 2
}

// ─────────────────────────────────────────────
// 4) كل الـ microtasks بتخلص قبل أي macrotask (حتى السلسلة الطويلة)
// ─────────────────────────────────────────────
if (which === '4') {
  setTimeout(() => console.log('T'), 0);
  Promise.resolve()
    .then(() => console.log('P1'))
    .then(() => console.log('P2'))
    .then(() => console.log('P3'));
  // P1, P2, P3, T
}

// ─────────────────────────────────────────────
// 5) بين كل macrotask والتاني، الـ microtasks بتتفرّغ
// ─────────────────────────────────────────────
if (which === '5') {
  setTimeout(() => {
    console.log('t1');
    Promise.resolve().then(() => console.log('micro inside t1'));
  }, 0);
  setTimeout(() => console.log('t2'), 0);
  // t1, micro inside t1, t2
}

// ─────────────────────────────────────────────
// 6) await = اللي بعده بيصير microtask
// ─────────────────────────────────────────────
if (which === '6') {
  async function f() {
    console.log('f1');
    await null;
    console.log('f2');
  }
  console.log('s');
  f();
  Promise.resolve().then(() => console.log('p'));
  console.log('e');
  // s, f1, e, f2, p
}

// ─────────────────────────────────────────────
// 7) Starvation: سلسلة microtasks ما بتخلص = الـ timers ما بتشتغل أبداً
//    (بنوقفها بعد 100,000 دورة مشان ما يعلق جهازك)
// ─────────────────────────────────────────────
if (which === '7') {
  let count = 0;
  function loop(): void {
    count++;
    if (count < 100_000) {
      Promise.resolve().then(loop);
    } else {
      console.log(`microtask loop finished after ${count} rounds`);
    }
  }
  setTimeout(() => console.log('timer finally ran'), 0);
  loop();
  // "microtask loop finished..." ثم "timer finally ran"
}

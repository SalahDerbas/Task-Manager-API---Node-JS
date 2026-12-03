// شغّلها: npm run demo:loop — وقبل ما تشغّل، توقّع ترتيب الطباعة!

console.log('A: sync - start');

setTimeout(() => console.log('E: setTimeout 0  (macrotask - timers queue)'), 0);

Promise.resolve().then(() => console.log('C: Promise.then (microtask)'));

queueMicrotask(() => console.log('D: queueMicrotask (microtask)'));

console.log('B: sync - end');

// الترتيب: A, B, C, D, E
// 1) كل الكود الـ sync بيخلص أول (Call Stack)
// 2) بعدين كل الـ microtasks (Promises) لآخرها
// 3) بعدين الـ Event Loop بياخد أول macrotask (Timer)

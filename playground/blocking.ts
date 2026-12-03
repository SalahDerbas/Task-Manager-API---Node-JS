// شغّلها: npm run demo:blocking  — بعدين جرّب الـ curl commands من الشرح
import { createServer } from 'node:http';

// CPU-bound: بيحجز الـ Thread الوحيد وما بيخلي الـ Event Loop يتنفس
function blockFor(ms: number): void {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // busy loop
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

createServer(async (req, res) => {
  if (req.url === '/slow-blocking') {
    blockFor(5000); // ❌ السيرفر كله واقف 5 ثواني
    res.end('slow-blocking done\n');
    return;
  }

  if (req.url === '/slow-async') {
    await sleep(5000); // ✅ الـ request هاد بيستنى، بس الـ Event Loop فاضي لغيره
    res.end('slow-async done\n');
    return;
  }

  res.end(`fast at ${new Date().toISOString()}\n`);
}).listen(4000, () => console.log('Blocking demo on http://localhost:4000'));

import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpError, sendJson, type Handler } from './lib/http.ts';
import { createTask, deleteTask, getTask, listTasks } from './tasks/task.handlers.ts';

interface Route {
  method: string;
  pattern: RegExp;
  handler: Handler;
}

// هاد هو routes/api.php تبعنا، بس يدوي. Express رح يعمل كل هاد عنا بالمرحلة 2
const routes: Route[] = [
  {
    method: 'GET',
    pattern: /^\/health$/,
    handler: async (_req, res) => {
      sendJson(res, 200, { status: 'ok', uptime: process.uptime(), pid: process.pid });
    },
  },
  { method: 'GET', pattern: /^\/api\/tasks$/, handler: listTasks },
  { method: 'POST', pattern: /^\/api\/tasks$/, handler: createTask },
  { method: 'GET', pattern: /^\/api\/tasks\/(?<id>[^/]+)$/, handler: getTask },
  { method: 'DELETE', pattern: /^\/api\/tasks\/(?<id>[^/]+)$/, handler: deleteTask },
];

function handleError(err: unknown, res: ServerResponse): void {
  if (res.headersSent) {
    res.destroy();
    return;
  }

  if (err instanceof HttpError) {
    sendJson(res, err.status, { success: false, error: { message: err.message } });
    return;
  }

  console.error('Unexpected error:', err);
  sendJson(res, 500, { success: false, error: { message: 'Internal Server Error' } });
}

// هاد الـ "Kernel": كل request بيمرق من هون
export async function app(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const startedAt = performance.now();
  res.on('finish', () => {
    const ms = (performance.now() - startedAt).toFixed(1);
    console.log(`${req.method} ${req.url} -> ${res.statusCode} (${ms}ms)`);
  });

  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const pathMatches = routes.filter((route) => route.pattern.test(url.pathname));

    if (pathMatches.length === 0) {
      throw new HttpError(404, `Route ${url.pathname} not found`);
    }

    const route = pathMatches.find((r) => r.method === req.method);
    if (!route) {
      res.setHeader('Allow', pathMatches.map((r) => r.method).join(', '));
      throw new HttpError(405, `Method ${req.method} not allowed`);
    }

    const params = url.pathname.match(route.pattern)?.groups ?? {};
    await route.handler(req, res, params);
  } catch (err) {
    handleError(err, res);
  }
}

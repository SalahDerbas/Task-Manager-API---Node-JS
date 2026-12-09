import { env } from '../../config/env.ts';
import type { MailMessage } from '../../lib/mailer.ts';

// ≈ Mailables + Blade views (resources/views/emails)
// كل إيميل إله نسخة نصية (text) ونسخة HTML: بعض برامج الإيميل بتعرض النص بس

// أي نص جاي من المستخدم (اسم، عنوان مهمة) لازم ينعمله escape قبل ما يدخل الـ HTML
// ≈ {{ $name }} بـ Blade بتعمل هالشي لحالها، هون لازم نعمله بإيدنا
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#f4f5f7;padding:24px">
<div style="max-width:520px;margin:auto;background:#fff;border-radius:8px;padding:24px">
<h2 style="margin-top:0">${title}</h2>${body}
<p style="color:#888;font-size:12px;margin-top:24px">Task Manager API</p></div></body></html>`;
}

export function welcomeEmail(user: { name: string; email: string }): MailMessage {
  const name = escapeHtml(user.name);
  return {
    to: user.email,
    subject: 'Welcome to Task Manager',
    text: `Hi ${user.name},\n\nYour account is ready. Start by creating your first task.\n\nTask Manager`,
    html: layout(`Welcome, ${name}!`, '<p>Your account is ready. Start by creating your first task.</p>'),
  };
}

export function taskReminderEmail(
  user: { name: string; email: string },
  task: { id: number; title: string; dueDate: Date },
): MailMessage {
  const due = task.dueDate.toUTCString();
  const title = escapeHtml(task.title);
  return {
    to: user.email,
    subject: `Reminder: "${task.title}" is due soon`,
    text: `Hi ${user.name},\n\nYour task "${task.title}" is due on ${due}.\n\n${env.appUrl}/api/tasks/${task.id}\n\nTask Manager`,
    html: layout(
      'Your task is due soon',
      `<p>Hi ${escapeHtml(user.name)},</p><p><strong>${title}</strong> is due on <strong>${due}</strong>.</p>`,
    ),
  };
}

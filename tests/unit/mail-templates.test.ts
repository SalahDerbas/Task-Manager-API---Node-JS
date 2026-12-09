import { describe, expect, it } from 'vitest';
import { taskReminderEmail, welcomeEmail } from '../../src/modules/mail/mail.templates.ts';

describe('email templates', () => {
  it('addresses the welcome email to the user', () => {
    const mail = welcomeEmail({ name: 'Salah', email: 'salah@example.com' });
    expect(mail.to).toBe('salah@example.com');
    expect(mail.subject).toBe('Welcome to Task Manager');
    expect(mail.text).toContain('Hi Salah');
  });

  // ≈ {{ $name }} بـ Blade: أي نص من المستخدم لازم ينعمله escape بالـ HTML
  it('escapes HTML in names and task titles', () => {
    const mail = taskReminderEmail(
      { name: '<script>alert(1)</script>', email: 'x@example.com' },
      { id: 1, title: '<b>Pay rent</b>', dueDate: new Date('2026-12-31T18:00:00Z') },
    );
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;');
    expect(mail.html).toContain('&lt;b&gt;Pay rent&lt;/b&gt;');
  });
});

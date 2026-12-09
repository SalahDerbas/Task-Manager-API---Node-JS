import nodemailer from 'nodemailer';
import { env } from '../config/env.ts';

// ≈ Mail facade + config/mail.php
// بالتطوير بيبعت لـ Mailpit (ما في إيميلات حقيقية بتطلع). بالـ production منحط بيانات SMTP حقيقية بالـ .env
export const mailer = nodemailer.createTransport({
  host: env.mail.host,
  port: env.mail.port,
  secure: env.mail.port === 465, // 465 = TLS من الأول، غيرها = STARTTLS أو بدون (Mailpit)
  ...(env.mail.user && { auth: { user: env.mail.user, pass: env.mail.password } }),
});

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export async function sendMail(message: MailMessage): Promise<string> {
  const info = await mailer.sendMail({ from: env.mail.from, ...message });
  return info.messageId;
}

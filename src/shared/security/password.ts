import { hash, verify } from '@node-rs/argon2';

// ≈ Hash::make() و Hash::check() بـ Laravel
// Argon2id بالإعدادات الافتراضية (m=19456, t=2, p=1) = الحد الأدنى اللي بتنصح فيه OWASP
// الناتج بصيغة PHC: $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
// نفس الصيغة اللي بيطلّعها password_hash($pw, PASSWORD_ARGON2ID) بـ PHP
// البديل بدون أي مكتبة: crypto.argon2 المدمجة بـ Node من النسخة 24.7، وبتغيّر هالملف بس

export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false; // hash تالف أو بصيغة غلط
  }
}

// hash وهمي منستخدمه لما يكون الإيميل مش موجود، مشان وقت الرد يكون نفسه
// بدونه: "إيميل غلط" بيرجع بـ 1ms و "كلمة سر غلط" بـ 50ms، فالمهاجم بيعرف مين عنده حساب (Timing attack)
const dummyHash = hash('dummy-password-for-timing');

export async function verifyAgainstDummy(password: string): Promise<false> {
  await verifyPassword(await dummyHash, password);
  return false;
}

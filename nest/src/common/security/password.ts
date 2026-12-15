import { hash, verify } from '@node-rs/argon2';

// نفس الملف تبع نسخة Express: ≈ Hash::make() و Hash::check()
// ما في سبب يكون class أو provider: دوال بسيطة ما إلها state
export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

// منقارن مع hash وهمي لما الإيميل مش موجود، مشان وقت الرد يكون نفسه (Timing attack)
const dummyHash = hash('dummy-password-for-timing');

export async function verifyAgainstDummy(password: string): Promise<false> {
  await verifyPassword(await dummyHash, password);
  return false;
}

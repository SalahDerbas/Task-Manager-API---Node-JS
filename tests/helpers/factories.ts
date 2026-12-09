import type { Role, TaskPriority, TaskStatus } from '../../src/generated/prisma/client.ts';
import { prisma } from '../../src/lib/prisma.ts';
import { hashPassword } from '../../src/shared/security/password.ts';
import { signAccessToken } from '../../src/shared/security/tokens.ts';

// ≈ Model Factories بـ Laravel: User::factory()->create(['role' => 'admin'])
// كل factory بيعمل سجل حقيقي بالـ DB بقيم افتراضية، وفيك تغيّر اللي بدك ياه

let counter = 0;
const next = () => ++counter;

export const PASSWORD = 'Passw0rd1';
// منحسب الـ hash مرة وحدة: Argon2 بطيء بقصد (أمان)، وما بدنا نستنى بكل factory
const passwordHash = hashPassword(PASSWORD);

export async function createUser(overrides: { name?: string; email?: string; role?: Role } = {}) {
  const n = next();
  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? `User ${n}`,
      email: overrides.email ?? `user${n}@example.com`,
      role: overrides.role ?? 'user',
      passwordHash: await passwordHash,
    },
  });
  // ≈ actingAs($user) بـ Laravel: منعمل توكن مباشرة بدل ما نعمل login بكل test
  const token = await signAccessToken({ userId: user.id, role: user.role });
  return { user, token };
}

export function createCategory(overrides: { name?: string; color?: string } = {}) {
  return prisma.category.create({ data: { name: overrides.name ?? `Category ${next()}`, color: overrides.color } });
}

export function createTask(
  userId: number,
  overrides: {
    title?: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueDate?: Date | null;
    categoryIds?: number[];
  } = {},
) {
  const { categoryIds, ...data } = overrides;
  return prisma.task.create({
    data: {
      title: `Task ${next()}`,
      ...data,
      userId,
      ...(categoryIds && { categories: { connect: categoryIds.map((id) => ({ id })) } }),
    },
  });
}

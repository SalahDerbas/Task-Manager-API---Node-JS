// ≈ database/seeders/DatabaseSeeder.php
// تشغيل: npm run db:seed  (وبيشتغل لحاله بعد npm run db:reset)
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { hashPassword } from '../src/shared/security/password.ts';

try {
  process.loadEnvFile();
} catch {
  // المتغيرات جاية من البيئة
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// ⚠️ حسابات تجريبية للتطوير بس
const DEMO_USERS = [
  { name: 'Admin', email: 'admin@example.com', password: 'Admin12345', role: 'admin' as const },
  { name: 'Salah', email: 'user@example.com', password: 'User12345', role: 'user' as const },
];

async function main(): Promise<void> {
  // الـ hashing بطيء عن قصد، فمنعمله قبل الـ transaction مشان ما تطوّل
  const users = await Promise.all(
    DEMO_USERS.map(async ({ password, ...user }) => ({ ...user, passwordHash: await hashPassword(password) })),
  );

  // كل الـ seed بـ transaction وحدة: يا بينجح كله، يا ما بيتغير شي
  await prisma.$transaction(async (tx) => {
    // نبلّش من الصفر (≈ migrate:fresh --seed)
    await tx.refreshToken.deleteMany();
    await tx.task.deleteMany();
    await tx.category.deleteMany();
    await tx.user.deleteMany();

    const [admin, salah] = await Promise.all(users.map((data) => tx.user.create({ data })));
    if (!admin || !salah) throw new Error('Failed to create demo users');

    const [work, learning, personal] = await Promise.all([
      tx.category.create({ data: { name: 'Work', color: '#3b82f6' } }),
      tx.category.create({ data: { name: 'Learning', color: '#22c55e' } }),
      tx.category.create({ data: { name: 'Personal', color: '#f59e0b' } }),
    ]);

    const tasks = [
      {
        title: 'Finish Stage 5: authentication and security',
        description: 'JWT, refresh tokens, roles, helmet, CORS and rate limiting',
        status: 'in_progress' as const,
        priority: 'high' as const,
        userId: salah.id,
        categoryIds: [learning.id, work.id],
      },
      {
        title: 'Write the LinkedIn post about Prisma',
        status: 'done' as const,
        priority: 'medium' as const,
        userId: salah.id,
        categoryIds: [personal.id],
      },
      {
        title: 'Review the team roadmap',
        status: 'todo' as const,
        priority: 'low' as const,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        userId: admin.id,
        categoryIds: [work.id],
      },
    ];

    // 20 مهمة إضافية لـ Salah مشان نجرّب الـ pagination والبحث والترتيب
    const statuses = ['todo', 'in_progress', 'done'] as const;
    const priorities = ['low', 'medium', 'high'] as const;
    const topics = ['Report', 'Meeting', 'Bug fix', 'Code review', 'Deploy'];
    for (let i = 1; i <= 20; i++) {
      tasks.push({
        title: `${topics[i % topics.length]} #${i}`,
        status: statuses[i % statuses.length] ?? 'todo',
        priority: priorities[i % priorities.length] ?? 'medium',
        dueDate: new Date(Date.now() + i * 24 * 60 * 60 * 1000),
        userId: salah.id,
        categoryIds: [i % 2 === 0 ? work.id : learning.id],
      });
    }

    for (const { categoryIds, ...task } of tasks) {
      await tx.task.create({
        data: { ...task, categories: { connect: categoryIds.map((id) => ({ id })) } },
      });
    }
  });

  const [userCount, taskCount, categoryCount] = await Promise.all([
    prisma.user.count(),
    prisma.task.count(),
    prisma.category.count(),
  ]);
  console.log(`Seeded ${userCount} users, ${categoryCount} categories and ${taskCount} tasks.`);
  console.log('Demo logins: admin@example.com / Admin12345, user@example.com / User12345');
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}

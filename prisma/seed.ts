// ≈ database/seeders/DatabaseSeeder.php
// تشغيل: npm run db:seed  (وبيشتغل لحاله بعد npm run db:reset)
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';

try {
  process.loadEnvFile();
} catch {
  // المتغيرات جاية من البيئة
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main(): Promise<void> {
  // كل الـ seed بـ transaction وحدة: يا بينجح كله، يا ما بيتغير شي
  await prisma.$transaction(async (tx) => {
    // نبلّش من الصفر (≈ migrate:fresh --seed)
    await tx.task.deleteMany();
    await tx.category.deleteMany();

    const [work, learning, personal] = await Promise.all([
      tx.category.create({ data: { name: 'Work', color: '#3b82f6' } }),
      tx.category.create({ data: { name: 'Learning', color: '#22c55e' } }),
      tx.category.create({ data: { name: 'Personal', color: '#f59e0b' } }),
    ]);

    const tasks = [
      {
        title: 'Finish Stage 3: Prisma + PostgreSQL',
        description: 'Schema, migrations, relations, seeding and transactions',
        status: 'in_progress' as const,
        priority: 'high' as const,
        categoryIds: [learning.id, work.id],
      },
      {
        title: 'Write the LinkedIn post about Express',
        status: 'done' as const,
        priority: 'medium' as const,
        categoryIds: [personal.id],
      },
      {
        title: 'Read about Prisma transactions',
        status: 'todo' as const,
        priority: 'low' as const,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        categoryIds: [learning.id],
      },
    ];

    for (const { categoryIds, ...task } of tasks) {
      await tx.task.create({
        data: { ...task, categories: { connect: categoryIds.map((id) => ({ id })) } },
      });
    }
  });

  const [taskCount, categoryCount] = await Promise.all([prisma.task.count(), prisma.category.count()]);
  console.log(`Seeded ${categoryCount} categories and ${taskCount} tasks.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}

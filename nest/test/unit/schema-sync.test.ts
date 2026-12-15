import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// نسخة Nest بتستعمل نفس جداول نسخة Express، فـ prisma/schema.prisma هون لازم يكون نسخة طبق الأصل
// إذا عدّلت الـ schema تبع Express ونسيت تنسخه لهون، هالاختبار بيفشل وبيذكّرك
describe('prisma schema', () => {
  it('matches the Express project schema', () => {
    const nest = readFileSync(new URL('../../prisma/schema.prisma', import.meta.url), 'utf8');
    const express = readFileSync(new URL('../../../prisma/schema.prisma', import.meta.url), 'utf8');
    expect(nest).toBe(express);
  });
});

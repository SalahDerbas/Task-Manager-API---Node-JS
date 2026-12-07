import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../config/env.ts';

// ≈ Storage::disk('local') بـ Laravel: كل التعامل مع القرص بمكان واحد
// لاحقاً إذا بدنا S3، منغيّر هالملف بس وباقي الكود ما بيعرف

// avatars = عامة (بتنعرض بـ <img>)، attachments = خاصة (بتنزل بس لصاحب المهمة)
export type Folder = 'avatars' | 'attachments';

export function folderPath(folder: Folder): string {
  return path.join(env.uploadsDir, folder);
}

// ≈ $file->store('avatars'): اسم عشوائي جديد دايماً
// ⚠️ ما منستخدم اسم الملف اللي بعته المستخدم على القرص أبداً:
// ممكن يكون "../../.env" أو يتكرر مع ملف تاني
export async function saveFile(folder: Folder, buffer: Buffer, extension: string): Promise<string> {
  const dir = folderPath(folder);
  await mkdir(dir, { recursive: true });
  const storedName = `${randomUUID()}.${extension}`;
  await writeFile(path.join(dir, storedName), buffer);
  return storedName;
}

// ≈ Storage::delete(): force = ما في مشكلة إذا الملف مش موجود
export async function deleteFile(folder: Folder, storedName: string): Promise<void> {
  // path.basename بيشيل أي "../" احتياطاً
  await rm(path.join(folderPath(folder), path.basename(storedName)), { force: true });
}

export async function deleteFiles(folder: Folder, storedNames: string[]): Promise<void> {
  await Promise.all(storedNames.map((name) => deleteFile(folder, name)));
}

export function filePath(folder: Folder, storedName: string): string {
  return path.join(folderPath(folder), path.basename(storedName));
}

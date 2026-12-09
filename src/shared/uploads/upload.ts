import type { Request } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import multer from 'multer';
import { AppError } from '../errors/app-error.ts';

// multer = الـ middleware اللي بيقرأ multipart/form-data (≈ $request->file('avatar') بـ Laravel)
// express.json() ما بيفهم الملفات، فلازم multer للـ routes اللي فيها رفع

// memoryStorage: الملف بيضل بالـ RAM (Buffer) لحتى نتحقق منه، وبعدين منكتبه على القرص بإيدنا
// هيك ما بينكتب أي ملف على القرص قبل ما نتأكد إنه مسموح
export function singleFile(field: string, maxBytes: number) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 5 }, // ≈ 'max:2048' بالـ validation
    defParamCharset: 'utf8', // مشان الأسماء العربية ما تطلع رموز غريبة
  }).single(field);
}

export interface AllowedType {
  mime: string;
  ext: string;
}

export const IMAGE_TYPES: AllowedType[] = [
  { mime: 'image/jpeg', ext: 'jpg' },
  { mime: 'image/png', ext: 'png' },
  { mime: 'image/webp', ext: 'webp' },
];

export const DOCUMENT_TYPES: AllowedType[] = [...IMAGE_TYPES, { mime: 'application/pdf', ext: 'pdf' }];

export interface ValidFile {
  buffer: Buffer;
  originalName: string;
  mime: string;
  ext: string;
  size: number;
}

// ≈ 'required|file|mimes:jpg,png,webp'
// ⚠️ ما منصدّق الـ Content-Type ولا الامتداد اللي بعتهم المستخدم (بيقدر يسمّي أي ملف photo.png)
// منقرأ أول bytes من الملف نفسه (magic bytes) ومنعرف نوعه الحقيقي
export async function validateFile(req: Request, field: string, allowed: AllowedType[]): Promise<ValidFile> {
  const file = req.file;
  if (!file) {
    throw AppError.unprocessable('Validation failed', { [field]: `${field} is required (multipart/form-data)` });
  }

  const detected = await fileTypeFromBuffer(file.buffer);
  const match = allowed.find((type) => type.mime === detected?.mime);
  if (!match) {
    throw AppError.unsupportedMediaType('Unsupported file type', {
      [field]: `Allowed types: ${allowed.map((type) => type.ext).join(', ')}`,
    });
  }

  return {
    buffer: file.buffer,
    originalName: cleanFileName(file.originalname, match.ext),
    mime: match.mime,
    ext: match.ext,
    size: file.size,
  };
}

// الاسم الأصلي منخزّنه بس للعرض وللتحميل، فمنشيل منه أي شي ممكن يعمل مشكلة
function cleanFileName(name: string, ext: string): string {
  const cleaned = name
    .replace(/[\\/]/g, '_') // ما في مسارات
    // biome-ignore lint/suspicious/noControlCharactersInRegex: هون قاصدين نلاقي الـ control characters مشان نشيلها
    .replace(/[\u0000-\u001f\u007f"]/g, '') // ما في control characters ولا "
    .trim()
    .slice(0, 200);
  return cleaned || `file.${ext}`;
}

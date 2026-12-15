import { SetMetadata } from '@nestjs/common';

// بنسخة Nest الحماية عكس Express: كل الـ routes محمية افتراضياً (الـ JwtAuthGuard عالمي)
// واللي بدها تكون مفتوحة منعلّمها بـ @Public()، متل /auth/login و /health
// هيك إذا نسيت تحمي route جديد، بيطلع محمي، مش مفتوح للكل (أأمن)
export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

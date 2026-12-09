import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './openapi.ts';

// /docs            ← واجهة Swagger UI (بتجرّب الـ API من المتصفح، متل Postman)
// /docs/openapi.json ← الملف نفسه: فيك تعمله Import بـ Postman أو تولّد منه client للـ frontend
export const docsRoutes = Router();

docsRoutes.get('/openapi.json', (_req, res) => {
  res.json(openApiDocument);
});
docsRoutes.use(
  '/',
  swaggerUi.serve,
  swaggerUi.setup(openApiDocument, {
    customSiteTitle: 'Task Manager API docs',
    swaggerOptions: { persistAuthorization: true }, // التوكن بيضل محفوظ لو عملت refresh للصفحة
  }),
);

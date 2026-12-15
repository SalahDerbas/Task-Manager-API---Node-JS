import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';

// @nestjs/swagger بيقرا الـ DTO classes لحاله. نحنا عم نستعمل Zod، فمنحوّل الـ schema لـ JSON Schema بإيدنا
// (نفس الشي اللي عملناه بنسخة Express بـ docs/openapi.ts، بس هون مكتوب فوق كل method)
export const apiBody = (schema: z.ZodType) =>
  ApiBody({ schema: z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' }) as object });

// كل حقل بالـ query schema بيصير ?param بالتوثيق
export function apiQuery(schema: z.ZodObject): MethodDecorator {
  const json = z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' }) as {
    properties?: Record<string, object>;
  };
  const decorators = Object.entries(json.properties ?? {}).map(([name, property]) =>
    ApiQuery({ name, required: false, schema: property }),
  );
  return (target, key, descriptor) => {
    for (const decorate of decorators) decorate(target, key, descriptor);
  };
}

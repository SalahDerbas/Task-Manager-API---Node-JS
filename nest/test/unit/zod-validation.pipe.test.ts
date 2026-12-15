import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ValidationException } from '../../src/common/errors/validation.exception.ts';
import { IdParam, ZodValidationPipe } from '../../src/common/pipes/zod-validation.pipe.ts';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(z.object({ title: z.string().trim().min(3, 'too short') }));

  it('returns the cleaned value', () => {
    expect(pipe.transform({ title: '  Plan  ', extra: 1 }, { type: 'body' })).toEqual({ title: 'Plan' });
  });

  it('throws a 422 with one message per field', () => {
    const error = (() => {
      try {
        pipe.transform({ title: 'x' }, { type: 'body' });
      } catch (e) {
        return e as ValidationException;
      }
    })();

    expect(error).toBeInstanceOf(ValidationException);
    expect(error?.getStatus()).toBe(422);
    expect(error?.details).toEqual({ title: 'too short' });
  });

  it('turns ":id" into a number, and names the field when it is not one', () => {
    expect(IdParam.transform('42', { type: 'param', data: 'id' })).toBe(42);
    expect(() => IdParam.transform('abc', { type: 'param', data: 'id' })).toThrow(ValidationException);
  });
});

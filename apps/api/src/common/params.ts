import type { Request } from 'express';
import { BadRequestError } from './errors';

export function getRouteParam(req: Request, key: string): string {
  const value = req.params[key];
  if (Array.isArray(value)) {
    const first = value[0];
    if (!first) throw new BadRequestError(`Missing route parameter: ${key}`);
    return first;
  }
  if (!value) {
    throw new BadRequestError(`Missing route parameter: ${key}`);
  }
  return value;
}

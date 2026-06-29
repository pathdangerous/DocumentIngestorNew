import type { Request, Response, NextFunction, RequestHandler } from "express";
import type { ZodType } from "zod";

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}

export function parseBody<S extends ZodType>(schema: S, req: Request, res: Response): S["_output"] | null {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    res.status(422).json({ error: "Validation failed", details: result.error.issues });
    return null;
  }
  return result.data;
}

export function parseQuery<S extends ZodType>(schema: S, req: Request, res: Response): S["_output"] | null {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    res.status(422).json({ error: "Invalid query parameters", details: result.error.issues });
    return null;
  }
  return result.data;
}

export function getParam(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total, page, pageSize };
}

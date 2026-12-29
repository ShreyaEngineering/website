import type {
  Request,
  Response,
  NextFunction,
} from "express";

export const notFound = (
  req: Request,
  res: Response
) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found.`,
  });
};

export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  console.error(error);
  const statusCode = Number(
  (error as Error & { statusCode?: number }).statusCode
);

if (
  Number.isInteger(statusCode) &&
  statusCode >= 400 &&
  statusCode < 500
) {
  res.status(statusCode).json({
    success: false,
    message: error.message,
  });
  return;
}
  if (res.headersSent) {
    next(error);
    return;
  }

  res.status(500).json({
    success: false,
    message: "Internal server error.",
  });
};


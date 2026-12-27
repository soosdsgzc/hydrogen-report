export type AppError = {
  code: string;
  message: string;
  userMessage: string;
  retryable: boolean;
};

export function makeAppError(code: string, message: string, retryable = false): AppError {
  return { code, message, userMessage: message, retryable };
}

export function isAppError(error: unknown): error is AppError {
  return typeof error === "object" && error !== null &&
    "userMessage" in error && typeof error.userMessage === "string" && "code" in error;
}

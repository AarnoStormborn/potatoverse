export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message);
  }
}
export const notFound = (what: string) => new ApiError(404, `${what} not found`);
export const invalid = (field: string, message: string) =>
  new ApiError(400, "Validation failed", [{ field, message }]);

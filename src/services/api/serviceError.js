export class ServiceError extends Error {
  constructor(code = 'unexpected', { status = 0, fields = {}, details = null } = {}) {
    super(code);
    this.name = 'ServiceError';
    this.code = code;
    this.status = status;
    this.fields = fields;
    // Extra values the API sent with the refusal (a count, for instance) so the
    // message can name the exact reason instead of a generic line.
    this.details = details;
  }
}

export function normalizeServiceError(error) {
  if (error instanceof ServiceError) return error;
  if (error?.code) return new ServiceError(error.code, {
    fields: error.fields || error.fieldErrors,
    details: error.details ?? null,
  });
  return new ServiceError(error?.name === 'AbortError' ? 'cancelled' : 'network');
}

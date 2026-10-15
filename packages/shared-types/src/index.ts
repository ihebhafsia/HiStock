/** UUIDs remain strings at transport boundaries. Validation belongs at input boundaries. */
export type EntityId = string;

/** ISO-8601 UTC instant, for example 2026-10-12T08:30:00.000Z. */
export type UtcInstant = string;

export interface ApiErrorResponse {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: readonly string[];
  };
  readonly meta: {
    readonly requestId: string;
    readonly timestamp: UtcInstant;
    readonly path: string;
  };
}

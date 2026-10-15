export type DependencyHealth = 'up' | 'down';

export interface HealthResponse {
  readonly status: 'ok';
  readonly service: 'histock-api';
  readonly version: '1';
  readonly timestamp: string;
  readonly dependencies: {
    readonly database: DependencyHealth;
    readonly redis: DependencyHealth;
  };
}

export interface LivenessResponse {
  readonly status: 'ok';
  readonly service: 'histock-api';
  readonly timestamp: string;
}

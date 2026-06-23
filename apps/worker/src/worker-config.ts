import type { WorkerConfig } from '@job-matcher/config';

export const WORKER_CONFIG = Symbol('WORKER_CONFIG');

export type WorkerRuntimeConfig = WorkerConfig;

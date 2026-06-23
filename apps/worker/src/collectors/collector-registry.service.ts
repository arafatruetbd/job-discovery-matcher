import type { JobCollector, JobSourceType } from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';
import { GreenhouseCollector } from './greenhouse/greenhouse.collector.js';
import { LeverCollector } from './lever/lever.collector.js';

@Injectable()
export class CollectorRegistryService {
  private readonly collectors: Map<JobSourceType, JobCollector>;

  constructor(greenhouseCollector: GreenhouseCollector, leverCollector: LeverCollector) {
    this.collectors = new Map<JobSourceType, JobCollector>([
      [greenhouseCollector.type, greenhouseCollector],
      [leverCollector.type, leverCollector],
    ]);
  }

  get(type: JobSourceType): JobCollector | null {
    return this.collectors.get(type) ?? null;
  }
}

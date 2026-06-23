import { loadSharedConfig } from '@job-matcher/config';
import { ConsoleLogger, Injectable, type LoggerService } from '@nestjs/common';

@Injectable()
export class StructuredLogger extends ConsoleLogger implements LoggerService {
  private readonly format: 'json' | 'pretty';

  constructor(context?: string) {
    super(context || 'WORKER');
    const sharedConfig = loadSharedConfig();
    this.format = sharedConfig.LOG_FORMAT;
  }

  log(message: any, ...optionalParams: any[]) {
    this.printLog('log', message, optionalParams);
  }

  error(message: any, ...optionalParams: any[]) {
    this.printLog('error', message, optionalParams);
  }

  warn(message: any, ...optionalParams: any[]) {
    this.printLog('warn', message, optionalParams);
  }

  debug(message: any, ...optionalParams: any[]) {
    this.printLog('debug', message, optionalParams);
  }

  verbose(message: any, ...optionalParams: any[]) {
    this.printLog('verbose', message, optionalParams);
  }

  private printLog(level: string, message: any, optionalParams: any[]) {
    let context = this.context;
    let trace: string | undefined;
    let extraFields: Record<string, any> = {};

    if (optionalParams.length > 0) {
      const lastParam = optionalParams[optionalParams.length - 1];
      if (typeof lastParam === 'string') {
        context = lastParam;
      } else if (typeof lastParam === 'object' && lastParam !== null) {
        extraFields = lastParam;
        if (
          optionalParams.length > 1 &&
          typeof optionalParams[optionalParams.length - 2] === 'string'
        ) {
          context = optionalParams[optionalParams.length - 2];
        }
      }
    }

    if (level === 'error' && optionalParams.length > 0 && typeof optionalParams[0] === 'string') {
      trace = optionalParams[0];
    }

    if (this.format === 'json') {
      const logObject: Record<string, any> = {
        timestamp: new Date().toISOString(),
        level: level.toUpperCase(),
        service: context,
        event:
          typeof message === 'string' ? message : message?.event || message?.message || 'log_event',
        ...extraFields,
      };

      if (typeof message === 'object' && message !== null) {
        Object.assign(logObject, message);
      }

      if (trace) {
        logObject['trace'] = trace;
      }

      console.log(JSON.stringify(logObject));
    } else {
      if (level === 'error') {
        super.error(message, ...optionalParams);
      } else if (level === 'warn') {
        super.warn(message, ...optionalParams);
      } else if (level === 'debug') {
        super.debug(message, ...optionalParams);
      } else {
        super.log(message, ...optionalParams);
      }
      if (Object.keys(extraFields).length > 0) {
        console.log('  Fields:', JSON.stringify(extraFields, null, 2));
      }
    }
  }
}

import { Injectable, LoggerService } from '@nestjs/common';

const SENSITIVE_KEYS = new Set([
  'password',
  'confirmpassword',
  'currentpassword',
  'newpassword',
  'passwordhash',
  'otp',
  'code',
  'codehash',
  'token',
  'accesstoken',
  'refreshtoken',
  'refreshtokenhash',
  'challengetoken',
  'challengehash',
  'authorization',
  'cookie',
  'set-cookie',
  'secret',
  'apikey',
  'resendapikey',
  'resend_api_key',
  'csrftoken',
  'x-csrf-token',
]);

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveData(val, depth + 1);
      }
    }
    return out;
  }

  return value;
}

@Injectable()
export class StructuredLoggerService implements LoggerService {
  private writeLog(
    level: 'log' | 'error' | 'warn' | 'debug' | 'verbose',
    message: unknown,
    context?: string,
    trace?: string,
  ): void {
    const payload: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      context: context || 'Application',
      message:
        typeof message === 'object' ? redactSensitiveData(message) : String(message),
    };

    if (trace && process.env.NODE_ENV !== 'production') {
      payload.trace = trace;
    }

    const line = JSON.stringify(payload);
    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  }

  log(message: unknown, context?: string): void {
    this.writeLog('log', message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.writeLog('error', message, context, trace);
  }

  warn(message: unknown, context?: string): void {
    this.writeLog('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    if (process.env.NODE_ENV !== 'production') {
      this.writeLog('debug', message, context);
    }
  }

  verbose(message: unknown, context?: string): void {
    if (process.env.NODE_ENV !== 'production') {
      this.writeLog('verbose', message, context);
    }
  }
}


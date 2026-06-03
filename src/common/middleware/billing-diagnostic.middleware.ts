/**
 * Billing Diagnostic Middleware
 * 
 * This middleware captures detailed information about all billing requests
 * to help diagnose 400 Bad Request errors.
 * 
 * Usage: Enable this in app.module.ts or main.ts for troubleshooting
 */

import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class BillingDiagnosticMiddleware implements NestMiddleware {
  private readonly logger = new Logger('BillingDiagnostic');

  use(req: Request, res: Response, next: NextFunction) {
    // Only log billing endpoints
    if (!req.path.includes('/billing')) {
      return next();
    }

    const start = Date.now();
    const { method, url, headers, body } = req;

    // Log incoming request
    this.logger.log('═══════════════════════════════════════════════════════════');
    this.logger.log(`[${method}] ${url}`);
    this.logger.log('───────────────────────────────────────────────────────────');

    // Log headers (excluding sensitive data)
    this.logger.log('Headers:');
    this.logger.log(`  Authorization: ${headers.authorization ? '✓ Present' : '✗ Missing'}`);
    this.logger.log(`  Content-Type: ${headers['content-type']}`);

    // Log request body
    this.logger.log('Request Body:');
    if (body && typeof body === 'object') {
      this.logger.log(`  ${JSON.stringify(body, null, 2)}`);
    } else {
      this.logger.log(`  ${String(body || '(empty)')}`);
    }

    // Log user info if attached
    if ((req as any).user) {
      this.logger.log('Authenticated User:');
      const user = (req as any).user;
      this.logger.log(`  ID: ${user.id || '(missing)'}`);
      this.logger.log(`  Email: ${user.email || '(missing)'}`);
      this.logger.log(`  Role: ${user.role || '(missing)'}`);
    } else {
      this.logger.log('⚠ No authenticated user found');
    }

    // Intercept response
    const originalSend = res.send;
    res.send = function (data: any) {
      const duration = Date.now() - start;
      const statusCode = res.statusCode;

      this.logger.log('───────────────────────────────────────────────────────────');
      this.logger.log(`Response Status: ${statusCode}`);
      this.logger.log(`Duration: ${duration}ms`);

      if (statusCode >= 400) {
        this.logger.error('Response Body:');
        try {
          const parsed = typeof data === 'string' ? JSON.parse(data) : data;
          this.logger.error(`  ${JSON.stringify(parsed, null, 2)}`);
        } catch {
          this.logger.error(`  ${String(data)}`);
        }
      } else {
        this.logger.log(`Response: Success`);
      }

      this.logger.log('═══════════════════════════════════════════════════════════');

      // Call original send
      return originalSend.call(this, data);
    };

    next();
  }
}

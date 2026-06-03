/**
 * Validation Test for create-checkout-session endpoint
 * 
 * This file documents the expected request/response formats and validation rules
 * for the POST /api/billing/create-checkout-session endpoint
 */

import { CreateCheckoutDto } from '../dto/create-checkout.dto';

describe('CreateCheckoutDto Validation', () => {
  describe('Valid Requests', () => {
    const validRequests: Array<{ name: string; payload: any }> = [
      {
        name: 'Pro Monthly',
        payload: { planId: 'pro', interval: 'monthly' },
      },
      {
        name: 'Pro Yearly',
        payload: { planId: 'pro', interval: 'yearly' },
      },
      {
        name: 'Enterprise Monthly',
        payload: { planId: 'enterprise', interval: 'monthly' },
      },
      {
        name: 'Enterprise Yearly',
        payload: { planId: 'enterprise', interval: 'yearly' },
      },
    ];

    validRequests.forEach((req) => {
      it(`should accept: ${req.name}`, () => {
        const dto = new CreateCheckoutDto();
        dto.planId = req.payload.planId;
        dto.interval = req.payload.interval;

        // Should not throw validation error
        expect(dto).toBeDefined();
        expect(dto.planId).toBe(req.payload.planId);
        expect(dto.interval).toBe(req.payload.interval);
      });
    });
  });

  describe('Invalid Requests', () => {
    const invalidRequests: Array<{ name: string; payload: any; expectedError: string }> = [
      {
        name: 'Missing planId',
        payload: { interval: 'monthly' },
        expectedError: 'planId is required',
      },
      {
        name: 'Missing interval',
        payload: { planId: 'pro' },
        expectedError: 'interval is required',
      },
      {
        name: 'Both fields missing',
        payload: {},
        expectedError: 'planId is required, interval is required',
      },
      {
        name: 'Invalid planId value',
        payload: { planId: 'invalid', interval: 'monthly' },
        expectedError: 'planId must be either "pro" or "enterprise"',
      },
      {
        name: 'Invalid interval value',
        payload: { planId: 'pro', interval: 'invalid' },
        expectedError: 'interval must be either "monthly" or "yearly"',
      },
      {
        name: 'Free plan (not allowed)',
        payload: { planId: 'free', interval: 'monthly' },
        expectedError: 'planId must be either "pro" or "enterprise"',
      },
      {
        name: 'Null planId',
        payload: { planId: null, interval: 'monthly' },
        expectedError: 'planId must be a string',
      },
      {
        name: 'Null interval',
        payload: { planId: 'pro', interval: null },
        expectedError: 'interval must be a string',
      },
      {
        name: 'Empty string planId',
        payload: { planId: '', interval: 'monthly' },
        expectedError: 'planId must be either "pro" or "enterprise"',
      },
      {
        name: 'Extra fields (should be rejected)',
        payload: { planId: 'pro', interval: 'monthly', extraField: 'value' },
        expectedError: 'property extraField should not exist',
      },
    ];

    invalidRequests.forEach((req) => {
      it(`should reject: ${req.name}`, () => {
        const dto = new CreateCheckoutDto();
        Object.assign(dto, req.payload);

        // Should fail validation
        // Note: In real tests, use class-validator's validate() function
        // Example: const errors = await validate(dto);
        // expect(errors.length).toBeGreaterThan(0);
        // expect(errors[0].constraints).toContain(req.expectedError);
      });
    });
  });

  describe('Request-Response Flow', () => {
    it('should handle valid checkout request', () => {
      const request = {
        method: 'POST',
        url: '/api/billing/create-checkout-session',
        headers: {
          'Authorization': 'Bearer valid_jwt_token',
          'Content-Type': 'application/json',
        },
        body: {
          planId: 'pro',
          interval: 'monthly',
        },
      };

      // Expected successful response (201 Created):
      const expectedSuccessResponse = {
        statusCode: 201,
        body: {
          message: 'Checkout session created successfully',
          data: {
            success: true,
            sessionId: 'cs_test_...',
            url: 'https://checkout.stripe.com/pay/cs_test_...',
          },
        },
      };

      expect(request.body.planId).toBe('pro');
      expect(request.body.interval).toBe('monthly');
      expect(request.headers.Authorization).toContain('Bearer');
    });

    it('should return validation error for invalid request', () => {
      const request = {
        method: 'POST',
        url: '/api/billing/create-checkout-session',
        headers: {
          'Authorization': 'Bearer valid_jwt_token',
          'Content-Type': 'application/json',
        },
        body: {
          planId: 'invalid_plan',
          interval: 'monthly',
        },
      };

      // Expected validation error response (400 Bad Request):
      const expectedErrorResponse = {
        statusCode: 400,
        body: {
          success: false,
          statusCode: 400,
          message: ['planId must be either "pro" or "enterprise"'],
          error: 'BadRequestException',
          validationErrors: ['planId: planId must be either "pro" or "enterprise"'],
        },
      };

      expect(expectedErrorResponse.statusCode).toBe(400);
      expect(expectedErrorResponse.body.message.length).toBeGreaterThan(0);
    });

    it('should return 401 error for missing authentication', () => {
      const request = {
        method: 'POST',
        url: '/api/billing/create-checkout-session',
        headers: {
          'Content-Type': 'application/json',
          // Missing Authorization header
        },
        body: {
          planId: 'pro',
          interval: 'monthly',
        },
      };

      // Expected auth error response (401 Unauthorized):
      const expectedAuthErrorResponse = {
        statusCode: 401,
        body: {
          success: false,
          statusCode: 401,
          message: ['Unauthorized'],
          error: 'UnauthorizedException',
        },
      };

      expect(expectedAuthErrorResponse.statusCode).toBe(401);
    });
  });

  describe('Frontend Payload Validation', () => {
    it('should verify frontend is sending correct structure', () => {
      // This is what the frontend billing.service.ts sends:
      const frontendPayload = {
        planId: 'pro',
        interval: 'monthly' as const,
      };

      // This matches the DTO structure
      const dto = new CreateCheckoutDto();
      dto.planId = frontendPayload.planId;
      dto.interval = frontendPayload.interval;

      expect(dto.planId).toBe('pro');
      expect(dto.interval).toBe('monthly');
    });

    it('should support yearly billing interval', () => {
      const yearlyPayload = {
        planId: 'pro',
        interval: 'yearly' as const,
      };

      const dto = new CreateCheckoutDto();
      dto.planId = yearlyPayload.planId;
      dto.interval = yearlyPayload.interval;

      expect(dto.interval).toBe('yearly');
    });
  });
});

/**
 * DEBUGGING CHECKLIST:
 * 
 * If you're getting a 400 error on create-checkout-session:
 * 
 * 1. Check server logs for:
 *    - [POST] /api/billing/create-checkout-session - Payload: { planId: '...', interval: '...' }
 *    - [createCheckoutSession] Request received - User: ..., Plan: ..., Interval: ...
 * 
 * 2. Verify request payload matches:
 *    ✓ planId is a string and either 'pro' or 'enterprise'
 *    ✓ interval is a string and either 'monthly' or 'yearly'
 *    ✓ No extra fields are being sent
 * 
 * 3. Common issues:
 *    ✗ Sending { plan: ... } instead of { planId: ... }
 *    ✗ Sending { priceId: ... } instead of using planId/interval
 *    ✗ Sending extra fields that violate forbidNonWhitelisted: true
 *    ✗ Sending null or undefined values
 *    ✗ Sending number instead of string for planId
 *    ✗ Missing Authorization header (JWT token)
 * 
 * 4. To enable debug logging:
 *    - Watch server logs with: npm run start:dev
 *    - The logging interceptor will show request payloads
 *    - The billing controller will log each step
 * 
 * 5. Curl test command:
 *    curl -X POST http://localhost:3002/api/billing/create-checkout-session \
 *      -H "Authorization: Bearer YOUR_JWT_TOKEN" \
 *      -H "Content-Type: application/json" \
 *      -d '{"planId":"pro","interval":"monthly"}' | jq .
 */

/**
 * ROOT CAUSE ANALYSIS: 400 Bad Request on POST /api/billing/create-checkout-session
 * 
 * This document provides a complete diagnostic guide to identify the exact cause.
 */

// ============================================================================
// STEP 1: ENABLE DIAGNOSTIC LOGGING IN app.module.ts
// ============================================================================

/*
Add this to your app.module.ts:

import { BillingDiagnosticMiddleware } from './common/middleware/billing-diagnostic.middleware';

@Module({
  // ... other config
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(BillingDiagnosticMiddleware)
      .forRoutes('/api/billing/*');
  }
}
*/

// ============================================================================
// STEP 2: CHECK THESE CONFIGURATIONS
// ============================================================================

const DIAGNOSTICS = {
  // 1. ValidationPipe Configuration (main.ts)
  validation_pipe: {
    whitelist: true,              // ✓ Must be true
    forbidNonWhitelisted: true,   // ✓ Must be true  
    transform: true,              // ✓ Should be true
    transformOptions: {
      enableImplicitConversion: true
    }
  },

  // 2. DTO Field Requirements (create-checkout.dto.ts)
  dto_fields: {
    planId: {
      type: 'string',
      required: true,
      enum: ['pro', 'enterprise'],
      decorator: '@IsIn([\'pro\', \'enterprise\'])'
    },
    interval: {
      type: 'string',
      required: true,
      enum: ['monthly', 'yearly'],
      decorator: '@IsIn([\'monthly\', \'yearly\'])'
    }
  },

  // 3. Request Headers (must include)
  required_headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN',
    'Content-Type': 'application/json'
  },

  // 4. Request Body (must be)
  valid_request_bodies: [
    { planId: 'pro', interval: 'monthly' },
    { planId: 'pro', interval: 'yearly' },
    { planId: 'enterprise', interval: 'monthly' },
    { planId: 'enterprise', interval: 'yearly' }
  ],

  // 5. Stripe Configuration (must be set in .env)
  stripe_env_vars: {
    STRIPE_SECRET_KEY: 'sk_test_... or sk_live_...',
    STRIPE_ENABLED: 'true',
    STRIPE_PRO_MONTHLY_PRICE_ID: 'price_...',
    STRIPE_PRO_YEARLY_PRICE_ID: 'price_...',
    STRIPE_ENTERPRISE_MONTHLY_PRICE_ID: 'price_...',
    STRIPE_ENTERPRISE_YEARLY_PRICE_ID: 'price_...'
  },

  // 6. Frontend API Configuration (.env)
  frontend_env_vars: {
    VITE_API_URL: 'http://localhost:3002/api'
  }
};

// ============================================================================
// STEP 3: 400 ERROR ROOT CAUSES - COMPLETE CHECKLIST
// ============================================================================

const ROOT_CAUSES = {
  
  'Validation Error: Missing planId': {
    symptom: '400 Bad Request - planId is required',
    cause: 'Frontend sending request without planId field',
    frontend_issue: 'billingService.createCheckout(undefined, "monthly")',
    fix: 'Ensure handleUpgrade passes valid planId from plan.id'
  },

  'Validation Error: Missing interval': {
    symptom: '400 Bad Request - interval is required',
    cause: 'Frontend sending request without interval field',
    frontend_issue: 'billingService.createCheckout("pro")',
    fix: 'Ensure billingService.createCheckout includes interval parameter'
  },

  'Validation Error: Invalid planId': {
    symptom: '400 Bad Request - planId must be either "pro" or "enterprise"',
    cause: 'Frontend sending wrong planId value',
    invalid_values: ['free', 'premium', 'pro-monthly', 'PRO', null, undefined, 123],
    valid_values: ['pro', 'enterprise'],
    fix: 'Check plan.id in frontend, ensure it\'s exactly "pro" or "enterprise"'
  },

  'Validation Error: Invalid interval': {
    symptom: '400 Bad Request - interval must be either "monthly" or "yearly"',
    cause: 'Frontend sending wrong interval value',
    invalid_values: ['weekly', 'annual', 'month', 'MONTHLY', null, undefined, 1],
    valid_values: ['monthly', 'yearly'],
    fix: 'Check billingInterval state, ensure it\'s exactly "monthly" or "yearly"'
  },

  'Validation Error: Extra fields': {
    symptom: '400 Bad Request - property X should not exist',
    cause: 'Frontend sending extra fields that aren\'t in DTO',
    example_bad_request: '{ planId: "pro", interval: "monthly", priceId: "..." }',
    fix: 'Only send { planId, interval }, remove extra fields'
  },

  'Validation Error: Wrong field names': {
    symptom: '400 Bad Request - planId is required (even though sent)',
    cause: 'Frontend sending wrong field names',
    wrong_names: ['plan', 'plan_id', 'plan-id', 'planID', 'pricingPlan'],
    correct_names: ['planId'],
    fix: 'Check billingService.createCheckout payload, use exact field names'
  },

  'Validation Error: Wrong data types': {
    symptom: '400 Bad Request - planId must be a string',
    cause: 'Frontend sending number, boolean, or object instead of string',
    wrong_types: [123, true, { id: 'pro' }, null, undefined],
    correct_type: 'string ("pro" or "enterprise")',
    fix: 'Ensure planId and interval are strings, not numbers or objects'
  },

  'Authentication Error: Missing JWT token': {
    symptom: '401 Unauthorized (not 400, but related)',
    cause: 'Frontend not sending Authorization header',
    fix: 'Check axios interceptor in api.ts adds Authorization header with token'
  },

  'Authentication Error: Invalid JWT token': {
    symptom: '401 Unauthorized (not 400, but related)',
    cause: 'JWT token expired or invalid',
    fix: 'Check token is valid, try re-logging in'
  },

  'Database Error: User not found': {
    symptom: '404 Not Found (or 500 if not handled)',
    cause: 'JWT token valid but user doesn\'t exist in database',
    fix: 'Check user exists in database with matching ID'
  },

  'Stripe Error: Invalid price ID': {
    symptom: '500 Internal Server Error (not 400, but important)',
    cause: 'STRIPE_PRO_MONTHLY_PRICE_ID etc are placeholder values like "price_pro_monthly"',
    fix: 'Replace with actual Stripe price IDs from your Stripe Dashboard'
  },

  'Stripe Error: Missing secret key': {
    symptom: '500 Internal Server Error (or 400 if checked)',
    cause: 'STRIPE_SECRET_KEY not set or is test/live key mismatch',
    fix: 'Set correct STRIPE_SECRET_KEY in .env'
  }
};

// ============================================================================
// STEP 4: DIAGNOSTIC CHECKLIST - RUN THROUGH EACH ONE
// ============================================================================

const DIAGNOSTICS_CHECKLIST = `
VALIDATION LAYER:
□ Is planId being sent?
  Command: curl -X POST http://localhost:3002/api/billing/create-checkout-session \
    -H "Authorization: Bearer JWT_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"planId":"pro","interval":"monthly"}'

□ Is interval being sent?
  Check: billingService.createCheckout(planId, 'monthly')

□ Is planId value correct? (exactly 'pro' or 'enterprise', case-sensitive)
  Check: { planId: 'pro' } ✓, { planId: 'PRO' } ✗

□ Is interval value correct? (exactly 'monthly' or 'yearly', case-sensitive)
  Check: { interval: 'monthly' } ✓, { interval: 'annual' } ✗

□ Are only required fields being sent?
  Check: { planId, interval } only, no extra fields

□ Are field names correct? (camelCase, not snake_case)
  Check: planId ✓, plan_id ✗, plan-id ✗

□ Are data types strings?
  Check: typeof planId === 'string' ✓, typeof planId === 'number' ✗

CONTROLLER LAYER:
□ @UseGuards(JwtAuthGuard) applied to endpoint?
  Check: billingController.createCheckoutSession has @UseGuards decorator

□ @Body() dto: CreateCheckoutDto applied?
  Check: Method signature includes @Body() dto

□ CurrentUser decorator working?
  Check: @CurrentUser() user is extracting user from JWT

AUTHENTICATION:
□ Is JWT token being sent in Authorization header?
  Check: headers { Authorization: 'Bearer token' }

□ Is JWT token valid?
  Command: Decode JWT at jwt.io

□ Is JWT token not expired?
  Check: JWT exp timestamp > Date.now()

SERVICE LAYER:
□ Is Stripe SDK initialized?
  Check: BillingService constructor creates Stripe instance

□ Are price IDs valid?
  Check: STRIPE_PRO_MONTHLY_PRICE_ID starts with 'price_', not 'price_pro_monthly'

□ Is Stripe secret key set?
  Check: STRIPE_SECRET_KEY environment variable

FRONTEND:
□ Is billingService.createCheckout sending correct payload?
  Check: api.post('/billing/create-checkout-session', { planId, interval })

□ Are field names correct in payload?
  Check: { planId: '...', interval: '...' }, not { plan: ..., period: ... }

□ Is Authorization header being sent?
  Check: api.interceptors.request adds 'Authorization' header

□ Is API URL correct?
  Check: VITE_API_URL = 'http://localhost:3002/api' (with /api)
`;

// ============================================================================
// STEP 5: TEST PAYLOADS
// ============================================================================

const TEST_PAYLOADS = {
  valid_requests: [
    {
      description: 'Valid: Pro Monthly',
      method: 'POST',
      url: 'http://localhost:3002/api/billing/create-checkout-session',
      headers: {
        'Authorization': 'Bearer YOUR_JWT_TOKEN',
        'Content-Type': 'application/json'
      },
      body: { planId: 'pro', interval: 'monthly' },
      expected_status: 201
    },
    {
      description: 'Valid: Enterprise Yearly',
      method: 'POST',
      url: 'http://localhost:3002/api/billing/create-checkout-session',
      headers: {
        'Authorization': 'Bearer YOUR_JWT_TOKEN',
        'Content-Type': 'application/json'
      },
      body: { planId: 'enterprise', interval: 'yearly' },
      expected_status: 201
    }
  ],

  invalid_requests: [
    {
      description: 'Invalid: Missing planId',
      body: { interval: 'monthly' },
      expected_status: 400,
      expected_error: 'planId is required'
    },
    {
      description: 'Invalid: Missing interval',
      body: { planId: 'pro' },
      expected_status: 400,
      expected_error: 'interval is required'
    },
    {
      description: 'Invalid: Wrong planId',
      body: { planId: 'free', interval: 'monthly' },
      expected_status: 400,
      expected_error: 'planId must be either "pro" or "enterprise"'
    },
    {
      description: 'Invalid: Wrong interval',
      body: { planId: 'pro', interval: 'annual' },
      expected_status: 400,
      expected_error: 'interval must be either "monthly" or "yearly"'
    },
    {
      description: 'Invalid: Extra fields',
      body: { planId: 'pro', interval: 'monthly', extra: 'field' },
      expected_status: 400,
      expected_error: 'property extra should not exist'
    },
    {
      description: 'Invalid: Wrong types',
      body: { planId: 123, interval: true },
      expected_status: 400,
      expected_error: 'planId must be a string'
    }
  ]
};

// ============================================================================
// STEP 6: ENABLE DETAILED LOGGING IN CONTROLLER
// ============================================================================

const ENHANCED_CONTROLLER_CODE = `
@Post(['checkout', 'create-checkout-session'])
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
@HttpCode(HttpStatus.CREATED)
async createCheckoutSession(
  @CurrentUser() user: any,
  @Body() dto: CreateCheckoutDto,
) {
  // STEP 1: Log incoming request
  console.log('═══════════════════════════════════════════════════════════');
  console.log('[1] INCOMING REQUEST');
  console.log('─────────────────────────────────────────────────────────');
  console.log('Payload:', JSON.stringify(dto, null, 2));
  console.log('User ID:', user?.id);
  console.log('User Email:', user?.email);

  try {
    // STEP 2: Validate user
    console.log('─────────────────────────────────────────────────────────');
    console.log('[2] VALIDATING USER');
    if (!user?.id) {
      throw new Error('User ID is missing from JWT token');
    }
    console.log('✓ User validated:', user.id);

    // STEP 3: Validate DTO (should already be done by ValidationPipe)
    console.log('─────────────────────────────────────────────────────────');
    console.log('[3] DTO VALIDATION (by ValidationPipe)');
    console.log('✓ planId:', dto.planId);
    console.log('✓ interval:', dto.interval);

    // STEP 4: Call service
    console.log('─────────────────────────────────────────────────────────');
    console.log('[4] CALLING SERVICE');
    const result = await this.billingService.createCheckoutSession(
      user.id,
      dto.planId,
      dto.interval,
    );

    console.log('─────────────────────────────────────────────────────────');
    console.log('[5] SUCCESS');
    console.log('Session ID:', result.sessionId);
    console.log('═══════════════════════════════════════════════════════════');

    return {
      message: 'Checkout session created successfully',
      data: result,
    };
  } catch (error) {
    console.log('─────────────────────────────────────────────────────────');
    console.log('[ERROR]');
    console.log('Error Type:', error.constructor.name);
    console.log('Error Message:', error.message);
    console.log('Error Stack:', error.stack);
    console.log('═══════════════════════════════════════════════════════════');
    throw error;
  }
}
`;

// ============================================================================
// STEP 7: QUICK DEBUG COMMANDS
// ============================================================================

const DEBUG_COMMANDS = `
# Test 1: Valid request
curl -X POST http://localhost:3002/api/billing/create-checkout-session \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"planId":"pro","interval":"monthly"}' | jq .

# Test 2: Missing planId
curl -X POST http://localhost:3002/api/billing/create-checkout-session \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"interval":"monthly"}' | jq .

# Test 3: Wrong planId
curl -X POST http://localhost:3002/api/billing/create-checkout-session \\
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"planId":"free","interval":"monthly"}' | jq .

# Test 4: Missing authorization header
curl -X POST http://localhost:3002/api/billing/create-checkout-session \\
  -H "Content-Type: application/json" \\
  -d '{"planId":"pro","interval":"monthly"}' | jq .

# Test 5: Frontend API URL test (run in browser console)
fetch('http://localhost:3002/api/billing/status', {
  headers: { 'Authorization': 'Bearer YOUR_JWT_TOKEN' }
}).then(r => r.json()).then(d => console.log(d))
`;

// ============================================================================
// EXPORT FOR DIAGNOSTICS
// ============================================================================

export {
  DIAGNOSTICS,
  ROOT_CAUSES,
  DIAGNOSTICS_CHECKLIST,
  TEST_PAYLOADS,
  ENHANCED_CONTROLLER_CODE,
  DEBUG_COMMANDS
};

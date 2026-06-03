import {
  
  Controller,
  Post,
  Get,
  Body,
  Headers,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  RawBodyRequest,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { BillingService } from './billing.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { JwtAuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('billing')
@Controller('billing')
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(private readonly billingService: BillingService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get billing feature availability' })
  getStatus() {
    return { message: 'Billing status retrieved', data: this.billingService.getStatus() };
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get all available subscription plans' })
  @ApiOkResponse({ description: 'List of subscription plans with pricing and features' })
  getPlans() {
    const plans = this.billingService.getPlans();
    return { message: 'Plans retrieved', data: plans };
  }

  @Post(['checkout', 'create-checkout-session'])
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a Stripe checkout session' })
  @ApiCreatedResponse({ description: 'Returns checkout session URL' })
  async createCheckoutSession(
    @CurrentUser() user: any,
    @Body() dto: CreateCheckoutDto,
  ) {
    // ============================================================================
    // COMPREHENSIVE DIAGNOSTIC LOGGING FOR 400 ERROR TROUBLESHOOTING
    // ============================================================================

    const requestId = Math.random().toString(36).substring(7).toUpperCase();

    this.logger.log(`
╔════════════════════════════════════════════════════════════════════════════╗
║ CREATE CHECKOUT SESSION REQUEST [${requestId}]
╚════════════════════════════════════════════════════════════════════════════╝
    `);

    try {
      // STEP 1: Log incoming DTO
      this.logger.log(`
[STEP 1] INCOMING REQUEST DTO
─────────────────────────────────────────────────────────────────────────────
Type check:
  - planId: ${typeof dto.planId} (expected: 'string')
  - interval: ${typeof dto.interval} (expected: 'string')

Value check:
  - planId: '${dto.planId}' (expected: 'pro' or 'enterprise')
  - interval: '${dto.interval}' (expected: 'monthly' or 'yearly')

Validation:
  - planId is string? ${typeof dto.planId === 'string' ? '✓' : '✗'}
  - interval is string? ${typeof dto.interval === 'string' ? '✓' : '✗'}
  - planId in enum? ${['pro', 'enterprise'].includes(dto.planId) ? '✓' : '✗'}
  - interval in enum? ${['monthly', 'yearly'].includes(dto.interval) ? '✓' : '✗'}

Raw DTO: ${JSON.stringify(dto, null, 2)}
      `);

      // STEP 2: Log authenticated user
      this.logger.log(`
[STEP 2] AUTHENTICATED USER
─────────────────────────────────────────────────────────────────────────────
User present? ${user ? '✓' : '✗'}
${
  user
    ? `
  ID: ${user.id || '(missing)'}
  Email: ${user.email || '(missing)'}
  Role: ${user.role || '(missing)'}
  Plan: ${(user as any).plan || '(missing)'}
  Subscription Status: ${(user as any).subscriptionStatus || '(missing)'}
`
    : '  ✗ No user attached to request'
}
      `);

      // Validate user exists
      if (!user?.id) {
        this.logger.error('[ERROR] User ID is missing from JWT token or @CurrentUser decorator');
        throw new UnauthorizedException('User not found in token');
      }

      // STEP 3: Log DTO validation details
      this.logger.log(`
[STEP 3] DTO VALIDATION (by ValidationPipe)
─────────────────────────────────────────────────────────────────────────────
ValidationPipe config (main.ts):
  - whitelist: true (rejects extra fields)
  - forbidNonWhitelisted: true (throws error on extra fields)
  - transform: true (converts types)
  - enableImplicitConversion: true

Expected payload:
  {
    "planId": "pro" | "enterprise",
    "interval": "monthly" | "yearly"
  }

Received payload:
  ${JSON.stringify(dto, null, 2)}

Status: ✓ Passed ValidationPipe
      `);

      // STEP 4: Call service and log
      this.logger.log(`
[STEP 4] CALLING BILLING SERVICE
─────────────────────────────────────────────────────────────────────────────
Arguments:
  - userId: ${user.id}
  - planId: ${dto.planId}
  - interval: ${dto.interval}

Calling: billingService.createCheckoutSession(...)
      `);

      const result = await this.billingService.createCheckoutSession(user.id, dto.planId, dto.interval, dto.provider);

      // STEP 5: Log success
      this.logger.log(`
[STEP 5] CHECKOUT SESSION CREATED SUCCESSFULLY
─────────────────────────────────────────────────────────────────────────────
Session ID: ${result?.sessionId || '(missing)'}
Checkout URL: ${result?.checkoutUrl ? '✓ Present' : '✗ Missing'}
Success: true

Response:
  ${JSON.stringify(result, null, 2)}
      `);

      this.logger.log(`
╔════════════════════════════════════════════════════════════════════════════╗
║ ✓ REQUEST COMPLETED SUCCESSFULLY [${requestId}]
╚════════════════════════════════════════════════════════════════════════════╝
      `);

      // If Stripe is not configured, return message
      if (
        result.success === false &&
        result.code === 'STRIPE_NOT_CONFIGURED'
      ) {
        return {
          message: result.message,
          data: result,
          code: result.code,
        };
      }

      // If price ID is not configured
      if (
        result.success === false &&
        result.code === 'PRICE_ID_NOT_CONFIGURED'
      ) {
        throw new BadRequestException(result.message);
      }

      // Success case
      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorCode =
        (error as any)?.code ||
        (error as any)?.constructor?.name ||
        'UNKNOWN_ERROR';

      this.logger.error(`
[ERROR] REQUEST FAILED [${requestId}]
─────────────────────────────────────────────────────────────────────────────
Error Type: ${errorCode}
Error Message: ${errorMessage}
Error Status: ${(error as any)?.status || (error as any)?.statusCode || 'N/A'}

DTO at time of error:
  - planId: '${dto.planId}' (type: ${typeof dto.planId})
  - interval: '${dto.interval}' (type: ${typeof dto.interval})

User at time of error:
  - ID: ${user?.id || '(missing)'}
  - Email: ${user?.email || '(missing)'}

Full Error Details:
${JSON.stringify(
  {
    name: (error as any)?.name,
    message: errorMessage,
    code: errorCode,
    status: (error as any)?.status,
    response: (error as any)?.response,
    stack: (error as any)?.stack?.split('\n').slice(0, 5).join('\n'),
  },
  null,
  2,
)}

╔════════════════════════════════════════════════════════════════════════════╗
║ ✗ REQUEST FAILED [${requestId}]
╚════════════════════════════════════════════════════════════════════════════╝
      `);

      throw error;
    }
  }

  @Post(['webhook', '/api/webhooks/stripe', '../webhooks/stripe'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stripe webhook endpoint (raw body required)' })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Missing stripe-signature header');
    }

    const rawBody = req.rawBody;
    if (!rawBody) {
      throw new BadRequestException('Missing raw body');
    }

    try {
      const event = this.billingService.constructWebhookEvent(rawBody, signature);
      await this.billingService.handleWebhook(event);
      return { received: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Webhook verification failed: ${errorMessage}`, error);
      throw new BadRequestException(`Webhook error: ${errorMessage}`);
    }
  }

  
  @Post(['webhook/razorpay'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay webhook endpoint' })
  async handleRazorpayWebhook(
    @Req() req: Request,
    @Headers('x-razorpay-signature') signature: string,
  ) {
    if (!signature) {
      throw new BadRequestException('Missing razorpay-signature header');
    }
    const rawBody = req.body;
    try {
      await this.billingService.handleRazorpayWebhook(rawBody, signature);
      return { received: true };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      this.logger.error(`Razorpay Webhook verification failed: ${errorMessage}`, error);
      throw new BadRequestException(`Webhook error: ${errorMessage}`);
    }
  }

  @Post('create-portal-session')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create a Stripe Customer Portal session' })
  async createPortalSession(@CurrentUser() user: any) {
    const session = await this.billingService.createPortalSession(user.id);
    return {
      message: 'Portal session created',
      data: session,
    };
  }

  @Get('subscription')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get current subscription details' })
  @ApiOkResponse({ description: 'Current subscription information' })
  async getSubscription(@CurrentUser() user: any) {
    const subscription = await this.billingService.getSubscription(user.id);
    return { message: 'Subscription retrieved', data: subscription };
  }

  @Post('cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel subscription at end of billing period' })
  @ApiOkResponse({ description: 'Subscription cancellation scheduled' })
  async cancelSubscription(@CurrentUser() user: any) {
    const result = await this.billingService.cancelSubscription(user.id);
    return { message: result.message, data: result };
  }

  @Get('history')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get payment history' })
  async getHistory(@CurrentUser() user: any) {
    const history = await this.billingService.getPaymentHistory(user.id);
    return { message: 'History retrieved', data: history };
  }

  @Post('reactivate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reactivate a cancelled subscription' })
  async reactivateSubscription(@CurrentUser() user: any) {
    const result = await this.billingService.reactivateSubscription(user.id);
    return { message: result.message, data: result };
  }
}

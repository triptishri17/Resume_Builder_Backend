import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Razorpay = require('razorpay');
import * as crypto from 'crypto';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Subscription, SubscriptionDocument } from './schemas/subscription.schema';
import { Transaction, TransactionDocument } from './schemas/transaction.schema';
import { UsersService } from '../users/users.service';
import { UserRole, SubscriptionStatus, UserDocument } from '../users/user.schema';
import { PLANS } from './plans.config';

@Injectable()
export class BillingService implements OnModuleInit {
  private readonly logger = new Logger(BillingService.name);
  private readonly stripe: Stripe | null;
  private readonly stripeConfig: {
    enabled: boolean;
    secretKey?: string;
    publishableKey?: string;
    webhookSecret?: string;
    proMonthlyPriceId?: string;
    proYearlyPriceId?: string;
    enterpriseMonthlyPriceId?: string;
    enterpriseYearlyPriceId?: string;
  };

    private razorpay: any;

  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
    @InjectModel(Subscription.name) private subscriptionModel: Model<SubscriptionDocument>,
    @InjectModel(Transaction.name) private transactionModel: Model<TransactionDocument>,
  ) {
    const stripeEnabled = process.env.STRIPE_ENABLED === 'true' || this.configService.get<boolean>('stripe.enabled') === true;
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY || this.configService.get<string>('stripe.secretKey');

    this.stripeConfig = {
      enabled: stripeEnabled,
      secretKey: stripeSecretKey,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || this.configService.get<string>('stripe.publishableKey'),
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || this.configService.get<string>('stripe.webhookSecret'),
      proMonthlyPriceId: process.env.STRIPE_PRO_MONTHLY_PRICE_ID || this.configService.get<string>('stripe.proMonthlyPriceId'),
      proYearlyPriceId: process.env.STRIPE_PRO_YEARLY_PRICE_ID || this.configService.get<string>('stripe.proYearlyPriceId'),
      enterpriseMonthlyPriceId: process.env.STRIPE_ENTERPRISE_MONTHLY_PRICE_ID || this.configService.get<string>('stripe.enterpriseMonthlyPriceId'),
      enterpriseYearlyPriceId: process.env.STRIPE_ENTERPRISE_YEARLY_PRICE_ID || this.configService.get<string>('stripe.enterpriseYearlyPriceId'),
    };

    this.logStripeConfig();
    this.validateStripeConfig();

    // Init Razorpay
    const razorpayEnabled = process.env.RAZORPAY_ENABLED === 'true' || this.configService.get<string>('RAZORPAY_ENABLED') === 'true';
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID || this.configService.get<string>('RAZORPAY_KEY_ID');
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET || this.configService.get<string>('RAZORPAY_KEY_SECRET');

    this.logger.log(`RAZORPAY_ENABLED=${razorpayEnabled}`);
    this.logger.log(`RAZORPAY_KEY_ID=${razorpayKeyId || 'not_set'}`);
    this.logger.log(`RAZORPAY_KEY_SECRET_PRESENT=${!!razorpayKeySecret}`);

    if (razorpayEnabled) {
      this.razorpay = new Razorpay({
        key_id: razorpayKeyId,
        key_secret: razorpayKeySecret,
      });
      this.logger.log('Razorpay SDK initialized successfully');
    }

    if (this.stripeConfig.enabled && this.stripeConfig.secretKey) {
      this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY || this.stripeConfig.secretKey, { apiVersion: '2023-10-16' });
      this.logger.log('Stripe SDK initialized successfully.');
    } else {
      this.stripe = null;
      if (this.stripeConfig.enabled) {
        this.logger.warn(
          'Stripe is enabled, but Stripe SDK initialization was skipped because STRIPE_SECRET_KEY is missing or invalid.',
        );
      } else {
        this.logger.log(
          'Stripe is disabled. Billing checkout will remain inactive until STRIPE_ENABLED=true and valid Stripe environment variables are configured.',
        );
      }
    }
  }

  async onModuleInit() {
    let stripeConnected = false;

    if (this.stripeConfig.enabled && this.stripe) {
      try {
        await this.stripe.balance.retrieve();
        this.logger.log('Successful Stripe connectivity test');
        stripeConnected = true;
      } catch (error) {
        this.logger.error('Failed to connect to Stripe API.', error);
      }
    }

    console.log(`Stripe Enabled: ${this.stripeConfig.enabled}`);
    console.log(`Stripe Connected: ${stripeConnected}`);
    console.log(`Billing Enabled: ${this.isEnabled()}`);
  }

  isEnabled(): boolean {
    return Boolean(this.stripe && this.stripeConfig.enabled);
  }

  private isValidStripeSecretKey(value?: string): value is string {
    return typeof value === 'string' && /^sk_(test|live)/.test(value.trim());
  }

  private isValidStripePublishableKey(value?: string): value is string {
    return typeof value === 'string' && /^pk_(test|live)/.test(value.trim());
  }

  private isValidPriceId(value?: string): value is string {
    return typeof value === 'string' && value.trim().startsWith('price_');
  }

  getStatus() {
    return {
      enabled: this.isEnabled(),
      publishableKey: this.stripeConfig.enabled
        ? this.stripeConfig.publishableKey
        : null,
      message: this.isEnabled() ? undefined : 'Billing unavailable until payment provider is configured',
    };
  }

  private getStripePriceIdForPlan(
    planId: string,
    interval: 'monthly' | 'yearly',
  ): string | undefined {
    if (planId === 'pro') {
      return interval === 'monthly'
        ? this.stripeConfig.proMonthlyPriceId
        : this.stripeConfig.proYearlyPriceId;
    }

    if (planId === 'enterprise') {
      return interval === 'monthly'
        ? this.stripeConfig.enterpriseMonthlyPriceId
        : this.stripeConfig.enterpriseYearlyPriceId;
    }

    return undefined;
  }

  private getPlanByStripePriceId(priceId: string) {
    return PLANS.find((plan) => {
      return (
        this.getStripePriceIdForPlan(plan.id, 'monthly') === priceId ||
        this.getStripePriceIdForPlan(plan.id, 'yearly') === priceId
      );
    });
  }

  private logStripeConfig() {
    const stripeInfo = {
      enabled: this.stripeConfig.enabled,
      publishableKey: this.stripeConfig.publishableKey,
      webhookSecretConfigured: Boolean(this.stripeConfig.webhookSecret),
      proMonthlyPriceId: this.stripeConfig.proMonthlyPriceId,
      proYearlyPriceId: this.stripeConfig.proYearlyPriceId,
      enterpriseMonthlyPriceId: this.stripeConfig.enterpriseMonthlyPriceId,
      enterpriseYearlyPriceId: this.stripeConfig.enterpriseYearlyPriceId,
    };

    this.logger.log(
      `[BillingService] Loaded Stripe Config: ${JSON.stringify(stripeInfo, null, 2)}`,
    );
    console.log('Loaded Stripe Config:', stripeInfo);
  }

  private validateStripeConfig() {
    if (!this.stripeConfig.enabled) {
      const anyStripeEnvPresent = [
        this.stripeConfig.secretKey,
        this.stripeConfig.publishableKey,
        this.stripeConfig.webhookSecret,
        this.stripeConfig.proMonthlyPriceId,
        this.stripeConfig.proYearlyPriceId,
        this.stripeConfig.enterpriseMonthlyPriceId,
        this.stripeConfig.enterpriseYearlyPriceId,
      ].some((value) => Boolean(value));

      if (anyStripeEnvPresent) {
        this.logger.log(
          '[BillingService] Stripe is disabled via STRIPE_ENABLED=false. Stripe environment variables are present but will be ignored until Stripe is enabled.',
        );
      } else {
        this.logger.log('[BillingService] Stripe is disabled via STRIPE_ENABLED=false');
      }

      return;
    }

    const invalidOrMissing: string[] = [];

    if (!this.isValidStripeSecretKey(this.stripeConfig.secretKey)) {
      invalidOrMissing.push('STRIPE_SECRET_KEY');
    }

    if (!this.isValidStripePublishableKey(this.stripeConfig.publishableKey)) {
      invalidOrMissing.push('STRIPE_PUBLISHABLE_KEY');
    }

    if (!this.isValidPriceId(this.stripeConfig.proMonthlyPriceId)) {
      invalidOrMissing.push('STRIPE_PRO_MONTHLY_PRICE_ID');
    }

    if (!this.isValidPriceId(this.stripeConfig.proYearlyPriceId)) {
      invalidOrMissing.push('STRIPE_PRO_YEARLY_PRICE_ID');
    }

    if (!this.isValidPriceId(this.stripeConfig.enterpriseMonthlyPriceId)) {
      invalidOrMissing.push('STRIPE_ENTERPRISE_MONTHLY_PRICE_ID');
    }

    if (!this.isValidPriceId(this.stripeConfig.enterpriseYearlyPriceId)) {
      invalidOrMissing.push('STRIPE_ENTERPRISE_YEARLY_PRICE_ID');
    }

    if (invalidOrMissing.length > 0) {
      const message =
        `[BillingService] Stripe is enabled, but the following Stripe environment variables are missing or invalid: ${invalidOrMissing.join(
          ', ',
        )}. ` +
        'Set STRIPE_ENABLED=true and provide valid Stripe credentials and price IDs in backend/.env.';

      this.logger.error(message);
      console.log('Invalid Stripe environment variables:', invalidOrMissing);
      return;
    }

    if (!this.stripeConfig.webhookSecret) {
      this.logger.warn(
        '[BillingService] STRIPE_WEBHOOK_SECRET is not configured. Stripe webhooks will be disabled until this value is provided.',
      );
    }

    this.logger.log('[BillingService] Stripe configuration validated successfully.');
  }

  async createCheckoutSession(
    userId: string,
    planId: string,
    interval: 'monthly' | 'yearly',
    provider: 'stripe' | 'razorpay' = 'stripe',
  ) {
    // ============================================================================
    // COMPREHENSIVE DIAGNOSTIC LOGGING
    // ============================================================================

    this.logger.log(`
[createCheckoutSession] SERVICE LAYER
─────────────────────────────────────────────────────────────────────────────
Input Parameters:
  - userId: ${userId}
  - planId: ${planId}
  - interval: ${interval}

Environment Status:
  - Stripe Enabled: ${this.isEnabled() ? '✓' : '✗'}
  - Stripe Instance: ${this.stripe ? '✓ Initialized' : '✗ Not initialized'}
    `);

    this.logger.log(`PAYMENT PROVIDER = ${provider}`);

    // RAZORPAY LOGIC
    if (provider === 'razorpay') {
      this.logger.log(`
[createCheckoutSession] RAZORPAY FLOW
─────────────────────────────────────────────────────────────────────────────
Plan ID: ${planId}
Interval: ${interval}
Razorpay Initialized: ${this.razorpay ? '✓' : '✗'}
      `);

      if (!this.razorpay) {
        throw new BadRequestException('Razorpay is not configured');
      }
      
      const priceMap = {
        'pro': { monthly: 999, yearly: 9999 },
        'enterprise': { monthly: 2999, yearly: 29999 }
      };
      const amount = priceMap[planId][interval] * 100;
      this.logger.log(`Calculated Amount (paise): ${amount}`);

      try {
        const order = await this.razorpay.orders.create({
          amount,
          currency: 'INR',
          receipt: `receipt_${Date.now()}`,
          notes: {
            userId: userId,
            planId: planId,
            interval: interval
          }
        });

        this.logger.log(`✓ Razorpay order created successfully: ${order.id}`);

        return {
          success: true,
          provider: 'razorpay',
          orderId: order.id,
          amount: order.amount,
          currency: order.currency,
          keyId: process.env.RAZORPAY_KEY_ID || this.configService.get<string>('RAZORPAY_KEY_ID')
        };
      } catch (error: any) {
        this.logger.error(
          'RAZORPAY ORDER CREATION FAILED',
          JSON.stringify(error, null, 2),
        );

        throw new BadRequestException({
          provider: 'razorpay',
          message: error?.error?.description || error?.message || 'Razorpay order creation failed',
          statusCode: error?.statusCode,
          rawError: error,
        });
      }
    }

    // Validate Stripe is configured and enabled
    if (!this.isEnabled()) {
      this.logger.warn(
        '[createCheckoutSession] Stripe is disabled or not configured - returning unconfigured response',
      );
      return {
        success: false,
        message:
          'Stripe billing is disabled or not configured. Set STRIPE_ENABLED=true and provide valid Stripe credentials and price IDs in backend/.env.',
        code: 'STRIPE_NOT_CONFIGURED',
      };
    }

    try {
      this.logger.log(`[createCheckoutSession] Starting checkout session creation`);

      // Validate and fetch user
      let user;
      try {
        this.logger.log(`[createCheckoutSession] Looking up user: ${userId}`);
        user = await this.usersService.findById(userId);
        this.logger.log(`[createCheckoutSession] ✓ User found: ${user.email}`);
      } catch (error) {
        this.logger.error(`[createCheckoutSession] ✗ User not found: ${userId}`);
        throw new NotFoundException(`User with ID ${userId} not found`);
      }

      // Validate plan exists
      this.logger.log(`[createCheckoutSession] Validating plan: ${planId}`);
      const plan = PLANS.find((p) => p.id === planId);
      if (!plan) {
        this.logger.error(`[createCheckoutSession] ✗ Plan not found: ${planId}`);
        throw new BadRequestException(`Plan '${planId}' not found`);
      }
      this.logger.log(`[createCheckoutSession] ✓ Plan found: ${plan.name}`);

      // Prevent checkout for free plan
      if (plan.role === 'free') {
        this.logger.error(`[createCheckoutSession] ✗ Cannot create checkout for free plan`);
        throw new BadRequestException('Cannot create checkout for free plan');
      }

      // Get price ID for the selected interval
      this.logger.log(`[createCheckoutSession] Getting price ID for ${interval}`);
      const priceId = this.getStripePriceIdForPlan(planId, interval);

      console.log('Plan ID:', planId);
      console.log('Interval:', interval);
      console.log('Resolved Price ID:', priceId);
      console.log('Loaded Stripe Config:', {
        enabled: this.stripeConfig.enabled,
        publishableKey: this.stripeConfig.publishableKey,
        proMonthlyPriceId: this.stripeConfig.proMonthlyPriceId,
        proYearlyPriceId: this.stripeConfig.proYearlyPriceId,
        enterpriseMonthlyPriceId: this.stripeConfig.enterpriseMonthlyPriceId,
        enterpriseYearlyPriceId: this.stripeConfig.enterpriseYearlyPriceId,
      });

      this.logger.log(`
[createCheckoutSession] Price ID Resolution
─────────────────────────────────────────────────────────────────────────────
Plan: ${planId}
Interval: ${interval}
Price ID: ${priceId || '(not set)'}
Looks like Stripe price ID? ${priceId && priceId.startsWith('price_') ? '✓' : '✗'}
      `);

      // Validate price ID is configured
      if (!priceId || !priceId.startsWith('price_')) {
        this.logger.error(
          `[createCheckoutSession] ✗ Invalid price ID: ${priceId}
            Expected format: price_1234567890
            This usually means the environment variable STRIPE_${planId.toUpperCase()}_${interval.toUpperCase()}_PRICE_ID is not set in .env`,
        );
        return {
          success: false,
          message: `Price configuration missing for ${planId} plan (${interval})`,
          code: 'PRICE_ID_NOT_CONFIGURED',
          details: {
            plan: planId,
            interval: interval,
            priceId: priceId,
            hint: `Set STRIPE_${planId.toUpperCase()}_${interval.toUpperCase()}_PRICE_ID in .env`,
          },
        };
      }

      this.logger.log(`[createCheckoutSession] ✓ Valid price ID format`);

      // Get or create Stripe customer
      this.logger.log(`
[createCheckoutSession] Stripe Customer Resolution
─────────────────────────────────────────────────────────────────────────────
Existing customer ID: ${user.stripeCustomerId || '(not set)'}
      `);

      let customerId = user.stripeCustomerId;
      if (!customerId) {
        this.logger.log(
          `[createCheckoutSession] ✗ No existing customer, creating new...`,
        );
        try {
          const customer = await this.createCustomer(user);
          customerId = customer.id;
          this.logger.log(`[createCheckoutSession] ✓ Stripe customer created: ${customerId}`);

          // Update user with Stripe customer ID
          try {
            await this.usersService.updateById(userId, {
              stripeCustomerId: customerId,
            });
            this.logger.log(
              `[createCheckoutSession] ✓ User updated with Stripe customer ID`,
            );
          } catch (updateError) {
            this.logger.error(
              `[createCheckoutSession] ✗ Failed to update user with customer ID:`,
              updateError,
            );
            // Continue anyway - customer was created successfully
          }
        } catch (customerError) {
          this.logger.error(
            `[createCheckoutSession] ✗ Failed to create Stripe customer:`,
            customerError,
          );
          throw customerError;
        }
      } else {
        this.logger.log(
          `[createCheckoutSession] ✓ Using existing Stripe customer: ${customerId}`,
        );
      }

      // End of Razorpay logic segment

      const frontendUrl = this.configService.get<string>(
        'FRONTEND_URL',
        'http://localhost:3000',
      );
      this.logger.log(`[createCheckoutSession] Frontend URL: ${frontendUrl}`);

      // Create checkout session
      this.logger.log(`
[createCheckoutSession] Creating Stripe Checkout Session
─────────────────────────────────────────────────────────────────────────────
Customer: ${customerId}
Price: ${priceId}
Quantity: 1
Mode: subscription
Success URL: ${frontendUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}
Cancel URL: ${frontendUrl}/billing/cancel
      `);

      const session = await this.stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [{ price: priceId, quantity: 1 }],
        mode: 'subscription',
        success_url: `${frontendUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${frontendUrl}/billing/cancel`,
        metadata: {
          userId: userId,
          planId: planId,
          interval: interval,
        },
        subscription_data: {
          metadata: { userId: userId, planId: planId },
        },
        allow_promotion_codes: true,
      });

      this.logger.log(`
[createCheckoutSession] ✓ Checkout Session Created Successfully
─────────────────────────────────────────────────────────────────────────────
Session ID: ${session.id}
URL: ${session.url}
Status: ${session.status}
Payment Status: ${(session as any).payment_status}
      `);

      return {
        success: true,
        sessionId: session.id,
        checkoutUrl: session.url,
      };
    } catch (error) {
      const errorMessage = error?.message || String(error);
      const errorCode = error?.code || 'UNKNOWN_ERROR';
      const errorType = error?.type || error?.constructor?.name || 'Unknown';

      this.logger.error(`
[createCheckoutSession] ✗ ERROR CREATING CHECKOUT SESSION
─────────────────────────────────────────────────────────────────────────────
Error Type: ${errorType}
Error Code: ${errorCode}
Error Message: ${errorMessage}
Error Status: ${error?.status || 'N/A'}

Request Context:
  - User ID: ${userId}
  - Plan: ${planId}
  - Interval: ${interval}

Stripe Error Details:
  - statusCode: ${(error as any)?.statusCode}
  - param: ${(error as any)?.param}
  - decline_code: ${(error as any)?.decline_code}

Debug Info:
  - Is StripeInvalidRequestError? ${errorCode === 'StripeInvalidRequestError' ? 'YES' : 'NO'}
  - Is StripeAPIError? ${errorType.includes('StripeAPI') ? 'YES' : 'NO'}

Common causes for this error:
  1. Invalid price ID (not starting with 'price_')
  2. Price ID from different Stripe account
  3. Price ID for test account but using live key (or vice versa)
  4. Price ID no longer exists in Stripe
  5. Invalid customer ID
  6. Payment method not supported

Full Error:
${JSON.stringify(
  {
    message: errorMessage,
    code: errorCode,
    type: errorType,
    ...(error instanceof Error ? { stack: error.stack?.split('\n').slice(0, 5) } : {}),
  },
  null,
  2,
)}
      `);

      // If it's already a known exception type, re-throw it
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      // For Stripe API errors, provide more detail
      if (
        errorCode === 'StripeInvalidRequestError' ||
        errorType.includes('StripeAPI')
      ) {
        this.logger.error(
          `[createCheckoutSession] Stripe API Error - likely issue with price ID or customer`,
        );
        throw new BadRequestException(
          `Stripe API Error: ${errorMessage}. Please contact support if the issue persists.`,
        );
      }

      // Generic error handler
      this.logger.error(`[createCheckoutSession] Unexpected error during checkout session creation`);
      throw new InternalServerErrorException(
        'Failed to create checkout session. Please try again later.',
      );
    }
  }

  
  async handleRazorpayWebhook(payload: any, signature: string): Promise<void> {
    const webhookSecret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new BadRequestException('Razorpay webhook secret not configured');
    }

    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex');

    if (expectedSignature !== signature) {
      throw new BadRequestException('Invalid Razorpay signature');
    }

    const event = payload.event;
    if (event === 'payment.captured') {
      const payment = payload.payload.payment.entity;
      const notes = payment.notes;
      const userId = notes.userId;
      const planId = notes.planId;

      if (!userId || !planId) return;

      const plan = PLANS.find((p) => p.id === planId);
      if (!plan) return;

      const startDate = new Date();
      const endDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      await this.subscriptionModel.create({
        userId,
        provider: 'razorpay',
        plan: planId,
        status: 'active',
        startDate,
        endDate,
        razorpayPaymentId: payment.id,
      });

      await this.transactionModel.create({
        userId,
        provider: 'razorpay',
        amount: payment.amount / 100,
        currency: payment.currency,
        status: 'success',
        transactionId: payment.id,
        paymentMethod: payment.method,
        metadata: { orderId: payment.order_id },
      });

      await this.usersService.updateById(userId, {
        role: plan.role as UserRole,
        plan: planId,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        subscriptionCurrentPeriodStart: startDate,
        subscriptionCurrentPeriodEnd: endDate,
        billingCycle: notes.interval === 'monthly' ? 'monthly' : 'yearly',
      });
      
      this.logger.log(`Razorpay payment captured for user ${userId}, upgraded to ${planId}`);
    } else if (event === 'payment.failed') {
       this.logger.warn(`Razorpay payment failed`);
    }
  }


  async handleWebhook(event: Stripe.Event): Promise<void> {
    this.logger.log(`Processing Stripe webhook: ${event.type}`);

    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;

      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case 'invoice.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      case 'invoice.payment_succeeded':
        await this.handlePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;

      default:
        this.logger.log(`Unhandled webhook event type: ${event.type}`);
    }
  }

  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const userId = session.metadata?.userId;
    const planId = session.metadata?.planId;

    if (!userId || !planId) {
      this.logger.error('Missing userId or planId in checkout session metadata');
      return;
    }

    const plan = PLANS.find((p) => p.id === planId);
    if (!plan) {
      this.logger.error(`Plan not found: ${planId}`);
      return;
    }

    const subscriptionId =
      typeof session.subscription === 'string'
        ? session.subscription
        : session.subscription?.id;

    let subscription: Stripe.Subscription | null = null;
    if (subscriptionId && this.stripe) {
      subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    }

    const startDate = subscription ? new Date((subscription as any).current_period_start * 1000) : new Date();
    const endDate = subscription ? new Date((subscription as any).current_period_end * 1000) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.subscriptionModel.create({
      userId,
      provider: 'stripe',
      plan: planId,
      status: 'active',
      startDate,
      endDate,
      stripeCustomerId: session.customer as string,
      stripeSubscriptionId: subscriptionId || null,
    });

    await this.transactionModel.create({
      userId,
      provider: 'stripe',
      amount: session.amount_total ? session.amount_total / 100 : 0,
      currency: session.currency || 'USD',
      status: 'success',
      transactionId: typeof session.payment_intent === 'string' ? session.payment_intent : session.id,
      paymentMethod: 'card',
      metadata: { sessionId: session.id },
    });

    await this.usersService.updateById(userId, {
      role: plan.role as UserRole,
      plan: planId,
      subscriptionId: subscriptionId || null,
      subscriptionStatus: SubscriptionStatus.ACTIVE,
      stripeCustomerId: session.customer as string,
      subscriptionCurrentPeriodStart: startDate,
      subscriptionCurrentPeriodEnd: endDate,
      billingCycle: session.metadata?.interval === 'monthly' ? 'monthly' : 'yearly',
    });

    this.logger.log(`User ${userId} upgraded to ${planId} plan`);
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    const userId = subscription.metadata?.userId;
    if (!userId) {
      // Try to find by stripe customer ID
      const customerId =
        typeof subscription.customer === 'string'
          ? subscription.customer
          : subscription.customer?.id;

      const user = await this.usersService.findByStripeCustomerId(customerId);
      if (!user) {
        this.logger.error(`No user found for customer: ${customerId}`);
        return;
      }

      await this.updateUserSubscription(user._id.toString(), subscription);
      return;
    }

    await this.updateUserSubscription(userId, subscription);
  }

  private async updateUserSubscription(userId: string, subscription: Stripe.Subscription) {
    const priceId = subscription.items.data[0]?.price?.id;
    const plan = priceId ? this.getPlanByStripePriceId(priceId) : undefined;

    const statusMap: Record<string, SubscriptionStatus> = {
      active: SubscriptionStatus.ACTIVE,
      canceled: SubscriptionStatus.CANCELLED,
      past_due: SubscriptionStatus.PAST_DUE,
      trialing: SubscriptionStatus.TRIALING,
      incomplete: SubscriptionStatus.INACTIVE,
      incomplete_expired: SubscriptionStatus.INACTIVE,
    };

    const newStatus = statusMap[subscription.status] || SubscriptionStatus.INACTIVE;

    const updateData: any = {
      subscriptionId: subscription.id,
      subscriptionStatus: newStatus,
      subscriptionCurrentPeriodStart: new Date((subscription as any).current_period_start * 1000),
      subscriptionCurrentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
    };

    if (plan) {
      updateData.role = plan.role as UserRole;
      updateData.plan = plan.id;
    }

    await this.usersService.updateById(userId, updateData);
    this.logger.log(`Updated subscription for user ${userId}: ${subscription.status}`);
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer?.id;

    const user = await this.usersService.findByStripeCustomerId(customerId);
    if (!user) {
      this.logger.warn(`No user found for customer: ${customerId}`);
      return;
    }

    await this.usersService.updateById(user._id.toString(), {
      role: UserRole.FREE,
      plan: 'free',
      subscriptionStatus: SubscriptionStatus.CANCELLED,
      subscriptionId: null,
      subscriptionCurrentPeriodStart: null,
      subscriptionCurrentPeriodEnd: null,
      billingCycle: null,
    });

    this.logger.log(`User ${user._id} downgraded to free plan (subscription deleted)`);
  }

  private async handlePaymentFailed(invoice: Stripe.Invoice) {
    const customerId =
      typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;

    const user = await this.usersService.findByStripeCustomerId(customerId);
    if (user) {
      await this.usersService.updateById(user._id.toString(), {
        subscriptionStatus: SubscriptionStatus.PAST_DUE,
      });
      this.logger.warn(`Payment failed for user ${user._id}`);
    }
  }

  private async handlePaymentSucceeded(invoice: Stripe.Invoice) {
    const customerId =
      typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;

    const user = await this.usersService.findByStripeCustomerId(customerId);
    if (user && user.subscriptionStatus === SubscriptionStatus.PAST_DUE) {
      await this.usersService.updateById(user._id.toString(), {
        subscriptionStatus: SubscriptionStatus.ACTIVE,
      });
    }
  }

  async getSubscription(userId: string) {
    const user = await this.usersService.findById(userId);

    if (!user.subscriptionId) {
      return {
        plan: 'free',
        status: 'inactive',
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      };
    }

    try {
      if (!this.stripe) {
        return {
          plan: user.plan || 'free',
          status: user.subscriptionStatus || 'inactive',
          currentPeriodEnd: user.subscriptionCurrentPeriodEnd || null,
          cancelAtPeriodEnd: false,
        };
      }

      const subscription = await this.stripe.subscriptions.retrieve(user.subscriptionId);
      const priceId = subscription.items.data[0]?.price?.id;
      const plan = priceId ? this.getPlanByStripePriceId(priceId) : undefined;

      return {
        subscriptionId: subscription.id,
        plan: plan?.id || user.plan,
        status: subscription.status,
        currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        interval: subscription.items.data[0]?.price?.recurring?.interval,
      };
    } catch (error) {
      this.logger.error('Failed to retrieve Stripe subscription:', error);
      return {
        plan: user.plan,
        status: user.subscriptionStatus,
        currentPeriodEnd: user.subscriptionCurrentPeriodEnd,
        error: 'Could not fetch live subscription data',
      };
    }
  }

  async cancelSubscription(userId: string) {
    const user = await this.usersService.findById(userId);

    if (!user.subscriptionId) {
      throw new BadRequestException('No active subscription found');
    }

    try {
      if (!this.stripe) {
        throw new BadRequestException('Billing is not configured');
      }

      const subscription = await this.stripe.subscriptions.update(user.subscriptionId, {
        cancel_at_period_end: true,
      });

      return {
        message: 'Subscription will be cancelled at the end of the billing period',
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: new Date((subscription as any).current_period_end * 1000),
      };
    } catch (error) {
      this.logger.error('Failed to cancel subscription:', error);
      throw new InternalServerErrorException('Failed to cancel subscription');
    }
  }

  async reactivateSubscription(userId: string) {
    const user = await this.usersService.findById(userId);

    if (!user.subscriptionId) {
      throw new BadRequestException('No subscription found');
    }

    try {
      if (!this.stripe) {
        throw new BadRequestException('Billing is not configured');
      }

      const subscription = await this.stripe.subscriptions.update(user.subscriptionId, {
        cancel_at_period_end: false,
      });

      return {
        message: 'Subscription reactivated successfully',
        status: subscription.status,
      };
    } catch (error) {
      throw new InternalServerErrorException('Failed to reactivate subscription');
    }
  }

  async createPortalSession(userId: string) {
    if (!this.stripe) {
      throw new BadRequestException('Billing is not currently configured on this server.');
    }
    const user = await this.usersService.findById(userId);

    if (!user.stripeCustomerId) {
      throw new BadRequestException('No billing account found. Please subscribe to a plan first.');
    }

    const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:3000');

    try {
      const session = await this.stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: `${frontendUrl}/dashboard/billing`,
      });

      return { url: session.url };
    } catch (error) {
      this.logger.error('Failed to create Stripe portal session:', error);
      throw new InternalServerErrorException('Failed to open billing portal');
    }
  }

  async getPaymentHistory(userId: string) {
    if (!this.stripe) {
      return [];
    }
    const user = await this.usersService.findById(userId);

    if (!user.stripeCustomerId) {
      return [];
    }

    try {
      const invoices = await this.stripe.invoices.list({
        customer: user.stripeCustomerId,
        limit: 10,
      });

      return invoices.data.map((inv) => ({
        id: inv.id,
        amount: inv.amount_paid / 100,
        currency: inv.currency,
        status: inv.status,
        date: new Date(inv.created * 1000),
        invoiceUrl: inv.hosted_invoice_url,
        pdfUrl: inv.invoice_pdf,
      }));
    } catch (error) {
      this.logger.error('Failed to fetch payment history:', error);
      return [];
    }
  }

  async createCustomer(user: UserDocument): Promise<Stripe.Customer> {
    try {
      if (!this.stripe) {
        this.logger.error('[createCustomer] Stripe is not initialized');
        throw new InternalServerErrorException('Billing is not configured');
      }

      this.logger.log(`[createCustomer] Creating Stripe customer for user: ${user.email} (ID: ${user._id})`);

      const customer = await this.stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: (user._id as any).toString() },
      });

      this.logger.log(`[createCustomer] Stripe customer created successfully. Customer ID: ${customer.id}`);
      return customer;
    } catch (error) {
      const errorMessage = error?.message || String(error);
      const errorCode = error?.code || 'UNKNOWN_ERROR';
      
      this.logger.error(
        `[createCustomer] FAILED - User: ${user.email}, Error Code: ${errorCode}, Message: ${errorMessage}`,
        error,
      );
      
      throw new InternalServerErrorException(
        `Failed to create billing account: ${errorMessage}`,
      );
    }
  }

  constructWebhookEvent(payload: Buffer, signature: string): Stripe.Event {
    if (!this.stripe) {
      this.logger.error('[constructWebhookEvent] Stripe is not initialized');
      throw new BadRequestException('Billing is not currently configured on this server.');
    }

    const webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
    
    if (!webhookSecret) {
      this.logger.error('[constructWebhookEvent] STRIPE_WEBHOOK_SECRET is not configured');
      throw new BadRequestException(
        'Webhook secret is not configured. Please set STRIPE_WEBHOOK_SECRET environment variable.',
      );
    }

    try {
      this.logger.log('[constructWebhookEvent] Verifying webhook signature...');
      const event = this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
      this.logger.log(`[constructWebhookEvent] Webhook verified successfully. Event type: ${event.type}`);
      return event;
    } catch (error) {
      const errorMessage = error?.message || String(error);
      this.logger.error(
        `[constructWebhookEvent] Webhook verification failed: ${errorMessage}`,
      );
      throw new BadRequestException(`Webhook verification failed: ${errorMessage}`);
    }
  }

  getPlans() {
    return PLANS.map((plan) => ({
      ...plan,
      pricing: {
        ...plan.pricing,
        monthlyPriceId: undefined,
        yearlyPriceId: undefined,
      },
    }));
  }
}

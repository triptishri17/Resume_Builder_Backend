const fs = require('fs');
let code = fs.readFileSync('src/billing/billing.service.ts', 'utf8');

// Add Razorpay and crypto imports
code = code.replace(/import Stripe from 'stripe';/, `import Stripe from 'stripe';
import * as Razorpay from 'razorpay';
import * as crypto from 'crypto';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Subscription, SubscriptionDocument } from './schemas/subscription.schema';
import { Transaction, TransactionDocument } from './schemas/transaction.schema';`);

// Update constructor to inject models and init Razorpay
code = code.replace(/constructor\([\s\S]*?\) {/, `  private razorpay: any;

  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
    @InjectModel(Subscription.name) private subscriptionModel: Model<SubscriptionDocument>,
    @InjectModel(Transaction.name) private transactionModel: Model<TransactionDocument>,
  ) {`);

// Add Razorpay initialization logic in constructor
code = code.replace(/this\.validateStripeConfig\(\);/, `this.validateStripeConfig();

    // Init Razorpay
    if (this.configService.get<string>('RAZORPAY_ENABLED') === 'true') {
      this.razorpay = new Razorpay({
        key_id: this.configService.get<string>('RAZORPAY_KEY_ID'),
        key_secret: this.configService.get<string>('RAZORPAY_KEY_SECRET'),
      });
      this.logger.log('Razorpay SDK initialized successfully.');
    }`);

// Update createCheckoutSession to accept provider
code = code.replace(/async createCheckoutSession\(\s*userId: string,\s*planId: string,\s*interval: 'monthly' \| 'yearly',\s*\) {/, `async createCheckoutSession(
    userId: string,
    planId: string,
    interval: 'monthly' | 'yearly',
    provider: 'stripe' | 'razorpay' = 'stripe',
  ) {`);

// Inside createCheckoutSession, intercept for razorpay
const razorpayCheckoutCode = `
      // RAZORPAY LOGIC
      if (provider === 'razorpay') {
        if (!this.razorpay) {
          throw new BadRequestException('Razorpay is not configured');
        }
        
        const priceMap = {
          'pro': { monthly: 999, yearly: 9999 },
          'enterprise': { monthly: 2999, yearly: 29999 }
        };
        const amount = priceMap[planId][interval] * 100; // in paise

        const order = await this.razorpay.orders.create({
          amount,
          currency: 'INR',
          receipt: 'receipt_' + Date.now(),
          notes: {
            userId: userId,
            planId: planId,
            interval: interval
          }
        });

        return {
          success: true,
          provider: 'razorpay',
          orderId: order.id,
          amount: order.amount,
          currency: order.currency,
          keyId: this.configService.get<string>('RAZORPAY_KEY_ID')
        };
      }
`;
code = code.replace(/const frontendUrl = this\.configService\.get<string>\(/, `${razorpayCheckoutCode}\n      const frontendUrl = this.configService.get<string>(`);

fs.writeFileSync('src/billing/billing.service.ts', code);
console.log('Done');

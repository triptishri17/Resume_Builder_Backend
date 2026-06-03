const fs = require('fs');
let code = fs.readFileSync('src/billing/billing.service.ts', 'utf8');

const razorpayWebhook = `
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
      
      this.logger.log(\`Razorpay payment captured for user \${userId}, upgraded to \${planId}\`);
    } else if (event === 'payment.failed') {
       this.logger.warn(\`Razorpay payment failed\`);
    }
  }
`;

if (!code.includes('handleRazorpayWebhook(')) {
  code = code.replace('async handleWebhook(event: Stripe.Event): Promise<void> {', razorpayWebhook + '\n\n  async handleWebhook(event: Stripe.Event): Promise<void> {');
  fs.writeFileSync('src/billing/billing.service.ts', code);
}
console.log('Razorpay webhook service added');

const fs = require('fs');
let code = fs.readFileSync('src/billing/billing.service.ts', 'utf8');

// Inside handleCheckoutCompleted
const checkoutCompletedOld = `    await this.usersService.updateById(userId, {
      role: plan.role as UserRole,
      plan: planId,
      subscriptionId: subscriptionId || null,
      subscriptionStatus: SubscriptionStatus.ACTIVE,
      stripeCustomerId: session.customer as string,
      subscriptionCurrentPeriodStart: subscription
        ? new Date((subscription as any).current_period_start * 1000)
        : null,
      subscriptionCurrentPeriodEnd: subscription
        ? new Date((subscription as any).current_period_end * 1000)
        : null,
      billingCycle: session.metadata?.interval === 'monthly' ? 'monthly' : 'yearly',
    });`;

const checkoutCompletedNew = `    const startDate = subscription ? new Date((subscription as any).current_period_start * 1000) : new Date();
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
    });`;

code = code.replace(checkoutCompletedOld, checkoutCompletedNew);

// Add Razorpay Webhook Endpoint Logic
// But wait, the Razorpay webhook endpoint is handled in the controller.
fs.writeFileSync('src/billing/billing.service.ts', code);
console.log('Done Webhooks');

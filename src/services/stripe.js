const { getUsers, data, syncDB } = require('../data/db');

let stripe;

function initStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    console.warn('⚠️  STRIPE_SECRET_KEY not set — payments disabled');
    return;
  }
  const Stripe = require('stripe');
  stripe = new Stripe(key);
  console.log('✅ Stripe initialized');
}

function getStripe() {
  if (!stripe) throw new Error('Stripe not initialized');
  return stripe;
}

async function createCheckoutSession(userId, email) {
  const s = getStripe();
  const priceId = process.env.STRIPE_PRICE_PRO_MONTHLY;
  if (!priceId) throw new Error('STRIPE_PRICE_PRO_MONTHLY not set');

  const baseUrl = process.env.BASE_URL || 'http://localhost:3000';

  const session = await s.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: priceId, quantity: 1 }],
    customer_email: email,
    client_reference_id: userId,
    success_url: `${baseUrl}/dashboard?paid=1`,
    cancel_url: `${baseUrl}/pricing`,
    metadata: { userId },
  });

  return session.url;
}

async function handleWebhook(event) {
  const s = getStripe();
  const { v4: uuid } = require('uuid');

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const userId = session.metadata.userId;
      const subscriptionId = session.subscription;

      // Fetch subscription details
      const subscription = await s.subscriptions.retrieve(subscriptionId);
      const currentPeriodStart = new Date(subscription.current_period_start * 1000).toISOString();
      const currentPeriodEnd = new Date(subscription.current_period_end * 1000).toISOString();

      if (userId) {
        // Set stripe customer id on user
        const user = data.users.find(u => u.id === userId);
        if (user) user.stripeCustomerId = session.customer;

        // Cancel old active subscriptions for this user
        data.subscriptions.forEach(s => {
          if (s.userId === userId && s.status === 'active') s.status = 'cancelled';
        });

        // Insert new subscription
        data.subscriptions.push({
          id: uuid(),
          userId,
          stripeSubscriptionId: subscriptionId,
          status: 'active',
          plan: 'pro',
          currentPeriodStart,
          currentPeriodEnd,
          createdAt: new Date().toISOString(),
        });
        syncDB();
      }
      break;
    }

    case 'invoice.paid': {
      const invoice = event.data.object;
      if (invoice.subscription) {
        const subscription = await s.subscriptions.retrieve(invoice.subscription);
        const existing = data.subscriptions.find(s => s.stripeSubscriptionId === invoice.subscription);
        if (existing) {
          existing.currentPeriodStart = new Date(subscription.current_period_start * 1000).toISOString();
          existing.currentPeriodEnd = new Date(subscription.current_period_end * 1000).toISOString();
          existing.status = 'active';
          syncDB();
        }
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      const existing = data.subscriptions.find(s => s.stripeSubscriptionId === sub.id);
      if (existing) {
        existing.status = 'cancelled';
        syncDB();
      }
      break;
    }

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }
}

module.exports = { initStripe, getStripe, createCheckoutSession, handleWebhook };
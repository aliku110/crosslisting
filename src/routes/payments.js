const express = require('express');
const router = express.Router();
const { createCheckoutSession, handleWebhook, getStripe } = require('../services/stripe');
const { getUserByApiKey } = require('../services/auth');

// Create checkout session (web)
router.post('/create-checkout', async (req, res) => {
  try {
    const key = req.headers['x-api-key'] || req.body.apiKey;
    if (!key) return res.status(401).json({ error: 'API key required' });

    const user = getUserByApiKey(key);
    if (!user) return res.status(401).json({ error: 'Invalid API key' });

    const url = await createCheckoutSession(user.id, user.email);
    res.json({ url });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Stripe webhook
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  try {
    const event = getStripe().webhooks.constructEvent(req.body, sig, secret);
    await handleWebhook(event);
    res.json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err.message);
    res.status(400).json({ error: err.message });
  }
});

// Check subscription status
router.get('/status', (req, res) => {
  const key = req.headers['x-api-key'];
  if (!key) return res.status(401).json({ error: 'API key required' });

  const user = getUserByApiKey(key);
  if (!user) return res.status(401).json({ error: 'Invalid API key' });

  const { isPro } = require('../services/auth');
  res.json({ isPro: isPro(user.id), credits: user.credits });
});

module.exports = router;
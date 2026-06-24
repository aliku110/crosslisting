const express = require('express');
const router = express.Router();
const { createUser, getUserByEmail } = require('../services/auth');
const { v4: uuid } = require('uuid');

// Sign up / Get API key
router.post('/signup', (req, res) => {
  try {
    const { email, name } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required' });

    let user = getUserByEmail(email);
    if (user) return res.status(409).json({ error: 'Email already registered' });

    const result = createUser(email, name || email.split('@')[0]);
    res.json({
      id: result.id,
      email: result.email,
      apiKey: result.apiKey,
      credits: result.credits,
      message: 'Save your API key — it will not be shown again',
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

// Get user info by API key
router.get('/me', (req, res) => {
  const key = req.headers['x-api-key'];
  if (!key) return res.status(401).json({ error: 'API key required' });

  const { getUserByApiKey } = require('../services/auth');
  const { isPro } = require('../services/auth');
  const user = getUserByApiKey(key);
  if (!user) return res.status(401).json({ error: 'Invalid API key' });

  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    credits: user.credits,
    isPro: isPro(user.id),
  });
});

module.exports = router;

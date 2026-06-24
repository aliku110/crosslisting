const express = require('express');
const router = express.Router();
const { getUserByApiKey, isPro } = require('../services/auth');

// Landing page
router.get('/', (req, res) => {
  res.render('index', { title: 'CrossListing AI' });
});

// Pricing page
router.get('/pricing', (req, res) => {
  res.render('pricing', { title: 'Pricing - CrossListing AI' });
});

// Dashboard
router.get('/dashboard', (req, res) => {
  const key = req.query.key;
  let user = null;
  if (key) {
    user = getUserByApiKey(key);
  }
  res.render('dashboard', {
    title: 'Dashboard - CrossListing AI',
    user: user ? { ...user, pro: isPro(user.id) } : null,
    paid: req.query.paid,
  });
});

module.exports = router;
const express = require('express');
const router = express.Router();
const { generateListing } = require('../services/ai');
const { getUserByApiKey, useCredit, isPro, getCredits } = require('../services/auth');
const { data, syncDB } = require('../data/db');
const { v4: uuid } = require('uuid');

function auth(req, res, next) {
  const key = req.headers['x-api-key'];
  if (!key) return res.status(401).json({ error: 'API key required' });
  const user = getUserByApiKey(key);
  if (!user) return res.status(401).json({ error: 'Invalid API key' });
  req.user = user;
  next();
}

// Generate listing
router.post('/generate', auth, async (req, res) => {
  try {
    const { productInfo, platform } = req.body;
    if (!productInfo) return res.status(400).json({ error: 'Product info required' });
    if (!platform) return res.status(400).json({ error: 'Platform required (amazon/shopify/tiktok/ebay)' });

    const validPlatforms = ['amazon', 'shopify', 'tiktok', 'ebay'];
    if (!validPlatforms.includes(platform)) {
      return res.status(400).json({ error: `Invalid platform. Must be one of: ${validPlatforms.join(', ')}` });
    }

    const pro = isPro(req.user.id);

    // Check credits
    if (!pro) {
      const ok = useCredit(req.user.id);
      if (!ok) return res.status(402).json({ error: 'No credits left. Upgrade to Pro for unlimited generations.' });
    }

    const result = await generateListing(productInfo, platform);

    // Save to history
    const id = uuid();
    data.listings.push({
      id,
      userId: req.user.id,
      platform,
      productName: productInfo.split('\n')[0].substring(0, 100),
      rawInput: productInfo,
      title: result.title,
      bulletPoints: result.bullet_points,
      description: result.description,
      keywords: result.keywords,
      createdAt: new Date().toISOString(),
    });
    syncDB();

    res.json({
      id,
      title: result.title,
      bullet_points: result.bullet_points,
      description: result.description,
      keywords: result.keywords,
      credits_remaining: getCredits(req.user.id),
    });
  } catch (err) {
    console.error('Generate error:', err);
    res.status(500).json({ error: 'Generation failed: ' + err.message });
  }
});

// Get history
router.get('/history', auth, (req, res) => {
  const listings = data.listings
    .filter(l => l.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 50);
  res.json(listings);
});

// Get single listing
router.get('/:id', auth, (req, res) => {
  const listing = data.listings.find(l => l.id === req.params.id && l.userId === req.user.id);
  if (!listing) return res.status(404).json({ error: 'Not found' });
  res.json(listing);
});

module.exports = router;
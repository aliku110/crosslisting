const crypto = require('crypto');
const { v4: uuid } = require('uuid');
const { getUsers, getSubscriptions, data, syncDB } = require('../data/db');

function hashKey(key) {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function createUser(email, name) {
  const id = uuid();
  const apiKey = 'cl_' + crypto.randomBytes(24).toString('hex');
  const keyId = uuid();
  const credits = parseInt(process.env.FREE_GENERATIONS || 5);

  data.users.push({
    id,
    email,
    name: name || email.split('@')[0],
    credits,
    stripeCustomerId: null,
    apiKeys: [{ id: keyId, keyHash: hashKey(apiKey), name: 'Default', createdAt: new Date().toISOString() }],
    createdAt: new Date().toISOString(),
  });
  syncDB();

  return { id, email, name: name || email.split('@')[0], apiKey, credits };
}

function getUserById(id) {
  return data.users.find(u => u.id === id) || null;
}

function getUserByEmail(email) {
  return data.users.find(u => u.email === email) || null;
}

function getUserByApiKey(key) {
  const h = hashKey(key);
  return data.users.find(u => u.apiKeys.some(k => k.keyHash === h)) || null;
}

function useCredit(userId) {
  const user = data.users.find(u => u.id === userId);
  if (!user || user.credits <= 0) return false;
  user.credits -= 1;
  syncDB();
  return true;
}

function addCredits(userId, amount) {
  const user = data.users.find(u => u.id === userId);
  if (!user) return;
  user.credits = (user.credits || 0) + amount;
  syncDB();
}

function isPro(userId) {
  const now = new Date().toISOString();
  return data.subscriptions.some(s => s.userId === userId && s.status === 'active' && s.currentPeriodEnd > now);
}

function getCredits(userId) {
  const user = data.users.find(u => u.id === userId);
  return user ? user.credits : 0;
}

module.exports = { createUser, getUserById, getUserByEmail, getUserByApiKey, useCredit, addCredits, isPro, getCredits };
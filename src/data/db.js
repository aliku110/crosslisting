const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const LISTINGS_FILE = path.join(DATA_DIR, 'listings.json');
const SUBSCRIPTIONS_FILE = path.join(DATA_DIR, 'subscriptions.json');

let data = { users: [], listings: [], subscriptions: [] };

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadJSON(file, def) {
  try {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf-8'));
    }
  } catch (e) {
    console.warn(`⚠️  Could not load ${file}, starting fresh`);
  }
  return def;
}

function saveJSON(file, obj) {
  fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf-8');
}

function initDB() {
  ensureDir();
  data.users = loadJSON(USERS_FILE, []);
  data.listings = loadJSON(LISTINGS_FILE, []);
  data.subscriptions = loadJSON(SUBSCRIPTIONS_FILE, []);
  console.log(`✅ Database loaded (${data.users.length} users, ${data.listings.length} listings, ${data.subscriptions.length} subs)`);
}

function syncDB() {
  saveJSON(USERS_FILE, data.users);
  saveJSON(LISTINGS_FILE, data.listings);
  saveJSON(SUBSCRIPTIONS_FILE, data.subscriptions);
}

function getUsers() { return data.users; }
function getListings() { return data.listings; }
function getSubscriptions() { return data.subscriptions; }

// Auto-save on mutations (simple but works for low traffic)
const saveInterval = setInterval(syncDB, 5000); // every 5s

module.exports = { initDB, syncDB, getUsers, getListings, getSubscriptions, data };
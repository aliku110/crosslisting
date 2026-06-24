const OpenAI = require('openai');

let client;

function initAI() {
  const baseURL = process.env.AI_BASE_URL || 'https://api.deepseek.com';
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    console.warn('⚠️  AI_API_KEY not set — AI generation will fail');
    return;
  }
  client = new OpenAI({ baseURL, apiKey });
  console.log(`✅ AI client initialized (${baseURL})`);
}

function getAIClient() {
  if (!client) initAI();
  return client;
}

const SYSTEM_PROMPT = `You are an expert e-commerce copywriter specializing in cross-border product listings.
Generate professional, SEO-optimized product listings in English based on the user's product information.

Output JSON only:
{
  "title": "Product title (max 200 chars, include key keywords)",
  "bullet_points": ["Benefit 1", "Benefit 2", "Benefit 3", "Benefit 4", "Benefit 5"],
  "description": "Full product description (2-3 paragraphs, persuasive, include features and benefits)",
  "keywords": ["keyword1", "keyword2", ...]
}

Platform-specific guidelines:
- Amazon: Title max 200 chars, 5 bullet points highlighting features & benefits, description with SEO keywords
- Shopify: Catchy title, bullet points for quick scan, story-driven description
- TikTok Shop: Short punchy title, social-style bullet points, casual but persuasive description
- eBay: Detailed title with specs, bullet points with condition/details, description with policies`;

const PLATFORM_PROMPTS = {
  amazon: 'Write for Amazon marketplace. Include high-volume keywords naturally. Focus on conversion.',
  shopify: 'Write for a Shopify store. Make it brand-friendly and conversion-focused.',
  tiktok: 'Write for TikTok Shop. Trendy, short, engaging. Target younger audience.',
  ebay: 'Write for eBay. Include item specifics naturally. Professional and detailed.',
};

async function generateListing(productInfo, platform, language = 'en') {
  const ai = getAIClient();
  const model = process.env.AI_MODEL || 'deepseek-chat';

  const platformPrompt = PLATFORM_PROMPTS[platform] || PLATFORM_PROMPTS.amazon;
  const langHint = language === 'zh'
    ? 'The user input is in Chinese. Understand the meaning, then generate the English listing output.'
    : '';

  const response = await ai.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `${langHint}\n\nProduct information: ${productInfo}\n\nPlatform: ${platform}\n\n${platformPrompt}\n\nReturn only valid JSON.` }
    ],
    temperature: 0.7,
    max_tokens: 2000,
  });

  const text = response.choices[0]?.message?.content?.trim();
  if (!text) throw new Error('Empty AI response');

  // Extract JSON from response (handles code blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not parse AI response as JSON');

  return JSON.parse(jsonMatch[0]);
}

module.exports = { initAI, generateListing };

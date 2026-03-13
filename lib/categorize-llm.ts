import { getAllCategoryNames } from './categories';

// Dynamic import for OpenAI
let OpenAI: any;
try {
  OpenAI = require('openai').default;
} catch (error) {
  console.warn('OpenAI package not installed. LLM categorization will not work.');
}

export interface LLMCategoryResult {
  category: string;
  subcategory?: string;
  confidence: number;
  reasoning?: string;
}

/**
 * Categorize transaction using LLM (can be called from server or API route)
 */
export async function categorizeWithLLM(
  description: string,
  amount: number
): Promise<LLMCategoryResult> {
  // Check if OpenAI is configured
  if (!process.env.OPENAI_API_KEY || !OpenAI) {
    throw new Error('OpenAI API not configured');
  }

  const categories = getAllCategoryNames();
  
  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
  
  const prompt = `Categorize this bank transaction based on its description.

Transaction Description: "${description}"
Amount: ${amount < 0 ? `-$${Math.abs(amount).toFixed(2)}` : `+$${amount.toFixed(2)}`}

Available Categories: ${categories.join(', ')}

Return ONLY a valid JSON object with this exact structure:
{
  "category": "one of the available categories",
  "subcategory": "specific subcategory within the main category (be specific)",
  "confidence": 0.0-1.0,
  "reasoning": "brief explanation of why this category was chosen"
}

Examples:
- "STARBUCKS #1234" → {"category": "Food & Dining", "subcategory": "Coffee Shops", "confidence": 0.95, "reasoning": "Starbucks is a coffee chain"}
- "AMAZON.COM PURCHASE" → {"category": "Shopping", "subcategory": "Online", "confidence": 0.9, "reasoning": "Amazon is an online retailer"}
- "NETFLIX SUBSCRIPTION" → {"category": "Entertainment", "subcategory": "Streaming", "confidence": 0.98, "reasoning": "Netflix is a streaming service"}
- "CARREFOUR" → {"category": "Food & Dining", "subcategory": "Groceries", "confidence": 0.95, "reasoning": "Carrefour is a French supermarket"}
- "TOTAL STATION" → {"category": "Transportation", "subcategory": "Gas", "confidence": 0.95, "reasoning": "Total is a French gas station"}`;

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "You are a financial transaction categorization expert. Always return valid JSON. Be precise and consistent with category names. Use French context when appropriate."
      },
      {
        role: "user",
        content: prompt
      }
    ],
    response_format: { type: "json_object" },
    temperature: 0.3,
    max_tokens: 200,
  });

  const result = JSON.parse(completion.choices[0].message.content || '{}');
  
  // Validate result
  if (!result.category || !categories.includes(result.category)) {
    throw new Error(`Invalid category returned: ${result.category}`);
  }
  
  // Ensure confidence is a number between 0 and 1
  if (typeof result.confidence !== 'number') {
    result.confidence = 0.7;
  } else {
    result.confidence = Math.max(0, Math.min(1, result.confidence));
  }
  
  return result;
}



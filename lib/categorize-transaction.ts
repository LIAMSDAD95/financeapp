import { getSupabaseServerClient } from './supabase-server';
import { categorizeByRules, normalizeDescription, CategoryResult } from './category-rules';
import { getAllCategoryNames } from './categories';
import { categorizeWithLLM } from './categorize-llm';

/**
 * Main categorization function - tries rules first, then cache, then LLM
 */
export async function categorizeTransaction(
  description: string,
  amount: number,
  userId: string
): Promise<CategoryResult> {
  const supabase = getSupabaseServerClient();
  
  // Step 1: Try rule-based matching (fast, free)
  const ruleResult = categorizeByRules(description, amount);
  if (ruleResult && ruleResult.confidence >= 0.8) {
    // Save to cache for future use
    await saveToCache(supabase, description, ruleResult, userId);
    return ruleResult;
  }
  
  // Step 2: Check cache for similar descriptions
  const normalized = normalizeDescription(description);
  const cached = await checkCache(supabase, normalized, userId);
  if (cached && cached.confidence >= 0.7) {
    return {
      ...cached,
      source: 'cache'
    };
  }
  
  // Step 3: Fallback to LLM (slower, costs money)
  try {
    const llmResult = await categorizeWithLLM(description, amount);
    
    // Save to cache for future use
    await saveToCache(supabase, description, llmResult, userId);
    
    return {
      ...llmResult,
      source: 'llm'
    };
  } catch (error) {
    console.error('LLM categorization error:', error);
    
    // If LLM fails, return rule result even if low confidence, or default
    if (ruleResult) {
      return ruleResult;
    }
    
    return {
      category: 'Other',
      subcategory: 'Uncategorized',
      confidence: 0.3,
      source: 'rules',
      reasoning: 'Failed to categorize, defaulting to Other'
    };
  }
}

/**
 * Check cache for similar transaction descriptions
 */
async function checkCache(
  supabase: any,
  normalizedDescription: string,
  userId: string
): Promise<CategoryResult | null> {
  try {
    const { data, error } = await supabase
      .from('transaction_category_cache')
      .select('*')
      .eq('user_id', userId)
      .limit(100); // Get recent cache entries
    
    if (error || !data || data.length === 0) return null;
    
    // Find similar descriptions (simple string similarity)
    for (const entry of data) {
      const similarity = calculateSimilarity(normalizedDescription, entry.description_pattern);
      if (similarity > 0.7) {
        return {
          category: entry.category,
          subcategory: entry.subcategory,
          confidence: Math.min(0.9, entry.confidence_score * similarity),
          source: 'cache',
          reasoning: `Matched cached pattern: ${entry.description_pattern}`
        };
      }
    }
  } catch (error) {
    console.error('Error checking cache:', error);
  }
  
  return null;
}

/**
 * Save categorization result to cache
 */
async function saveToCache(
  supabase: any,
  description: string,
  result: CategoryResult,
  userId: string
) {
  try {
    const normalized = normalizeDescription(description);
    
    const { error } = await supabase
      .from('transaction_category_cache')
      .upsert({
        user_id: userId,
        description_pattern: normalized,
        category: result.category,
        subcategory: result.subcategory,
        confidence_score: result.confidence,
        usage_count: 1,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,description_pattern',
        ignoreDuplicates: false
      });
    
    if (error) {
      console.error('Error saving to cache:', error);
    }
  } catch (error) {
    console.error('Error in saveToCache:', error);
  }
}

/**
 * Simple string similarity (Jaccard similarity)
 */
function calculateSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) return 0;
  
  const words1 = new Set(str1.split(/\s+/).filter(w => w.length > 0));
  const words2 = new Set(str2.split(/\s+/).filter(w => w.length > 0));
  
  if (words1.size === 0 && words2.size === 0) return 1;
  if (words1.size === 0 || words2.size === 0) return 0;
  
  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);
  
  return union.size > 0 ? intersection.size / union.size : 0;
}


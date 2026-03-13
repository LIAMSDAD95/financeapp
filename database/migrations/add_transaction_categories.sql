-- Migration: Add Transaction Categories Tables
-- Run this in Supabase SQL Editor

-- 1. Create transaction_categories table
CREATE TABLE IF NOT EXISTS transaction_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  statement_id UUID REFERENCES bank_statements(id) ON DELETE CASCADE NOT NULL,
  transaction_index INTEGER NOT NULL,
  category TEXT NOT NULL,
  subcategory TEXT,
  confidence_score FLOAT DEFAULT 0.0 CHECK (confidence_score >= 0.0 AND confidence_score <= 1.0),
  source TEXT NOT NULL CHECK (source IN ('rules', 'cache', 'llm', 'user')),
  ai_model TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(statement_id, transaction_index, user_id)
);

-- 2. Create category cache table (for learning from user corrections)
CREATE TABLE IF NOT EXISTS transaction_category_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  description_pattern TEXT NOT NULL, -- Normalized description
  category TEXT NOT NULL,
  subcategory TEXT,
  confidence_score FLOAT DEFAULT 0.0 CHECK (confidence_score >= 0.0 AND confidence_score <= 1.0),
  usage_count INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  UNIQUE(user_id, description_pattern)
);

-- 3. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_transaction_categories_user ON transaction_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_transaction_categories_statement ON transaction_categories(statement_id, transaction_index);
CREATE INDEX IF NOT EXISTS idx_transaction_categories_category ON transaction_categories(category);
CREATE INDEX IF NOT EXISTS idx_category_cache_user ON transaction_category_cache(user_id);
CREATE INDEX IF NOT EXISTS idx_category_cache_pattern ON transaction_category_cache(description_pattern);

-- 4. Enable Row Level Security
ALTER TABLE transaction_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_category_cache ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for transaction_categories
CREATE POLICY "Users can view own categories" ON transaction_categories
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own categories" ON transaction_categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own categories" ON transaction_categories
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own categories" ON transaction_categories
  FOR DELETE USING (auth.uid() = user_id);

-- 6. RLS Policies for cache
CREATE POLICY "Users can view own cache" ON transaction_category_cache
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own cache" ON transaction_category_cache
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own cache" ON transaction_category_cache
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own cache" ON transaction_category_cache
  FOR DELETE USING (auth.uid() = user_id);

-- 7. Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 8. Triggers to auto-update updated_at
CREATE TRIGGER update_transaction_categories_updated_at
  BEFORE UPDATE ON transaction_categories
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_category_cache_updated_at
  BEFORE UPDATE ON transaction_category_cache
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();


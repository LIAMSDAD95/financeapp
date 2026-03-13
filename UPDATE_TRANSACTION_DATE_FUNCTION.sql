-- First, add the missing UPDATE policy for bank_statements
CREATE POLICY "Users can update own statements"
ON bank_statements FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create a PostgreSQL function to update transaction date in JSONB
-- This is more reliable than updating through the REST API
CREATE OR REPLACE FUNCTION update_transaction_date(
  p_statement_id UUID,
  p_transaction_index INTEGER,
  p_new_date TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_parsed_data JSONB;
  v_transactions JSONB;
  v_updated_transactions JSONB;
BEGIN
  -- Get the current user ID
  v_user_id := auth.uid();
  
  -- Verify the statement belongs to the user and get the parsed_data
  SELECT parsed_data INTO v_parsed_data
  FROM bank_statements
  WHERE id = p_statement_id
    AND user_id = v_user_id;
  
  IF v_parsed_data IS NULL THEN
    RAISE EXCEPTION 'Statement not found or unauthorized';
  END IF;
  
  -- Get the transactions array
  v_transactions := v_parsed_data->'transactions';
  
  IF v_transactions IS NULL OR jsonb_array_length(v_transactions) <= p_transaction_index THEN
    RAISE EXCEPTION 'Invalid transaction index';
  END IF;
  
  -- Update the transaction date using jsonb_set
  v_updated_transactions := jsonb_set(
    v_transactions,
    ARRAY[p_transaction_index::text, 'date'],
    to_jsonb(p_new_date)
  );
  
  -- Update the parsed_data with the new transactions array
  UPDATE bank_statements
  SET parsed_data = jsonb_set(
    parsed_data,
    ARRAY['transactions'],
    v_updated_transactions
  )
  WHERE id = p_statement_id
    AND user_id = v_user_id;
  
  RETURN TRUE;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION update_transaction_date(UUID, INTEGER, TEXT) TO authenticated;


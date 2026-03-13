# Dashboard Setup Instructions

## Database Setup

### 1. Create Bank Statements Table
Run this SQL in your Supabase SQL Editor:

```sql
CREATE TABLE bank_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  parsed_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE bank_statements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own statements"
ON bank_statements FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own statements"
ON bank_statements FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own statements"
ON bank_statements FOR DELETE
USING (auth.uid() = user_id);
```

### 2. Create Storage Bucket
1. Go to Supabase Dashboard → Storage
2. Click "New bucket"
3. Name: `bank-statements`
4. Set to **Private** (not public)
5. Click "Create bucket"

### 3. Set Storage Policies
Run this SQL in your Supabase SQL Editor:

```sql
-- Allow users to upload their own files
CREATE POLICY "Users can upload own files"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'bank-statements' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to read their own files
CREATE POLICY "Users can read own files"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'bank-statements' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own files
CREATE POLICY "Users can delete own files"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'bank-statements' AND
  auth.uid()::text = (storage.foldername(name))[1]
);
```

## Features Implemented

✅ Dashboard layout with navigation (Overview, Transactions, Recurring)
✅ "Spending" title at top right
✅ Upload button for bank statements
✅ File upload functionality (CSV, PDF, TXT)
✅ Bank statement parsing (CSV and TXT supported)
✅ Display uploaded statements
✅ Show transactions from latest statement
✅ Authentication protection
✅ Dark theme matching landing page

## File Format Support

- **CSV**: Fully supported with automatic column detection
- **XLSX/XLS**: Fully supported with automatic column detection (Excel files)
- **TXT**: Basic parsing (may need customization for specific formats)
- **PDF**: File upload works, but parsing not yet implemented (requires additional library)

## Next Steps

1. Run the SQL scripts above in Supabase
2. Create the storage bucket
3. Test the upload functionality
4. Customize the TXT parser if needed for your bank's format
5. Add PDF parsing if needed (install `pdf-parse` or `pdfjs-dist`)


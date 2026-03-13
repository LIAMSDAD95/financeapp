'use server'

import { cookies } from 'next/headers'
import { createServerActionClient } from '@supabase/auth-helpers-nextjs'
import { revalidatePath } from 'next/cache'
import { parseBankStatement } from '@/lib/parseBankStatement'
import { categorizeTransaction } from '@/lib/categorize-transaction'
import { getSupabaseServerClient } from '@/lib/supabase-server'

export async function uploadBankStatement(formData: FormData) {
  const supabase = createServerActionClient({ cookies })

  // Check authentication
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  const file = formData.get('statement') as File

  if (!file) {
    return { error: 'No file provided' }
  }

  // Validate file type
  const allowedTypes = [
    'text/csv',
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
  ]
  const fileType = file.type || file.name.split('.').pop()?.toLowerCase()

  if (
    !allowedTypes.includes(fileType) &&
    !['csv', 'pdf', 'txt', 'xlsx', 'xls'].includes(fileType || '')
  ) {
    return { error: 'Invalid file type. Please upload CSV, XLSX, PDF, or TXT files.' }
  }

  // Validate file size (10MB max)
  const maxSize = 10 * 1024 * 1024 // 10MB
  if (file.size > maxSize) {
    return { error: 'File size exceeds 10MB limit.' }
  }

  try {
    console.log('[uploadBankStatement] starting upload', {
      userId: session.user.id,
      fileName: file.name,
      fileType,
      fileSize: file.size,
    })

    // Upload file to Supabase Storage
    const fileExt = file.name.split('.').pop()
    const fileName = `${session.user.id}/${Date.now()}.${fileExt}`
    const fileBuffer = await file.arrayBuffer()

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('bank-statements')
      .upload(fileName, fileBuffer, {
        contentType: file.type,
        upsert: false,
      })

    if (uploadError) {
      console.error('[uploadBankStatement] storage upload failed', uploadError)
      return { error: `Upload failed: ${uploadError.message}` }
    }

    console.log('[uploadBankStatement] storage upload complete', uploadData)

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from('bank-statements').getPublicUrl(fileName)

    // Parse the file
    let parsedData = null
    try {
      // For XLSX files, we need ArrayBuffer; for others, use text
      if (fileType === 'xlsx' || fileType === 'xls' || fileType.includes('spreadsheet') || fileType.includes('excel')) {
        const fileBuffer = await file.arrayBuffer()
        parsedData = await parseBankStatement(fileBuffer, fileType)
      } else {
        const fileText = await file.text()
        parsedData = await parseBankStatement(fileText, fileType)
      }
      console.log('[uploadBankStatement] parsing complete', {
        hasTransactions: Boolean(parsedData?.transactions?.length),
        transactionCount: parsedData?.transactions?.length || 0,
      })
    } catch (parseError) {
      console.error('Parse error:', parseError)
      // Continue even if parsing fails - we still store the file
    }

    // Store metadata in database
    const { data: insertedStatement, error: dbError } = await supabase
      .from('bank_statements')
      .insert({
        user_id: session.user.id,
        file_name: file.name,
        file_url: publicUrl,
        file_type: fileType,
        parsed_data: parsedData,
      })
      .select()
      .single()

    if (dbError) {
      console.error('[uploadBankStatement] database insert failed', dbError)
      // If database insert fails, try to delete the uploaded file
      await supabase.storage.from('bank-statements').remove([fileName])
      return { error: `Database error: ${dbError.message}` }
    }

    console.log('[uploadBankStatement] completed successfully', {
      statementIdInserted: insertedStatement?.id || fileName,
    })

    revalidatePath('/dashboard')
    return { 
      success: true, 
      message: 'File uploaded successfully!',
      statementId: insertedStatement?.id 
    }
  } catch (error: any) {
    console.error('[uploadBankStatement] unexpected error', error)
    return { error: `Upload failed: ${error.message}` }
  }
}

export async function getBankStatements() {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated', data: [] }
  }

  const { data, error } = await supabase
    .from('bank_statements')
    .select('*')
    .eq('user_id', session.user.id)
    .order('uploaded_at', { ascending: false })

  if (error) {
    return { error: error.message, data: [] }
  }

  return { data: data || [], error: null }
}

export async function deleteBankStatement(statementId: string) {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    // First, get the statement to find the file URL
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('file_url, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found' }
    }

    // Verify the statement belongs to the current user
    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized' }
    }

    // Delete the file from storage if it exists
    if (statement.file_url) {
      // Extract file path from URL
      const urlParts = statement.file_url.split('/')
      const fileName = urlParts[urlParts.length - 1]
      const filePath = `${session.user.id}/${fileName}`
      
      await supabase.storage.from('bank-statements').remove([filePath])
    }

    // Delete from database
    const { error: deleteError } = await supabase
      .from('bank_statements')
      .delete()
      .eq('id', statementId)
      .eq('user_id', session.user.id)

    if (deleteError) {
      return { error: `Delete failed: ${deleteError.message}` }
    }

    revalidatePath('/dashboard')
    return { success: true, message: 'Statement deleted successfully!' }
  } catch (error: any) {
    return { error: `Delete failed: ${error.message}` }
  }
}

export async function deleteTransaction(statementId: string, transactionIndex: number) {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    // Get the statement
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('parsed_data, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found' }
    }

    // Verify the statement belongs to the current user
    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized' }
    }

    // Remove the transaction from the array
    const transactions = statement.parsed_data?.transactions || []
    if (transactionIndex >= 0 && transactionIndex < transactions.length) {
      transactions.splice(transactionIndex, 1)
      
      // Update the statement with the modified transactions
      const { error: updateError } = await supabase
        .from('bank_statements')
        .update({
          parsed_data: {
            ...statement.parsed_data,
            transactions: transactions,
          },
        })
        .eq('id', statementId)
        .eq('user_id', session.user.id)

      if (updateError) {
        return { error: `Delete failed: ${updateError.message}` }
      }

      revalidatePath('/dashboard/transactions')
      revalidatePath('/dashboard')
      return { success: true, message: 'Transaction deleted successfully!' }
    } else {
      return { error: 'Invalid transaction index' }
    }
  } catch (error: any) {
    return { error: `Delete failed: ${error.message}` }
  }
}

export async function updateTransactionDate(statementId: string, transactionIndex: number, newDate: string) {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    console.log('updateTransactionDate: Calling PostgreSQL function', {
      statementId,
      transactionIndex,
      newDate,
    })

    // Use the PostgreSQL function to update the transaction date
    // This is more reliable than updating JSONB through the REST API
    const { data, error } = await supabase.rpc('update_transaction_date', {
      p_statement_id: statementId,
      p_transaction_index: transactionIndex,
      p_new_date: newDate,
    })

    if (error) {
      console.error('updateTransactionDate: RPC error', error)
      // If the function doesn't exist, fall back to the old method
      if (error.message.includes('function') && error.message.includes('does not exist')) {
        console.warn('updateTransactionDate: Function not found, you may need to run UPDATE_TRANSACTION_DATE_FUNCTION.sql')
        return { error: 'Database function not found. Please run the SQL setup script in Supabase SQL Editor.' }
      }
      return { error: `Update failed: ${error.message}` }
    }

    console.log('updateTransactionDate: RPC call successful', data)

    // Verify the update by fetching the record
    await new Promise(resolve => setTimeout(resolve, 300))
    const { data: verifyData, error: verifyError } = await supabase
      .from('bank_statements')
      .select('parsed_data')
      .eq('id', statementId)
      .single()

    if (!verifyError && verifyData) {
      const verifyTransaction = verifyData.parsed_data?.transactions?.[transactionIndex]
      if (verifyTransaction && verifyTransaction.date === newDate) {
        console.log('updateTransactionDate: Verified - update successful', verifyTransaction.date)
      } else {
        console.warn('updateTransactionDate: Verification failed', {
          expected: newDate,
          actual: verifyTransaction?.date,
        })
      }
    }

    revalidatePath('/dashboard/transactions')
    revalidatePath('/dashboard')
    return { success: true, message: 'Transaction date updated successfully!' }
  } catch (error: any) {
    console.error('updateTransactionDate: Exception', error)
    return { error: `Update failed: ${error.message}` }
  }
}

export async function addRecurringTransaction(statementId: string, transactionIndex: number, transactionData: any) {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    // Get the statement to find all transactions with the same description
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('parsed_data, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found' }
    }

    // Verify the statement belongs to the current user
    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized' }
    }

    // Helper function to clean transaction descriptions (remove date strings)
    const cleanDescription = (description: string): string => {
      if (!description) return ''
      return description.replace(/\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s*/g, '').trim()
    }

    // Get the target transaction's cleaned description
    const transactions = statement.parsed_data?.transactions || []
    const targetTransaction = transactions[transactionIndex]
    if (!targetTransaction) {
      return { error: 'Transaction not found' }
    }

    const targetDescription = cleanDescription(targetTransaction.description || '')

    // Find all transactions with the same cleaned description
    const matchingIndices: number[] = []
    transactions.forEach((transaction: any, index: number) => {
      const cleanedDesc = cleanDescription(transaction.description || '')
      if (cleanedDesc === targetDescription && cleanedDesc !== '') {
        matchingIndices.push(index)
      }
    })

    if (matchingIndices.length === 0) {
      return { error: 'No matching transactions found' }
    }

    // Check which ones are already recurring
    const { data: existing } = await supabase
      .from('recurring_transactions')
      .select('transaction_index')
      .eq('user_id', session.user.id)
      .eq('statement_id', statementId)
      .in('transaction_index', matchingIndices)

    const existingIndices = new Set(existing?.map((e: any) => e.transaction_index) || [])
    const newIndices = matchingIndices.filter((idx) => !existingIndices.has(idx))

    if (newIndices.length === 0) {
      return { error: 'All matching transactions are already marked as recurring' }
    }

    // Insert all matching transactions as recurring
    const inserts = newIndices.map((idx) => ({
      user_id: session.user.id,
      statement_id: statementId,
      transaction_index: idx,
      transaction_data: transactions[idx],
    }))

    const { error: insertError } = await supabase
      .from('recurring_transactions')
      .insert(inserts)

    if (insertError) {
      return { error: `Failed to add recurring transactions: ${insertError.message}` }
    }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/transactions')
    return { 
      success: true, 
      message: `${newIndices.length} transaction${newIndices.length > 1 ? 's' : ''} marked as recurring!` 
    }
  } catch (error: any) {
    return { error: `Failed to add recurring transaction: ${error.message}` }
  }
}

export async function removeRecurringTransaction(statementId: string, transactionIndex: number) {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    // Get the statement to find all transactions with the same description
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('parsed_data, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found' }
    }

    // Verify the statement belongs to the current user
    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized' }
    }

    // Helper function to clean transaction descriptions (remove date strings)
    const cleanDescription = (description: string): string => {
      if (!description) return ''
      return description.replace(/\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s*/g, '').trim()
    }

    // Get the target transaction's cleaned description
    const transactions = statement.parsed_data?.transactions || []
    const targetTransaction = transactions[transactionIndex]
    if (!targetTransaction) {
      return { error: 'Transaction not found' }
    }

    const targetDescription = cleanDescription(targetTransaction.description || '')

    // Find all transactions with the same cleaned description
    const matchingIndices: number[] = []
    transactions.forEach((transaction: any, index: number) => {
      const cleanedDesc = cleanDescription(transaction.description || '')
      if (cleanedDesc === targetDescription && cleanedDesc !== '') {
        matchingIndices.push(index)
      }
    })

    if (matchingIndices.length === 0) {
      return { error: 'No matching transactions found' }
    }

    // Remove all matching transactions from recurring
    const { error: deleteError } = await supabase
      .from('recurring_transactions')
      .delete()
      .eq('user_id', session.user.id)
      .eq('statement_id', statementId)
      .in('transaction_index', matchingIndices)

    if (deleteError) {
      return { error: `Failed to remove recurring transactions: ${deleteError.message}` }
    }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/transactions')
    return { 
      success: true, 
      message: `${matchingIndices.length} transaction${matchingIndices.length > 1 ? 's' : ''} removed from recurring!` 
    }
  } catch (error: any) {
    return { error: `Failed to remove recurring transaction: ${error.message}` }
  }
}

export async function getRecurringTransactions(userId?: string) {
  const supabase = createServerActionClient({ cookies })

  let targetUserId = userId
  if (!targetUserId) {
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return { error: 'Not authenticated', data: [] }
    }
    targetUserId = session.user.id
  }

  const { data, error } = await supabase
    .from('recurring_transactions')
    .select('*')
    .eq('user_id', targetUserId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching recurring transactions:', error)
    return { error: error.message, data: [] }
  }

  return { data: data || [], error: null }
}

export async function checkIfRecurring(statementId: string, transactionIndex: number) {
  const supabase = createServerActionClient({ cookies })

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated', isRecurring: false }
  }

  try {
    // Get the statement to find all transactions with the same description
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('parsed_data, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found', isRecurring: false }
    }

    // Verify the statement belongs to the current user
    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized', isRecurring: false }
    }

    // Helper function to clean transaction descriptions (remove date strings)
    const cleanDescription = (description: string): string => {
      if (!description) return ''
      return description.replace(/\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s*/g, '').trim()
    }

    // Get the target transaction's cleaned description
    const transactions = statement.parsed_data?.transactions || []
    const targetTransaction = transactions[transactionIndex]
    if (!targetTransaction) {
      return { error: 'Transaction not found', isRecurring: false }
    }

    const targetDescription = cleanDescription(targetTransaction.description || '')

    // Find all transactions with the same cleaned description
    const matchingIndices: number[] = []
    transactions.forEach((transaction: any, index: number) => {
      const cleanedDesc = cleanDescription(transaction.description || '')
      if (cleanedDesc === targetDescription && cleanedDesc !== '') {
        matchingIndices.push(index)
      }
    })

    // Check if ANY of the matching transactions is recurring
    const { data, error } = await supabase
      .from('recurring_transactions')
      .select('id')
      .eq('user_id', session.user.id)
      .eq('statement_id', statementId)
      .in('transaction_index', matchingIndices)
      .limit(1)

    if (error && error.code !== 'PGRST116') {
      return { error: error.message, isRecurring: false }
    }

    return { isRecurring: !!data && data.length > 0, error: null }
  } catch (error: any) {
    return { error: error.message, isRecurring: false }
  }
}

/**
 * Categorize a single transaction
 */
export async function categorizeSingleTransaction(
  statementId: string,
  transactionIndex: number
) {
  const supabase = getSupabaseServerClient()
  
  // Check authentication
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    // Get the transaction
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('parsed_data, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found' }
    }

    // Verify ownership
    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized' }
    }

    const transactions = statement.parsed_data?.transactions || []
    const transaction = transactions[transactionIndex]

    if (!transaction) {
      return { error: 'Transaction not found' }
    }

    // Categorize the transaction
    const categoryResult = await categorizeTransaction(
      transaction.description || '',
      transaction.amount || 0,
      session.user.id
    )

    // Save to database
    const { error: dbError } = await supabase
      .from('transaction_categories')
      .upsert({
        user_id: session.user.id,
        statement_id: statementId,
        transaction_index: transactionIndex,
        category: categoryResult.category,
        subcategory: categoryResult.subcategory,
        confidence_score: categoryResult.confidence,
        source: categoryResult.source,
        ai_model: categoryResult.source === 'llm' ? (process.env.OPENAI_MODEL || 'gpt-4o-mini') : null,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'statement_id,transaction_index,user_id'
      })

    if (dbError) {
      return { error: dbError.message }
    }

    revalidatePath('/dashboard/transactions')
    return { data: categoryResult }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Categorize multiple transactions in bulk
 */
export async function categorizeTransactions(
  transactions: Array<{
    description: string
    amount: number
    statementId: string
    transactionIndex: number
  }>
) {
  const supabase = getSupabaseServerClient()
  
  // Check authentication
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  const results = []
  const errors = []

  for (const transaction of transactions) {
    try {
      // Verify statement ownership
      const { data: statement, error: checkError } = await supabase
        .from('bank_statements')
        .select('user_id')
        .eq('id', transaction.statementId)
        .single()

      if (checkError || !statement || statement.user_id !== session.user.id) {
        errors.push({
          transactionIndex: transaction.transactionIndex,
          error: 'Unauthorized or not found'
        })
        continue
      }

      // Categorize the transaction
      const categoryResult = await categorizeTransaction(
        transaction.description,
        transaction.amount,
        session.user.id
      )

      // Save to database
      const { error: dbError } = await supabase
        .from('transaction_categories')
        .upsert({
          user_id: session.user.id,
          statement_id: transaction.statementId,
          transaction_index: transaction.transactionIndex,
          category: categoryResult.category,
          subcategory: categoryResult.subcategory,
          confidence_score: categoryResult.confidence,
          source: categoryResult.source,
          ai_model: categoryResult.source === 'llm' ? (process.env.OPENAI_MODEL || 'gpt-4o-mini') : null,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'statement_id,transaction_index,user_id'
        })

      if (dbError) {
        errors.push({
          transactionIndex: transaction.transactionIndex,
          error: dbError.message
        })
      } else {
        results.push({
          ...transaction,
          ...categoryResult
        })
      }
    } catch (error: any) {
      errors.push({
        transactionIndex: transaction.transactionIndex,
        error: error.message
      })
    }
  }

  revalidatePath('/dashboard/transactions')
  return { 
    data: results,
    errors: errors.length > 0 ? errors : undefined,
    total: transactions.length,
    successful: results.length,
    failed: errors.length
  }
}

/**
 * Get category for a transaction
 */
export async function getTransactionCategory(
  statementId: string,
  transactionIndex: number
) {
  const supabase = getSupabaseServerClient()
  
  // Check authentication
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    const { data, error } = await supabase
      .from('transaction_categories')
      .select('*')
      .eq('user_id', session.user.id)
      .eq('statement_id', statementId)
      .eq('transaction_index', transactionIndex)
      .single()

    if (error && error.code !== 'PGRST116') {
      return { error: error.message }
    }

    return { data: data || null }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Update transaction category (user override)
 */
export async function updateTransactionCategory(
  statementId: string,
  transactionIndex: number,
  category: string,
  subcategory?: string
) {
  const supabase = getSupabaseServerClient()
  
  // Check authentication
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    const { error } = await supabase
      .from('transaction_categories')
      .upsert({
        user_id: session.user.id,
        statement_id: statementId,
        transaction_index: transactionIndex,
        category,
        subcategory,
        confidence_score: 1.0, // User override = 100% confidence
        source: 'user',
        ai_model: null,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'statement_id,transaction_index,user_id'
      })

    if (error) {
      return { error: error.message }
    }

    revalidatePath('/dashboard/transactions')
    return { success: true }
  } catch (error: any) {
    return { error: error.message }
  }
}

/**
 * Update category for all similar transactions (based on description)
 * This applies user corrections across all statements and updates the cache
 */
export async function updateCategoryForSimilarTransactions(
  statementId: string,
  transactionIndex: number,
  category: string,
  subcategory?: string
) {
  const supabase = getSupabaseServerClient()
  
  // Check authentication
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    return { error: 'Not authenticated' }
  }

  try {
    // Get the transaction to find its description
    const { data: statement, error: fetchError } = await supabase
      .from('bank_statements')
      .select('parsed_data, user_id')
      .eq('id', statementId)
      .single()

    if (fetchError || !statement) {
      return { error: 'Statement not found' }
    }

    if (statement.user_id !== session.user.id) {
      return { error: 'Unauthorized' }
    }

    const transactions = statement.parsed_data?.transactions || []
    const targetTransaction = transactions[transactionIndex]

    if (!targetTransaction) {
      return { error: 'Transaction not found' }
    }

    // Helper function to clean transaction descriptions
    const cleanDescription = (description: string): string => {
      if (!description) return ''
      return description.replace(/\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s*/g, '').trim()
    }

    const targetDescription = cleanDescription(targetTransaction.description || '')

    if (!targetDescription) {
      return { error: 'Cannot categorize transaction without description' }
    }

    // Get all statements for this user
    const { data: allStatements, error: allStatementsError } = await supabase
      .from('bank_statements')
      .select('id, parsed_data')
      .eq('user_id', session.user.id)

    if (allStatementsError || !allStatements) {
      return { error: 'Failed to fetch statements' }
    }

    // Find all matching transactions across all statements
    const matchingTransactions: Array<{ statementId: string; transactionIndex: number }> = []

    allStatements.forEach((stmt) => {
      const txs = stmt.parsed_data?.transactions || []
      txs.forEach((tx: any, index: number) => {
        const cleanedDesc = cleanDescription(tx.description || '')
        if (cleanedDesc === targetDescription) {
          matchingTransactions.push({
            statementId: stmt.id,
            transactionIndex: index
          })
        }
      })
    })

    console.log(`Found ${matchingTransactions.length} similar transactions to update`)

    // Update all matching transactions
    const updates = matchingTransactions.map((match) => ({
      user_id: session.user.id,
      statement_id: match.statementId,
      transaction_index: match.transactionIndex,
      category,
      subcategory,
      confidence_score: 1.0, // User override = 100% confidence
      source: 'user',
      ai_model: null,
      updated_at: new Date().toISOString()
    }))

    const { error: upsertError } = await supabase
      .from('transaction_categories')
      .upsert(updates, {
        onConflict: 'statement_id,transaction_index,user_id'
      })

    if (upsertError) {
      return { error: upsertError.message }
    }

    // Update the cache so future transactions with similar descriptions get this category
    const { normalizeDescription } = await import('@/lib/category-rules')
    const normalized = normalizeDescription(targetDescription)

    const { error: cacheError } = await supabase
      .from('transaction_category_cache')
      .upsert({
        user_id: session.user.id,
        description_pattern: normalized,
        category,
        subcategory,
        confidence_score: 1.0,
        usage_count: matchingTransactions.length,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,description_pattern'
      })

    if (cacheError) {
      console.error('Error updating cache:', cacheError)
      // Don't fail the whole operation if cache update fails
    }

    revalidatePath('/dashboard/transactions')
    return { 
      success: true, 
      updatedCount: matchingTransactions.length,
      description: targetDescription 
    }
  } catch (error: any) {
    return { error: error.message }
  }
}

export async function getTransactionCategories(userId: string) {
  const supabase = getSupabaseServerClient()
  
  const { data, error } = await supabase
    .from('transaction_categories')
    .select('*')
    .eq('user_id', userId)

  if (error) {
    console.error('Error fetching all transaction categories:', error)
    return { error: error.message, data: null }
  }
  
  return { data, error: null }
}


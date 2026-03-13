import { NextRequest, NextResponse } from 'next/server'
import { uploadBankStatement, categorizeTransactions } from '../actions'
import { createServerActionClient } from '@supabase/auth-helpers-nextjs'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const result = await uploadBankStatement(formData)

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    // Automatically categorize transactions from the uploaded statement
    if (result.statementId) {
      const supabase = createServerActionClient({ cookies })
      const { data: { session } } = await supabase.auth.getSession()
      
      if (session) {
        const { data: statement, error: stmtError } = await supabase
          .from('bank_statements')
          .select('parsed_data')
          .eq('id', result.statementId)
          .single()

        if (!stmtError && statement?.parsed_data?.transactions) {
          const transactions = statement.parsed_data.transactions.map((tx: any, index: number) => ({
            description: tx.description || '',
            amount: tx.amount || 0,
            statementId: result.statementId,
            transactionIndex: index
          }))

          // Categorize in background (don't wait for completion)
          categorizeTransactions(transactions).catch(err => {
            console.error('Background categorization failed:', err)
          })
        }
      }
    }

    return NextResponse.json({ success: true, message: result.message })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Upload failed' }, { status: 500 })
  }
}



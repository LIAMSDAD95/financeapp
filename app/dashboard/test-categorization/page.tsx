'use client'

import { useState, useEffect } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { categorizeByRules } from '@/lib/category-rules'

interface Transaction {
  description: string
  amount: number
  statementId: string
  index: number
}

export default function TestCategorizationPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [testResults, setTestResults] = useState<Record<number, any>>({})
  const supabase = createClientComponentClient()

  useEffect(() => {
    fetchTransactions()
  }, [])

  const fetchTransactions = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data: statements } = await supabase
        .from('bank_statements')
        .select('*')
        .eq('user_id', session.user.id)
        .order('uploaded_at', { ascending: false })
        .limit(1)

      if (statements && statements[0]) {
        const txs = statements[0].parsed_data?.transactions || []
        const mapped = txs.slice(0, 10).map((tx: any, index: number) => ({
          description: tx.description || '',
          amount: tx.amount || 0,
          statementId: statements[0].id,
          index
        }))
        setTransactions(mapped)
      }
    } catch (error) {
      console.error('Error fetching transactions:', error)
    } finally {
      setLoading(false)
    }
  }

  const testRuleBasedCategorization = (index: number) => {
    const tx = transactions[index]
    const result = categorizeByRules(tx.description, tx.amount)
    setTestResults({ ...testResults, [index]: { type: 'rules', ...result } })
  }

  const testServerAction = async (index: number) => {
    const tx = transactions[index]
    setTestResults({ ...testResults, [index]: { type: 'loading', message: 'Categorizing...' } })
    
    try {
      const response = await fetch('/api/categorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: tx.description, amount: tx.amount })
      })
      
      const result = await response.json()
      setTestResults({ ...testResults, [index]: { type: 'llm', ...result } })
    } catch (error: any) {
      setTestResults({ ...testResults, [index]: { type: 'error', message: error.message } })
    }
  }

  if (loading) {
    return (
      <div className="p-8">
        <h1 className="text-2xl font-bold mb-4">Test Categorization</h1>
        <p>Loading transactions...</p>
      </div>
    )
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Test Transaction Categorization</h1>
      
      <div className="mb-6 p-4 bg-blue-50 rounded-lg">
        <h2 className="font-semibold mb-2">Instructions:</h2>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li><strong>Test Rules</strong> - Uses local pattern matching (instant, free)</li>
          <li><strong>Test LLM</strong> - Calls OpenAI API (slower, costs money)</li>
        </ul>
      </div>

      {transactions.length === 0 ? (
        <p className="text-gray-600">No transactions found. Upload a bank statement first.</p>
      ) : (
        <div className="space-y-4">
          {transactions.map((tx, index) => (
            <div key={index} className="border border-gray-300 rounded-lg p-4 bg-white">
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{tx.description}</p>
                  <p className="text-sm text-gray-600">
                    Amount: {tx.amount < 0 ? '-' : '+'}{Math.abs(tx.amount).toFixed(2)} €
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => testRuleBasedCategorization(index)}
                    className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
                  >
                    Test Rules
                  </button>
                  <button
                    onClick={() => testServerAction(index)}
                    className="px-3 py-1 bg-green-500 text-white rounded text-sm hover:bg-green-600"
                  >
                    Test LLM
                  </button>
                </div>
              </div>

              {testResults[index] && (
                <div className="mt-3 p-3 bg-gray-50 rounded border border-gray-200">
                  <p className="text-xs font-semibold text-gray-600 mb-1">
                    {testResults[index].type === 'rules' && '🔧 Rule-Based Result'}
                    {testResults[index].type === 'llm' && '🤖 LLM Result'}
                    {testResults[index].type === 'cache' && '💾 Cache Result'}
                    {testResults[index].type === 'loading' && '⏳ Loading...'}
                    {testResults[index].type === 'error' && '❌ Error'}
                  </p>
                  {testResults[index].category && (
                    <>
                      <p className="text-sm">
                        <strong>Category:</strong> {testResults[index].category}
                      </p>
                      {testResults[index].subcategory && (
                        <p className="text-sm">
                          <strong>Subcategory:</strong> {testResults[index].subcategory}
                        </p>
                      )}
                      <p className="text-sm">
                        <strong>Confidence:</strong> {(testResults[index].confidence * 100).toFixed(0)}%
                      </p>
                      {testResults[index].reasoning && (
                        <p className="text-sm text-gray-600 mt-1">
                          <strong>Reasoning:</strong> {testResults[index].reasoning}
                        </p>
                      )}
                      {testResults[index].source && (
                        <p className="text-xs text-gray-500 mt-1">
                          Source: {testResults[index].source}
                        </p>
                      )}
                    </>
                  )}
                  {testResults[index].message && (
                    <p className="text-sm">{testResults[index].message}</p>
                  )}
                  {testResults[index].error && (
                    <p className="text-sm text-red-600">{testResults[index].error}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}



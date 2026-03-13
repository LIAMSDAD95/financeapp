'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Space_Grotesk } from 'next/font/google'
import { deleteBankStatement, getRecurringTransactions, getTransactionCategories } from './actions'
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts'
import { Card, CardContent, CardHeader, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { 
  Trash2, 
  FileText, 
  UtensilsCrossed, 
  ShoppingBag, 
  Car, 
  Zap, 
  Tv, 
  Heart, 
  Plane, 
  Sparkles, 
  GraduationCap, 
  Gift, 
  TrendingUp, 
  ArrowLeftRight, 
  Package 
} from 'lucide-react'
import { toast } from 'sonner'
import { CATEGORIES } from '@/lib/categories'

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
})

// Helper function to get category icon
const getCategoryIcon = (categoryName: string) => {
  const iconProps = { className: "w-4 h-4 flex-shrink-0" }
  
  switch (categoryName) {
    case 'Food & Dining':
      return <UtensilsCrossed {...iconProps} />
    case 'Shopping':
      return <ShoppingBag {...iconProps} />
    case 'Transportation':
      return <Car {...iconProps} />
    case 'Bills & Utilities':
      return <Zap {...iconProps} />
    case 'Entertainment':
      return <Tv {...iconProps} />
    case 'Healthcare':
      return <Heart {...iconProps} />
    case 'Travel':
      return <Plane {...iconProps} />
    case 'Personal Care':
      return <Sparkles {...iconProps} />
    case 'Education':
      return <GraduationCap {...iconProps} />
    case 'Gifts & Donations':
      return <Gift {...iconProps} />
    case 'Income':
      return <TrendingUp {...iconProps} />
    case 'Transfer':
      return <ArrowLeftRight {...iconProps} />
    case 'Other':
    default:
      return <Package {...iconProps} />
  }
}

interface BankStatement {
  id: string
  file_name: string
  file_type: string
  uploaded_at: string
  parsed_data: any
}

interface TransactionEntry {
  date: string
  description: string
  amount: number
  statementId?: string
  transactionIndex?: number
}

interface RecurringTransaction {
  id: string
  statement_id: string
  transaction_index: number
  transaction_data: any
  created_at: string
}

export default function DashboardPage() {
  const [statements, setStatements] = useState<BankStatement[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [comparisonMonth, setComparisonMonth] = useState<string>('')
  const [recurringTransactions, setRecurringTransactions] = useState<RecurringTransaction[]>([])
  const [categories, setCategories] = useState<Record<string, any>>({})
  const [categoryView, setCategoryView] = useState<'expenses' | 'budget'>('expenses')
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClientComponentClient()

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error || !session) {
        router.push('/auth')
        return
      }
      setUser(session.user)
      fetchStatements()
      fetchRecurringTransactions()
      fetchCategories()
    }
    checkAuth()
    
    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user)
        fetchStatements()
      } else {
        router.push('/auth')
      }
    })

    // Listen for statement upload events
    const handleStatementUploaded = () => {
      fetchStatements()
      fetchRecurringTransactions()
      fetchCategories()
    }
    window.addEventListener('statementUploaded', handleStatementUploaded)

    // Listen for recurring transaction updates
    const handleRecurringUpdated = () => {
      fetchRecurringTransactions()
    }
    window.addEventListener('recurringTransactionUpdated', handleRecurringUpdated)

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('statementUploaded', handleStatementUploaded)
      window.removeEventListener('recurringTransactionUpdated', handleRecurringUpdated)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchStatements = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        setLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('bank_statements')
        .select('*')
        .eq('user_id', session.user.id)
        .order('uploaded_at', { ascending: false })

      if (error) {
        console.error('Error fetching statements:', error)
      } else {
        setStatements(data || [])
      }
    } catch (error) {
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchRecurringTransactions = async () => {
    try {
      const result = await getRecurringTransactions()
      if (!result.error && result.data) {
        setRecurringTransactions(result.data)
      }
    } catch (error) {
      console.error('Error fetching recurring transactions:', error)
    }
  }

  const fetchCategories = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data, error } = await supabase
        .from('transaction_categories')
        .select('*')
        .eq('user_id', session.user.id)

      if (error) {
        console.error('Error fetching categories:', error)
      } else {
        const categoryMap: Record<string, any> = {}
        data?.forEach(cat => {
          categoryMap[`${cat.statement_id}-${cat.transaction_index}`] = cat
        })
        setCategories(categoryMap)
      }
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }

  const latestStatement = statements[0]
  const transactions = latestStatement?.parsed_data?.transactions || []

  const allTransactions = useMemo<TransactionEntry[]>(() => {
    return statements.flatMap((statement) =>
      (statement.parsed_data?.transactions || []).map((transaction: TransactionEntry, index: number) => ({
        ...transaction,
        statementId: statement.id,
        transactionIndex: index,
      }))
    )
  }, [statements])
  
  // Helper function to clean transaction descriptions (remove date strings)
  const cleanTransactionDescription = (description: string): string => {
    if (!description) return ''
    // Remove date patterns like "20/08/25", "20-08-25", "20/08/2025", etc.
    return description.replace(/\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s*/g, '').trim()
  }

  // Create a Set of recurring transaction keys for quick lookup
  const recurringTransactionsSet = useMemo(() => {
    const set = new Set<string>()
    recurringTransactions.forEach((recurring) => {
      set.add(`${recurring.statement_id}-${recurring.transaction_index}`)
    })
    return set
  }, [recurringTransactions])

  // Create a Set of cleaned descriptions that are recurring
  const recurringDescriptionsSet = useMemo(() => {
    const set = new Set<string>()
    recurringTransactions.forEach((recurring) => {
      if (recurring.transaction_data?.description) {
        const cleanedDesc = cleanTransactionDescription(recurring.transaction_data.description)
        if (cleanedDesc) {
          set.add(cleanedDesc)
        }
      }
    })
    return set
  }, [recurringTransactions])

  const getDaysInMonth = (monthYear: string): number => {
    if (!monthYear) return 31
    const [year, month] = monthYear.split('-')
    if (!year || !month) return 31
    return new Date(parseInt(year), parseInt(month), 0).getDate()
  }

  const parseDateString = (dateString: string): Date | null => {
    if (!dateString || dateString === 'N/A') return null
    const cleanDate = dateString.trim()
    const parts = cleanDate.split(/[\/\-\.\s]+/)

    if (parts.length >= 3) {
      const day = parseInt(parts[0])
      const month = parseInt(parts[1])
      let year = parseInt(parts[2])
      if (year < 100) {
        year = year < 50 ? 2000 + year : 1900 + year
      }
      if (!isNaN(day) && !isNaN(month) && !isNaN(year) && month >= 1 && month <= 12) {
        const parsed = new Date(year, month - 1, day)
        if (!isNaN(parsed.getTime())) {
          return parsed
        }
      }
    }

    const date = new Date(cleanDate)
    return isNaN(date.getTime()) ? null : date
  }

  const getMonthYear = (dateString: string): string => {
    const date = parseDateString(dateString)
    if (!date) return ''
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    return `${year}-${month}`
  }

  // Get last 4 transactions sorted by date (most recent first)
  const last4Transactions = useMemo(() => {
    const sorted = [...allTransactions].sort((a, b) => {
      const dateA = parseDateString(a.date)
      const dateB = parseDateString(b.date)
      if (!dateA || !dateB) return 0
      return dateB.getTime() - dateA.getTime()
    })
    return sorted.slice(0, 4)
  }, [allTransactions])

  const availableMonths = useMemo(() => {
    const months = new Set<string>()
    allTransactions.forEach((transaction) => {
      const monthYear = getMonthYear(transaction.date)
      if (monthYear) {
        months.add(monthYear)
      }
    })
    return Array.from(months).sort().reverse()
  }, [allTransactions])

  const latestMonth = availableMonths[0] || ''
  const comparisonMonthOptions = availableMonths.filter((month) => month !== latestMonth)

  useEffect(() => {
    if (!comparisonMonth && comparisonMonthOptions.length > 0) {
      setComparisonMonth(comparisonMonthOptions[0])
    } else if (comparisonMonth && !comparisonMonthOptions.includes(comparisonMonth)) {
      setComparisonMonth(comparisonMonthOptions[0] || '')
    }
  }, [comparisonMonthOptions, comparisonMonth])

  const calculateMonthlySpending = (monthYear: string): number => {
    if (!monthYear) return 0
    return allTransactions.reduce((sum, transaction) => {
      if (getMonthYear(transaction.date) === monthYear) {
        const amount = typeof transaction.amount === 'number' ? transaction.amount : parseFloat(transaction.amount as any)
        if (!isNaN(amount) && amount < 0) {
          return sum + Math.abs(amount)
        }
      }
      return sum
    }, 0)
  }

  const calculateMonthlyIncome = (monthYear: string): number => {
    if (!monthYear) return 0
    return allTransactions.reduce((sum, transaction) => {
      if (getMonthYear(transaction.date) === monthYear) {
        const amount = typeof transaction.amount === 'number' ? transaction.amount : parseFloat(transaction.amount as any)
        if (!isNaN(amount) && amount > 0) {
          return sum + amount
        }
      }
      return sum
    }, 0)
  }

  const latestMonthSpending = useMemo(
    () => calculateMonthlySpending(latestMonth),
    [latestMonth, allTransactions]
  )

  const latestMonthIncome = useMemo(
    () => calculateMonthlyIncome(latestMonth),
    [latestMonth, allTransactions]
  )

  const selectedComparisonMonth =
    comparisonMonth && comparisonMonthOptions.includes(comparisonMonth)
      ? comparisonMonth
      : comparisonMonthOptions[0] || ''

  const comparisonMonthSpending = useMemo(
    () => calculateMonthlySpending(selectedComparisonMonth),
    [selectedComparisonMonth, allTransactions]
  )

  // Calculate category breakdown for current month
  const categoryBreakdown = useMemo(() => {
    const breakdown: Record<string, { amount: number; count: number; color: string }> = {}
    let totalExpenses = 0

    allTransactions.forEach((tx) => {
      // Only count expenses (negative amounts)
      if (tx.amount >= 0) return
      
      // Only count current month transactions
      const txMonth = getMonthYear(tx.date)
      if (txMonth !== latestMonth) return

      const key = `${tx.statementId}-${tx.transactionIndex}`
      const category = categories[key]
      
      if (category) {
        const categoryName = category.category
        const amount = Math.abs(tx.amount)
        
        if (!breakdown[categoryName]) {
          const categoryDef = Object.values(CATEGORIES).find(c => c.name === categoryName)
          breakdown[categoryName] = {
            amount: 0,
            count: 0,
            color: categoryDef?.color || '#9CA3AF'
          }
        }
        
        breakdown[categoryName].amount += amount
        breakdown[categoryName].count += 1
        totalExpenses += amount
      }
    })

    // Convert to array and calculate percentages
    const data = Object.entries(breakdown)
      .map(([name, data]) => ({
        name,
        value: data.amount,
        count: data.count,
        percentage: totalExpenses > 0 ? (data.amount / totalExpenses) * 100 : 0,
        color: data.color
      }))
      .sort((a, b) => b.value - a.value)

    return { data, total: totalExpenses }
  }, [allTransactions, categories, latestMonth])

  const calculateRunningSumSeries = (monthYear: string) => {
    if (!monthYear) return []
    const daysInMonth = getDaysInMonth(monthYear)
    const dailyTotals = Array(daysInMonth).fill(0)

    allTransactions.forEach((transaction) => {
      if (getMonthYear(transaction.date) === monthYear) {
        const date = parseDateString(transaction.date)
        if (!date) return
        const amount = typeof transaction.amount === 'number' ? transaction.amount : parseFloat(transaction.amount as any)
        if (isNaN(amount) || amount >= 0) return
        const day = date.getDate()
        dailyTotals[day - 1] += Math.abs(amount)
      }
    })

    let runningTotal = 0
    return dailyTotals.map((value, index) => {
      runningTotal += value
      return { day: index + 1, value: runningTotal }
    })
  }

  const latestSeries = useMemo(
    () => calculateRunningSumSeries(latestMonth),
    [latestMonth, allTransactions]
  )

  const comparisonSeries = useMemo(
    () => calculateRunningSumSeries(selectedComparisonMonth),
    [selectedComparisonMonth, allTransactions]
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  const formatMonthYear = (monthYear: string): string => {
    if (!monthYear) return 'N/A'
    const [year, month] = monthYear.split('-')
    const date = new Date(parseInt(year), parseInt(month) - 1)
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }

  const formatCurrency = (value: number) => {
    return `${value.toFixed(2)} €`
  }

  const spendingDelta =
    comparisonMonthSpending > 0
      ? ((latestMonthSpending - comparisonMonthSpending) / comparisonMonthSpending) * 100
      : null

  const handleDelete = async (statementId: string) => {
    if (!confirm('Are you sure you want to delete this bank statement?')) {
      return
    }

    const result = await deleteBankStatement(statementId)
    
    if (result.error) {
      toast.error('Failed to delete statement', {
        description: result.error
      })
    } else {
      toast.success('Statement deleted successfully')
      fetchStatements()
      router.refresh()
    }
  }

  return (
    <div className={`${spaceGrotesk.className} space-y-6`}>
      <div>
        <h2 className="text-3xl font-bold mb-2">Overview</h2>
        <p className="text-muted-foreground">View your spending and transactions</p>
      </div>

      {statements.length === 0 ? (
        <Card>
          <CardContent className="pt-12 pb-12 text-center">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Bank Statements</h3>
            <p className="text-muted-foreground mb-6">
              Upload your first bank statement to get started tracking your spending.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {latestMonth && (
            <>
            <div className="flex gap-3 items-start">
              <Card className="w-[75%]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                  <div className="space-y-1">
                    <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">MONTHLY SPENDING</p>
                    <CardDescription className="text-sm">
                      Track your expenses over time
                    </CardDescription>
                  </div>
                  {comparisonMonthOptions.length > 0 && (
                    <Select value={selectedComparisonMonth} onValueChange={setComparisonMonth}>
                      <SelectTrigger className="w-[180px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {comparisonMonthOptions.map((month) => (
                          <SelectItem key={month} value={month}>
                            {formatMonthYear(month)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-end justify-between mb-6">
                    <div className="space-y-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <div className="h-2 w-2 rounded-full" style={{ backgroundColor: '#1e40af' }} />
                          <p className="text-xs text-muted-foreground">{formatMonthYear(latestMonth)}</p>
                        </div>
                        <p className="text-3xl font-bold tracking-tight">{formatCurrency(latestMonthSpending)}</p>
                        {spendingDelta !== null && (
                          <p className={`mt-1 text-sm font-medium flex items-center gap-1 ${
                            spendingDelta >= 0 ? 'text-red-600 dark:text-red-500' : 'text-green-600 dark:text-green-500'
                          }`}>
                            <span>{spendingDelta >= 0 ? '↑' : '↓'}</span>
                            <span>{Math.abs(spendingDelta).toFixed(1)}% from last period</span>
                          </p>
                        )}
                      </div>
                    </div>
                    
                    {comparisonMonthOptions.length > 0 && (
                      <div className="text-right">
                        <div className="flex items-center gap-2 mb-1 justify-end">
                          <div className="h-2 w-2 rounded-full" style={{ backgroundColor: '#94a3b8' }} />
                          <p className="text-xs text-muted-foreground">{formatMonthYear(selectedComparisonMonth)}</p>
                        </div>
                        <p className="text-2xl font-semibold text-muted-foreground">
                          {formatCurrency(comparisonMonthSpending)}
                        </p>
                      </div>
                    )}
                  </div>
                <LineChart
                  series={[
                    {
                      name: formatMonthYear(latestMonth),
                      color: '#1e40af', // Darker blue for recent month
                      data: latestSeries,
                    },
                    {
                      name: formatMonthYear(selectedComparisonMonth),
                      color: '#94a3b8', // Lighter slate for comparison
                      data: comparisonSeries,
                    },
                  ]}
                  days={Math.max(getDaysInMonth(latestMonth), getDaysInMonth(selectedComparisonMonth))}
                />
                </CardContent>
              </Card>

              <div className="w-[25%] flex flex-col gap-6">
                {/* Uploaded Statements List */}
                <Card>
                  <CardHeader className="pb-3">
                    <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">UPLOADED STATEMENTS</p>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {statements.map((statement) => (
                        <div
                          key={statement.id}
                          className="flex items-center justify-between p-2 bg-accent/50 rounded-lg"
                        >
                          <div className="flex items-center space-x-2 flex-1 min-w-0">
                            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                              <FileText className="w-4 h-4 text-primary" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{statement.file_name}</p>
                              <p className="text-xs text-muted-foreground">
                                {new Date(statement.uploaded_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 flex-shrink-0">
                            <span className="text-xs text-muted-foreground uppercase">{statement.file_type}</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
                              onClick={() => handleDelete(statement.id)}
                              title="Delete statement"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Income Card */}
                <Card>
                  <CardHeader className="pb-3">
                    <p className="text-sm uppercase tracking-wide text-gray-900 dark:text-gray-400">INCOME {formatMonthYear(latestMonth)}</p>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-xs uppercase text-gray-900 dark:text-gray-400 tracking-wide mb-1">INCOME</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{formatCurrency(latestMonthIncome)}</p>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Bottom Row: Transactions + Recurring (left) and Category Breakdown (right) */}
            <div className="flex gap-3 items-start">
              {/* Left side: Recent and Recurring Transactions */}
              <div className="w-[75%] flex gap-6">
                {/* Recent Transactions Card */}
                <Card className="flex-1">
                  <CardHeader className="pb-3">
                    <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">RECENT TRANSACTIONS</p>
                  </CardHeader>
                  <CardContent className="pt-3">
                  {last4Transactions.length > 0 ? (
                    <>
                      <div className="space-y-3 mb-4">
                        {last4Transactions.map((transaction: any, index: number) => {
                          const isRecurring = (transaction.statementId && transaction.transactionIndex !== undefined 
                            ? recurringTransactionsSet.has(`${transaction.statementId}-${transaction.transactionIndex}`)
                            : false) || (transaction.description && recurringDescriptionsSet.has(cleanTransactionDescription(transaction.description)))
                          const key = `${transaction.statementId}-${transaction.transactionIndex}`
                          const category = categories[key]
                          return (
                            <div key={index} className="flex items-center justify-between py-2 border-b last:border-b-0">
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                {category && (
                                  <div className="flex-shrink-0" style={{ color: Object.values(CATEGORIES).find(c => c.name === category.category)?.color || '#A591BF' }}>
                                    {getCategoryIcon(category.category)}
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate text-gray-900 dark:text-gray-100">
                                    {transaction.description ? cleanTransactionDescription(transaction.description) : 'N/A'}
                                  </p>
                                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{transaction.date || 'N/A'}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                                {isRecurring && (
                                  <div 
                                    title="Recurring transaction"
                                    className="flex items-center justify-center w-5 h-3 rounded-sm flex-shrink-0 border border-blue-500"
                                  >
                                    <svg 
                                      className="w-3 h-3" 
                                      fill="none" 
                                      stroke="hsl(var(--primary))" 
                                      viewBox="0 0 24 24"
                                    >
                                      <path 
                                        strokeLinecap="round" 
                                        strokeLinejoin="round" 
                                        strokeWidth={2.5} 
                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" 
                                      />
                                    </svg>
                                  </div>
                                )}
                                <p className="text-sm text-right text-gray-900 dark:text-gray-100">
                                  {transaction.amount < 0 ? '-' : '+'}{Math.abs(transaction.amount).toFixed(2)} €
                                </p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                      <Button variant="outline" className="w-full bg-white dark:bg-white text-gray-900 hover:bg-gray-100 rounded-xl border-gray-200" asChild>
                        <Link href="/dashboard/transactions">
                          SEE ALL
                        </Link>
                      </Button>
                    </>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">No transactions found</p>
                      <Button variant="outline" className="w-full bg-white dark:bg-white text-gray-900 hover:bg-gray-100 rounded-xl border-gray-200" asChild>
                        <Link href="/dashboard/transactions">
                          SEE ALL
                        </Link>
                      </Button>
                    </div>
                  )}
                  </CardContent>
                </Card>

                {/* Recurring Transactions Card */}
                <Card className="flex-1">
                  <CardHeader className="pb-3">
                    <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">RECURRING TRANSACTIONS</p>
                  </CardHeader>
                  <CardContent className="pt-3">
                  {recurringTransactions.length > 0 ? (
                    <>
                      {/* Filter recurring transactions by latest month */}
                      {(() => {
                        const latestMonthRecurring = recurringTransactions.filter((recurring) => {
                          const transaction = recurring.transaction_data
                          const transactionMonth = getMonthYear(transaction.date)
                          return transactionMonth === latestMonth
                        })
                        
                        const displayedRecurring = latestMonthRecurring.slice(0, 4)
                        
                        return (
                          <>
                            <div className="space-y-3 mb-4">
                              {displayedRecurring.length > 0 ? (
                                displayedRecurring.map((recurring) => {
                                  const transaction = recurring.transaction_data
                                  const key = `${recurring.statement_id}-${recurring.transaction_index}`
                                  const category = categories[key]
                                  return (
                                    <div key={recurring.id} className="flex items-center justify-between py-2 border-b last:border-b-0">
                                      <div className="flex items-center gap-3 flex-1 min-w-0">
                                        {category && (
                                          <div className="flex-shrink-0" style={{ color: Object.values(CATEGORIES).find(c => c.name === category.category)?.color || '#A591BF' }}>
                                            {getCategoryIcon(category.category)}
                                          </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-medium truncate text-gray-900 dark:text-gray-100">
                                            {transaction.description ? cleanTransactionDescription(transaction.description) : 'N/A'}
                                          </p>
                                          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{transaction.date || 'N/A'}</p>
                                        </div>
                                      </div>
                                      <p className="text-sm text-right ml-4 flex-shrink-0 text-gray-900 dark:text-gray-100">
                                        {transaction.amount < 0 ? '-' : '+'}{Math.abs(transaction.amount).toFixed(2)} €
                                      </p>
                                    </div>
                                  )
                                })
                              ) : (
                                <p className="text-sm text-gray-600 dark:text-gray-400 text-center py-4">No recurring transactions in {formatMonthYear(latestMonth)}</p>
                              )}
                            </div>
                            {latestMonthRecurring.length > 4 && (
                              <Button
                                variant="outline"
                                className="w-full bg-white dark:bg-white text-gray-900 hover:bg-gray-100 rounded-xl border-gray-200"
                                asChild
                              >
                                <Link href="/dashboard/recurring">
                                  SEE ALL ({latestMonthRecurring.length})
                                </Link>
                              </Button>
                            )}
                          </>
                        )
                      })()}
                    </>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">No recurring transactions yet</p>
                    </div>
                  )}
                  </CardContent>
                </Card>
              </div>

              {/* Right side: Category Breakdown */}
              <div className="w-[25%]">
                <Card>
                  <CardHeader className="pb-3">
                    <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400 mb-3">CATEGORY BREAKDOWN</p>
                    <div className="flex gap-6 border-b border-gray-200 dark:border-gray-700 justify-center">
                      <button
                        onClick={() => setCategoryView('expenses')}
                        className={`pb-2 text-sm font-medium transition-all relative ${
                          categoryView === 'expenses'
                            ? 'text-gray-900 dark:text-gray-100'
                            : 'text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                      >
                        Expenses
                        {categoryView === 'expenses' && (
                          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900 dark:bg-gray-100" />
                        )}
                      </button>
                      <button
                        onClick={() => setCategoryView('budget')}
                        className={`pb-2 text-sm font-medium transition-all relative ${
                          categoryView === 'budget'
                            ? 'text-gray-900 dark:text-gray-100'
                            : 'text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                      >
                        Budget
                        {categoryView === 'budget' && (
                          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900 dark:bg-gray-100" />
                        )}
                      </button>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-3">
                    {categoryView === 'expenses' ? (
                      categoryBreakdown.data.length > 0 ? (
                        <>
                          {/* Donut Chart */}
                          <div className="relative h-64 mb-6">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={categoryBreakdown.data}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={60}
                                  outerRadius={85}
                                  paddingAngle={2}
                                  dataKey="value"
                                  onMouseEnter={(_, index) => setHoveredCategory(categoryBreakdown.data[index]?.name)}
                                  onMouseLeave={() => setHoveredCategory(null)}
                                  stroke="#ffffff"
                                  strokeWidth={2}
                                >
                                  {categoryBreakdown.data.map((entry, index) => (
                                    <Cell 
                                      key={`cell-${index}`} 
                                      fill={entry.color}
                                      opacity={hoveredCategory === null || hoveredCategory === entry.name ? 1 : 0.25}
                                      className="transition-all duration-200"
                                      style={{ 
                                        filter: hoveredCategory === entry.name ? 'brightness(1.1)' : 'none',
                                        cursor: 'pointer'
                                      }}
                                    />
                                  ))}
                                </Pie>
                              </PieChart>
                            </ResponsiveContainer>
                            
                            {/* Center text */}
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="text-center px-4">
                                {hoveredCategory ? (
                                  <>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-1.5 font-medium uppercase tracking-wide">
                                      {hoveredCategory}
                                    </p>
                                    <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                                      €{categoryBreakdown.data.find(d => d.name === hoveredCategory)?.value.toFixed(0)}
                                    </p>
                                    <p className="text-base font-bold text-gray-900 dark:text-gray-100">
                                      {categoryBreakdown.data.find(d => d.name === hoveredCategory)?.percentage.toFixed(0)}%
                                    </p>
                                  </>
                                ) : (
                                  <>
                                    <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-1">
                                      €{categoryBreakdown.total.toFixed(0)}
                                    </p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                                      Spent this month
                                    </p>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Top Categories List */}
                          <div className="space-y-2.5 mb-4">
                            {categoryBreakdown.data.slice(0, 5).map((category) => (
                              <div 
                                key={category.name} 
                                className="flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-800/50 p-2 -mx-2 rounded-lg transition-all cursor-pointer group"
                                onMouseEnter={() => setHoveredCategory(category.name)}
                                onMouseLeave={() => setHoveredCategory(null)}
                              >
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                  <div className="flex-shrink-0" style={{ color: category.color }}>
                                    {getCategoryIcon(category.name)}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{category.name}</p>
                                    <p className="text-xs text-gray-600 dark:text-gray-400">
                                      {category.percentage.toFixed(0)}% of expenses
                                    </p>
                                  </div>
                                </div>
                                <span className="text-base font-bold text-gray-900 dark:text-gray-100 flex-shrink-0">
                                  €{category.value.toFixed(0)}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* See All Button */}
                          <Button variant="outline" className="w-full bg-white dark:bg-white text-gray-900 hover:bg-gray-100 rounded-xl border-gray-200 text-sm font-medium" asChild>
                            <Link href="/dashboard/transactions">
                              SEE ALL
                            </Link>
                          </Button>
                        </>
                      ) : (
                        <div className="text-center py-12">
                          <p className="text-sm text-gray-600 dark:text-gray-400">No categorized expenses yet</p>
                        </div>
                      )
                    ) : (
                      <div className="text-center py-12">
                        <p className="text-sm text-gray-600 dark:text-gray-400">Budget feature coming soon</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

interface LineChartSeries {
  name: string
  color: string
  data: { day: number; value: number }[]
}

function LineChart({ series, days }: { series: LineChartSeries[]; days: number }) {
  const allValues = series.flatMap((s) => s.data.map((point) => point.value))
  const maxValue = Math.max(...allValues, 1)
  const effectiveDays = Math.max(days, 2)

  if (!allValues.length || maxValue === 0) {
    return (
      <div className="flex items-center justify-center h-[220px]">
        <p className="text-sm text-muted-foreground">Not enough data to display chart.</p>
      </div>
    )
  }

  // Transform data for Recharts - combine both series into one array with day as key
  const chartData = useMemo(() => {
    const dataMap = new Map<number, Record<string, number | string>>()
    
    // Initialize all days
    for (let day = 1; day <= effectiveDays; day++) {
      dataMap.set(day, { day: day.toString() })
    }
    
    // Add series data
    series.forEach((s) => {
      s.data.forEach((point) => {
        const dayData = dataMap.get(point.day) || { day: point.day.toString() }
        dayData[s.name] = point.value
        dataMap.set(point.day, dayData)
      })
    })
    
    return Array.from(dataMap.values()).sort((a, b) => parseInt(a.day as string) - parseInt(b.day as string))
  }, [series, effectiveDays])

  return (
    <div className="w-full">
      <div className="w-full h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 5, right: 10, left: 10, bottom: 5 }}
          >
            <defs>
              {/* Blue gradient shadow for the main line */}
              <linearGradient id="colorLatest" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e40af" stopOpacity={0.5}/>
                <stop offset="30%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="70%" stopColor="#60a5fa" stopOpacity={0.15}/>
                <stop offset="100%" stopColor="#93c5fd" stopOpacity={0.05}/>
              </linearGradient>
              {/* Gradient for comparison line */}
              <linearGradient id="colorComparison" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.2}/>
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity={0.05}/>
              </linearGradient>
            </defs>
            
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke="hsl(var(--border))" 
              vertical={false}
              opacity={0.3}
            />
            
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              interval="preserveStartEnd"
              padding={{ left: 10, right: 10 }}
            />
            
            <YAxis
              tickFormatter={(value) => `${value.toFixed(0)}€`}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              domain={[0, maxValue * 1.1]}
              width={45}
            />
            
            <Tooltip
              cursor={{ strokeDasharray: '3 3', stroke: 'hsl(var(--muted-foreground))', opacity: 0.3 }}
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  // Only show Line components (they have stroke property), skip Area components
                  const lineEntries = payload.filter((entry: any) => entry.stroke && entry.stroke !== 'none')
                  
                  if (lineEntries.length === 0) return null
                  
                  return (
                    <div className="rounded-lg border bg-background p-3 shadow-xl">
                      <div className="mb-2 text-xs font-medium text-muted-foreground">
                        Day {label}
                      </div>
                      <div className="grid gap-1.5">
                        {lineEntries.map((entry: any, index: number) => (
                          <div key={`item-${index}`} className="flex items-center justify-between gap-6">
                            <div className="flex items-center gap-2">
                              <div 
                                className="h-2.5 w-2.5 rounded-full" 
                                style={{ backgroundColor: entry.stroke }}
                              />
                              <span className="text-xs text-muted-foreground truncate max-w-[120px]">
                                {entry.name}
                              </span>
                            </div>
                            <span className="text-sm font-bold text-foreground">
                              {entry.value?.toFixed(2) || 0} €
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                }
                return null
              }}
            />
            
            {/* Render comparison line first (bottom layer) */}
            {series.length > 1 && (
              <>
                <Area
                  type="monotone"
                  dataKey={series[1].name}
                  stroke="none"
                  fill="url(#colorComparison)"
                  fillOpacity={1}
                  isAnimationActive={true}
                  baseValue={0}
                  legendType="none"
                />
                <Line
                  type="monotone"
                  dataKey={series[1].name}
                  name={series[1].name}
                  stroke={series[1].color}
                  strokeWidth={1.5}
                  strokeDasharray="5 5"
                  dot={false}
                  activeDot={{ 
                    r: 5, 
                    strokeWidth: 2, 
                    fill: 'white',
                    stroke: series[1].color 
                  }}
                  isAnimationActive={true}
                />
              </>
            )}
            
            {/* Render main line on top */}
            <Area
              type="monotone"
              dataKey={series[0].name}
              stroke="none"
              fill="url(#colorLatest)"
              fillOpacity={1}
              isAnimationActive={true}
              baseValue={0}
              legendType="none"
            />
            <Line
              type="monotone"
              dataKey={series[0].name}
              name={series[0].name}
              stroke={series[0].color}
              strokeWidth={2}
              dot={false}
              activeDot={{ 
                r: 6, 
                strokeWidth: 2, 
                fill: 'white',
                stroke: series[0].color 
              }}
              isAnimationActive={true}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}


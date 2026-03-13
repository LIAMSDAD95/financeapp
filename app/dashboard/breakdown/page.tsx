'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Space_Grotesk } from 'next/font/google'
import { Card, CardContent, CardHeader, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { 
  BarChart as RechartsBarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts'
import { 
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

export default function BreakdownPage() {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [statements, setStatements] = useState<BankStatement[]>([])
  const [categories, setCategories] = useState<Record<string, any>>({})
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null)
  const [categoryView, setCategoryView] = useState<'expenses' | 'income' | 'budget'>('expenses')
  const [selectedCategoryModal, setSelectedCategoryModal] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedMonthInModal, setSelectedMonthInModal] = useState<string>('')
  const [selectedBreakdownMonth, setSelectedBreakdownMonth] = useState<string>('')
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
      fetchCategories()
    }
    checkAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUser(session.user)
        fetchStatements()
        fetchCategories()
      } else {
        router.push('/auth')
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [router, supabase])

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
        data?.forEach((cat: any) => {
          categoryMap[`${cat.statement_id}-${cat.transaction_index}`] = cat
        })
        setCategories(categoryMap)
      }
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }

  const fetchStatements = async () => {
    setLoading(true)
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

  const formatMonthYear = (monthYear: string): string => {
    if (!monthYear) return 'N/A'
    const [year, month] = monthYear.split('-')
    const date = new Date(parseInt(year), parseInt(month) - 1)
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  }

  const monthlyData = useMemo(() => {
    const monthlyMap = new Map<string, { expenses: number; income: number }>()

    statements.forEach((statement) => {
      const transactions = statement.parsed_data?.transactions || []
      transactions.forEach((transaction: any) => {
        const monthYear = getMonthYear(transaction.date)
        if (!monthYear) return

        const amount = typeof transaction.amount === 'number' 
          ? transaction.amount 
          : parseFloat(transaction.amount as any)

        if (isNaN(amount)) return

        if (!monthlyMap.has(monthYear)) {
          monthlyMap.set(monthYear, { expenses: 0, income: 0 })
        }

        const data = monthlyMap.get(monthYear)!
        if (amount < 0) {
          data.expenses += Math.abs(amount)
        } else if (amount > 0) {
          data.income += amount
        }
      })
    })

    // Convert to array and sort by date
    return Array.from(monthlyMap.entries())
      .map(([month, data]) => ({
        month: formatMonthYear(month),
        monthKey: month,
        expenses: Math.round(data.expenses * 100) / 100,
        income: Math.round(data.income * 100) / 100,
      }))
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6) // Last 6 months
  }, [statements])

  const latestMonth = monthlyData.length > 0 ? monthlyData[monthlyData.length - 1].monthKey : ''
  
  // Get all available months for the selector
  const availableMonths = useMemo(() => {
    return monthlyData.map(d => ({
      key: d.monthKey,
      label: d.month
    }))
  }, [monthlyData])

  // Set default selected month to latest when data loads
  useEffect(() => {
    if (latestMonth && !selectedBreakdownMonth) {
      setSelectedBreakdownMonth(latestMonth)
    }
  }, [latestMonth, selectedBreakdownMonth])

  // Calculate previous month based on selected month
  const selectedMonthIndex = monthlyData.findIndex(m => m.monthKey === selectedBreakdownMonth)
  const previousMonth = selectedMonthIndex > 0 ? monthlyData[selectedMonthIndex - 1].monthKey : ''

  // Calculate top 3 largest expense transactions for the selected month
  const largestTransactions = useMemo(() => {
    const transactions: Array<{
      description: string
      amount: number
      date: string
      category: string
      color: string
    }> = []

    statements.forEach((statement) => {
      const txs = statement.parsed_data?.transactions || []
      txs.forEach((transaction: any, index: number) => {
        // Only include expenses (negative amounts)
        if (transaction.amount >= 0) return
        
        const txMonth = getMonthYear(transaction.date)
        if (txMonth !== selectedBreakdownMonth) return

        const key = `${statement.id}-${index}`
        const category = categories[key]
        
        const amount = Math.abs(transaction.amount)
        const categoryName = category?.category || 'Uncategorized'
        const categoryDef = Object.values(CATEGORIES).find(c => c.name === categoryName)

        transactions.push({
          description: transaction.description || 'No description',
          amount: amount,
          date: transaction.date,
          category: categoryName,
          color: categoryDef?.color || '#A591BF'
        })
      })
    })

    return transactions
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3)
  }, [statements, categories, selectedBreakdownMonth])

  // Calculate category breakdown for the selected month with monthly change
  const categoryBreakdown = useMemo(() => {
    const breakdown: Record<string, { amount: number; count: number; color: string; percentage: number }> = {}
    const previousBreakdown: Record<string, number> = {}
    let totalExpenses = 0
    let previousTotalExpenses = 0

    statements.forEach((statement) => {
      const transactions = statement.parsed_data?.transactions || []
      transactions.forEach((transaction: any, index: number) => {
        // Only count expenses (negative amounts)
        if (transaction.amount >= 0) return
        
        const txMonth = getMonthYear(transaction.date)
        const key = `${statement.id}-${index}`
        const category = categories[key]
        
        if (!category) return
        
        const categoryName = category.category
        const amount = Math.abs(transaction.amount)
        
        // Selected month
        if (txMonth === selectedBreakdownMonth) {
          if (!breakdown[categoryName]) {
            const categoryDef = Object.values(CATEGORIES).find(c => c.name === categoryName)
            breakdown[categoryName] = {
              amount: 0,
              count: 0,
              color: categoryDef?.color || '#A591BF',
              percentage: 0
            }
          }
          
          breakdown[categoryName].amount += amount
          breakdown[categoryName].count += 1
          totalExpenses += amount
        }
        
        // Previous month
        if (txMonth === previousMonth) {
          if (!previousBreakdown[categoryName]) {
            previousBreakdown[categoryName] = 0
          }
          previousBreakdown[categoryName] += amount
          previousTotalExpenses += amount
        }
      })
    })

    // Convert to array and calculate percentages and monthly change
    const data = Object.entries(breakdown)
      .map(([name, data]) => {
        const currentAmount = data.amount
        const previousAmount = previousBreakdown[name] || 0
        let monthlyChange = 0
        
        if (previousAmount > 0) {
          monthlyChange = ((currentAmount - previousAmount) / previousAmount) * 100
        } else if (currentAmount > 0) {
          monthlyChange = 100 // New category this month
        }
        
        return {
          name,
          value: data.amount,
          color: data.color,
          percentage: (data.amount / totalExpenses) * 100,
          monthlyChange: monthlyChange
        }
      })
      .sort((a, b) => b.value - a.value) // Sort by amount descending

    return { data, total: totalExpenses }
  }, [statements, categories, selectedBreakdownMonth, previousMonth])

  // Calculate income breakdown for the latest month with monthly change
  const incomeBreakdown = useMemo(() => {
    const breakdown: Record<string, { amount: number; count: number; color: string; percentage: number }> = {}
    const previousBreakdown: Record<string, number> = {}
    let totalIncome = 0
    let previousTotalIncome = 0

    statements.forEach((statement) => {
      const transactions = statement.parsed_data?.transactions || []
      transactions.forEach((transaction: any, index: number) => {
        // Only count income (positive amounts)
        if (transaction.amount <= 0) return
        
        const txMonth = getMonthYear(transaction.date)
        const key = `${statement.id}-${index}`
        const category = categories[key]
        
        if (!category) return
        
        const categoryName = category.category
        const amount = Math.abs(transaction.amount)
        
        // Selected month
        if (txMonth === selectedBreakdownMonth) {
          if (!breakdown[categoryName]) {
            const categoryDef = Object.values(CATEGORIES).find(c => c.name === categoryName)
            breakdown[categoryName] = {
              amount: 0,
              count: 0,
              color: categoryDef?.color || '#A591BF',
              percentage: 0
            }
          }
          
          breakdown[categoryName].amount += amount
          breakdown[categoryName].count += 1
          totalIncome += amount
        }
        
        // Previous month
        if (txMonth === previousMonth) {
          if (!previousBreakdown[categoryName]) {
            previousBreakdown[categoryName] = 0
          }
          previousBreakdown[categoryName] += amount
          previousTotalIncome += amount
        }
      })
    })

    // Convert to array and calculate percentages and monthly change
    const data = Object.entries(breakdown)
      .map(([name, data]) => {
        const currentAmount = data.amount
        const previousAmount = previousBreakdown[name] || 0
        let monthlyChange = 0
        
        if (previousAmount > 0) {
          monthlyChange = ((currentAmount - previousAmount) / previousAmount) * 100
        } else if (currentAmount > 0) {
          monthlyChange = 100 // New category this month
        }
        
        return {
          name,
          value: data.amount,
          color: data.color,
          percentage: (data.amount / totalIncome) * 100,
          monthlyChange: monthlyChange
        }
      })
      .sort((a, b) => b.value - a.value) // Sort by amount descending

    return { data, total: totalIncome }
  }, [statements, categories, selectedBreakdownMonth, previousMonth])

  // Calculate historical data for selected category
  const categoryHistoricalData = useMemo(() => {
    if (!selectedCategoryModal) return []

    const monthlyMap = new Map<string, number>()

    statements.forEach((statement) => {
      const transactions = statement.parsed_data?.transactions || []
      transactions.forEach((transaction: any, index: number) => {
        const key = `${statement.id}-${index}`
        const category = categories[key]
        
        if (!category || category.category !== selectedCategoryModal) return

        const txMonth = getMonthYear(transaction.date)
        if (!txMonth) return

        const amount = Math.abs(transaction.amount)
        
        if (!monthlyMap.has(txMonth)) {
          monthlyMap.set(txMonth, 0)
        }
        monthlyMap.set(txMonth, monthlyMap.get(txMonth)! + amount)
      })
    })

    return Array.from(monthlyMap.entries())
      .map(([month, amount]) => ({
        month: formatMonthYear(month),
        monthKey: month,
        amount: Math.round(amount * 100) / 100
      }))
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-12) // Last 12 months
  }, [statements, categories, selectedCategoryModal])

  // Calculate subcategory breakdown for selected category
  const subcategoryBreakdown = useMemo(() => {
    if (!selectedCategoryModal || !selectedMonthInModal) return { data: [], total: 0 }

    const subcategoryMap = new Map<string, number>()
    let total = 0

    statements.forEach((statement) => {
      const transactions = statement.parsed_data?.transactions || []
      transactions.forEach((transaction: any, index: number) => {
        const txMonth = getMonthYear(transaction.date)
        if (txMonth !== selectedMonthInModal) return // Use selected month in modal

        const key = `${statement.id}-${index}`
        const category = categories[key]
        
        if (!category || category.category !== selectedCategoryModal) return

        const amount = Math.abs(transaction.amount)
        const subcategory = category.subcategory || 'Uncategorized'
        
        if (!subcategoryMap.has(subcategory)) {
          subcategoryMap.set(subcategory, 0)
        }
        subcategoryMap.set(subcategory, subcategoryMap.get(subcategory)! + amount)
        total += amount
      })
    })

    const data = Array.from(subcategoryMap.entries())
      .map(([name, amount]) => ({
        name,
        amount: Math.round(amount * 100) / 100,
        percentage: (amount / total) * 100
      }))
      .sort((a, b) => b.amount - a.amount)

    return { data, total: Math.round(total * 100) / 100 }
  }, [statements, categories, selectedCategoryModal, selectedMonthInModal])

  const handleCategoryClick = (categoryName: string) => {
    setSelectedCategoryModal(categoryName)
    setSelectedMonthInModal(latestMonth) // Initialize to latest month
    setModalOpen(true)
  }

  const handleMonthBarClick = (monthKey: string) => {
    setSelectedMonthInModal(monthKey)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className={`${spaceGrotesk.className} space-y-6`}>
      <div>
        <h2 className="text-3xl font-bold mb-2">Breakdown</h2>
        <p className="text-muted-foreground">Detailed analysis of your spending and income</p>
      </div>

      <Card>
        <CardHeader>
          <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">MONTHLY OVERVIEW</p>
          <CardDescription>Compare your income and expenses over the last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          {monthlyData.length === 0 ? (
            <div className="flex items-center justify-center h-[135px]">
              <p className="text-muted-foreground">No data available. Upload bank statements to see your breakdown.</p>
            </div>
          ) : (
            <div className="w-full h-[135px]">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart
                  data={monthlyData}
                  margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                >
                  <defs>
                    {/* Lighter green for expenses */}
                    <linearGradient id="expensesGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#86efac" stopOpacity={0.9}/>
                      <stop offset="100%" stopColor="#4ade80" stopOpacity={0.9}/>
                    </linearGradient>
                    {/* Dark green for income */}
                    <linearGradient id="incomeGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#15803d" stopOpacity={0.9}/>
                      <stop offset="100%" stopColor="#166534" stopOpacity={0.9}/>
                    </linearGradient>
                  </defs>
                  
                  <CartesianGrid 
                    strokeDasharray="3 3" 
                    stroke="hsl(var(--border))" 
                    vertical={false}
                    opacity={0.3}
                  />
                  
                  <XAxis 
                    dataKey="month" 
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                  />
                  
                  <YAxis 
                    tickFormatter={(value) => `${value}€`}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }}
                    width={40}
                  />
                  
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--muted))', opacity: 0.1 }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="rounded-lg border bg-background p-3 shadow-xl">
                            <div className="mb-2 text-sm font-semibold text-foreground">
                              {payload[0].payload.month}
                            </div>
                            <div className="grid gap-2">
                              {payload.map((entry: any, index: number) => {
                                const isExpense = entry.name === 'expenses' || entry.dataKey === 'expenses'
                                const barColor = isExpense ? '#4ade80' : '#15803d'
                                return (
                                  <div key={`item-${index}`} className="flex items-center justify-between gap-6">
                                    <div className="flex items-center gap-2">
                                      <div 
                                        className="h-3 w-3 rounded-sm" 
                                        style={{ backgroundColor: barColor }}
                                      />
                                      <span className="text-sm text-muted-foreground">
                                        {isExpense ? 'Expenses' : 'Income'}
                                      </span>
                                    </div>
                                    <span className="text-sm font-bold text-foreground">
                                      {entry.value?.toFixed(2) || 0} €
                                    </span>
                                  </div>
                                )
                              })}
                              <div className="pt-2 border-t">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium text-muted-foreground">Net cash flow</span>
                                  <span className={`text-sm font-bold ${
                                    (Number(payload[1]?.value) || 0) - (Number(payload[0]?.value) || 0) >= 0 
                                      ? 'text-green-600 dark:text-green-500' 
                                      : 'text-red-600 dark:text-red-500'
                                  }`}>
                                    {((Number(payload[1]?.value) || 0) - (Number(payload[0]?.value) || 0)).toFixed(2)} €
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      }
                      return null
                    }}
                  />
                  
                  <Bar 
                    dataKey="expenses" 
                    name="expenses"
                    fill="url(#expensesGradient)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar 
                    dataKey="income" 
                    name="income"
                    fill="url(#incomeGradient)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                </RechartsBarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grid Layout: Category Breakdown and Largest Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        {/* Category Breakdown Card */}
        <Card>
        <CardHeader>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">CATEGORY BREAKDOWN</p>
              <CardDescription>Analyze your expenses, income, and budget by category</CardDescription>
            </div>
            {availableMonths.length > 0 && (
              <Select value={selectedBreakdownMonth} onValueChange={setSelectedBreakdownMonth}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableMonths.map((month) => (
                    <SelectItem key={month.key} value={month.key}>
                      {month.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="flex gap-6 border-b border-gray-200 dark:border-gray-700">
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
                onClick={() => setCategoryView('income')}
                className={`pb-2 text-sm font-medium transition-all relative ${
                  categoryView === 'income'
                    ? 'text-gray-900 dark:text-gray-100'
                    : 'text-gray-500 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                Income
                {categoryView === 'income' && (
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
        <CardContent>
          {categoryView === 'expenses' ? (
            categoryBreakdown.data.length > 0 ? (
              <div className="space-y-6">
                {/* Donut Chart */}
                <div className="flex items-center justify-center">
                  <div className="relative w-full max-w-md" style={{ height: '260px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryBreakdown.data}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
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
                            <p className="text-xs text-gray-600 dark:text-gray-400 mb-1 font-medium uppercase tracking-wide">
                              {hoveredCategory}
                            </p>
                            <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-0.5">
                              €{categoryBreakdown.data.find(d => d.name === hoveredCategory)?.value.toFixed(0)}
                            </p>
                            <p className="text-base font-bold text-gray-900 dark:text-gray-100">
                              {categoryBreakdown.data.find(d => d.name === hoveredCategory)?.percentage.toFixed(1)}%
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-0.5">
                              €{categoryBreakdown.total.toFixed(0)}
                            </p>
                            <p className="text-sm text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                              Total Expenses
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Categories Table */}
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="font-semibold">Category</TableHead>
                        <TableHead className="text-right font-semibold">Amount</TableHead>
                        <TableHead className="text-right font-semibold">% of Expense</TableHead>
                        <TableHead className="text-right font-semibold">Monthly Change</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {categoryBreakdown.data.map((category) => (
                        <TableRow 
                          key={category.name}
                          className="cursor-pointer hover:bg-muted/50"
                          onMouseEnter={() => setHoveredCategory(category.name)}
                          onMouseLeave={() => setHoveredCategory(null)}
                          onClick={() => handleCategoryClick(category.name)}
                        >
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-3">
                              <div className="flex-shrink-0" style={{ color: category.color }}>
                                {getCategoryIcon(category.name)}
                              </div>
                              <span>{category.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            €{category.value.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {category.percentage.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            <span className={category.monthlyChange < 0 ? 'text-green-600 dark:text-green-500' : 'text-red-600 dark:text-red-500'}>
                              {category.monthlyChange > 0 ? '+' : ''}{category.monthlyChange.toFixed(1)}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No categorized expenses available for the latest month</p>
              </div>
            )
          ) : categoryView === 'income' ? (
            incomeBreakdown.data.length > 0 ? (
              <div className="space-y-6">
                {/* Donut Chart */}
                <div className="flex items-center justify-center">
                  <div className="relative w-full max-w-md" style={{ height: '260px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={incomeBreakdown.data}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey="value"
                          onMouseEnter={(_, index) => setHoveredCategory(incomeBreakdown.data[index]?.name)}
                          onMouseLeave={() => setHoveredCategory(null)}
                          stroke="#ffffff"
                          strokeWidth={2}
                        >
                          {incomeBreakdown.data.map((entry, index) => (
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
                            <p className="text-xs text-gray-600 dark:text-gray-400 mb-1 font-medium uppercase tracking-wide">
                              {hoveredCategory}
                            </p>
                            <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-0.5">
                              €{incomeBreakdown.data.find(d => d.name === hoveredCategory)?.value.toFixed(0)}
                            </p>
                            <p className="text-base font-bold text-gray-900 dark:text-gray-100">
                              {incomeBreakdown.data.find(d => d.name === hoveredCategory)?.percentage.toFixed(1)}%
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-4xl font-bold text-gray-900 dark:text-gray-100 mb-0.5">
                              €{incomeBreakdown.total.toFixed(0)}
                            </p>
                            <p className="text-sm text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                              Total Income
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Categories Table */}
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="font-semibold">Category</TableHead>
                        <TableHead className="text-right font-semibold">Amount</TableHead>
                        <TableHead className="text-right font-semibold">% of Income</TableHead>
                        <TableHead className="text-right font-semibold">Monthly Change</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {incomeBreakdown.data.map((category) => (
                        <TableRow 
                          key={category.name}
                          className="cursor-pointer hover:bg-muted/50"
                          onMouseEnter={() => setHoveredCategory(category.name)}
                          onMouseLeave={() => setHoveredCategory(null)}
                          onClick={() => handleCategoryClick(category.name)}
                        >
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-3">
                              <div className="flex-shrink-0" style={{ color: category.color }}>
                                {getCategoryIcon(category.name)}
                              </div>
                              <span>{category.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            €{category.value.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {category.percentage.toFixed(1)}%
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            <span className={category.monthlyChange < 0 ? 'text-red-600 dark:text-red-500' : 'text-green-600 dark:text-green-500'}>
                              {category.monthlyChange > 0 ? '+' : ''}{category.monthlyChange.toFixed(1)}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground">No categorized income available for the latest month</p>
              </div>
            )
          ) : (
            <div className="text-center py-12">
              <p className="text-muted-foreground">Budget feature coming soon</p>
            </div>
          )}
        </CardContent>
      </Card>

        {/* Largest Transactions Card */}
        <Card className="h-fit">
          <CardHeader>
            <p className="text-sm uppercase tracking-wide text-gray-600 dark:text-gray-400">LARGEST TRANSACTIONS</p>
            <CardDescription>Top 3 expenses this month</CardDescription>
          </CardHeader>
          <CardContent>
            {largestTransactions.length > 0 ? (
              <div className="space-y-3">
                {largestTransactions.map((transaction, index) => (
                  <div 
                    key={index}
                    className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex-shrink-0 pt-0.5" style={{ color: transaction.color }}>
                      {getCategoryIcon(transaction.category)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {transaction.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {transaction.category}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {parseDateString(transaction.date)?.toLocaleDateString('en-US', { 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold">
                        €{transaction.amount.toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground">No transactions available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Category Detail Modal */}
      <Sheet open={modalOpen} onOpenChange={setModalOpen}>
        <SheetContent className="overflow-y-auto sm:max-w-xl" side="right">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-3">
              {selectedCategoryModal && (
                <>
                  <div 
                    className="flex-shrink-0"
                    style={{ 
                      color: Object.values(CATEGORIES).find(c => c.name === selectedCategoryModal)?.color || '#A591BF'
                    }}
                  >
                    {getCategoryIcon(selectedCategoryModal)}
                  </div>
                  <span>{selectedCategoryModal}</span>
                </>
              )}
            </SheetTitle>
            <SheetDescription>
              Historical trends and subcategory breakdown
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-6 mt-6">
            {/* Historical Bar Chart */}
            <div>
              <h3 className={`${spaceGrotesk.className} text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1`}>Monthly History</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Click on a month to view details</p>
              {categoryHistoricalData.length > 0 ? (
                <div className="w-full h-[150px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBarChart
                        data={categoryHistoricalData}
                        margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                      >
                        <defs>
                          <linearGradient id="categoryGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={Object.values(CATEGORIES).find(c => c.name === selectedCategoryModal)?.color || '#A591BF'} stopOpacity={0.9}/>
                            <stop offset="100%" stopColor={Object.values(CATEGORIES).find(c => c.name === selectedCategoryModal)?.color || '#A591BF'} stopOpacity={0.6}/>
                          </linearGradient>
                        </defs>
                        
                        <CartesianGrid 
                          strokeDasharray="3 3" 
                          stroke="hsl(var(--border))" 
                          vertical={false}
                          opacity={0.3}
                        />
                        
                        <XAxis 
                          dataKey="month" 
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                        />
                        
                        <YAxis 
                          tickFormatter={(value) => `€${value}`}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                        />
                        
                        <Tooltip
                          cursor={{ fill: 'hsl(var(--muted))', opacity: 0.1 }}
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              return (
                                <div className="rounded-lg border bg-background p-3 shadow-xl">
                                  <div className="mb-2 text-sm font-semibold text-foreground">
                                    {payload[0].payload.month}
                                  </div>
                                  <div className="flex items-center justify-between gap-6">
                                    <span className="text-sm text-muted-foreground">Amount</span>
                                    <span className="text-sm font-bold text-foreground">
                                      €{typeof payload[0].value === 'number' ? payload[0].value.toFixed(2) : '0.00'}
                                    </span>
                                  </div>
                                </div>
                              )
                            }
                            return null
                          }}
                        />
                        
                        <Bar 
                          dataKey="amount" 
                          fill="url(#categoryGradient)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={60}
                          onClick={(data) => {
                            if (data && data.monthKey) {
                              handleMonthBarClick(data.monthKey)
                            }
                          }}
                          cursor="pointer"
                          shape={(props: any) => {
                            const { fill, x, y, width, height, payload } = props
                            const isSelected = payload.monthKey === selectedMonthInModal
                            return (
                              <g>
                                <rect
                                  x={x}
                                  y={y}
                                  width={width}
                                  height={height}
                                  fill={fill}
                                  rx={6}
                                  ry={6}
                                  opacity={isSelected ? 1 : 0.7}
                                />
                                {isSelected && (
                                  <rect
                                    x={x}
                                    y={y}
                                    width={width}
                                    height={height}
                                    fill="none"
                                    stroke={Object.values(CATEGORIES).find(c => c.name === selectedCategoryModal)?.color || '#A591BF'}
                                    strokeWidth={2}
                                    rx={6}
                                    ry={6}
                                  />
                                )}
                              </g>
                            )
                          }}
                        />
                      </RechartsBarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-[150px]">
                    <p className="text-sm text-gray-600 dark:text-gray-400">No historical data available</p>
                  </div>
                )}
            </div>

            {/* Subcategory Breakdown */}
            <div>
              <h3 className={`${spaceGrotesk.className} text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1`}>
                Subcategory Breakdown
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                {selectedMonthInModal ? formatMonthYear(selectedMonthInModal) : 'Current month'} distribution (€{subcategoryBreakdown.total.toFixed(2)} total)
              </p>
              <div>
                {subcategoryBreakdown.data.length > 0 ? (
                  <div className="rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className={`${spaceGrotesk.className} font-semibold text-gray-900 dark:text-gray-100`}>
                            Subcategory
                          </TableHead>
                          <TableHead className={`${spaceGrotesk.className} text-right font-semibold text-gray-900 dark:text-gray-100`}>
                            Amount
                          </TableHead>
                          <TableHead className={`${spaceGrotesk.className} text-right font-semibold text-gray-900 dark:text-gray-100`}>
                            % of {categoryView === 'expenses' ? 'Expense' : 'Income'}
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {subcategoryBreakdown.data.map((subcat) => (
                          <TableRow key={subcat.name}>
                            <TableCell className={`${spaceGrotesk.className} font-medium text-gray-900 dark:text-gray-100`}>
                              {subcat.name}
                            </TableCell>
                            <TableCell className={`${spaceGrotesk.className} text-right font-semibold text-gray-900 dark:text-gray-100`}>
                              €{subcat.amount.toFixed(2)}
                            </TableCell>
                            <TableCell className={`${spaceGrotesk.className} text-right text-gray-900 dark:text-gray-100`}>
                              {subcat.percentage.toFixed(1)}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-sm text-gray-600 dark:text-gray-400">No subcategory data available for this month</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}


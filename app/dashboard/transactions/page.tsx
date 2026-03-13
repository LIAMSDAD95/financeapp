'use client'

import { useEffect, useState, useRef } from 'react'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { useRouter, usePathname } from 'next/navigation'
import { Space_Grotesk } from 'next/font/google'
import { deleteTransaction, updateTransactionDate, addRecurringTransaction, removeRecurringTransaction, checkIfRecurring, getRecurringTransactions, categorizeTransactions, getTransactionCategory, updateCategoryForSimilarTransactions } from '../actions'
import { CATEGORIES, getAllCategoryNames, getSubcategories } from '@/lib/categories'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FileText, Calendar, Edit2, Trash2, RotateCcw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
})

interface BankStatement {
  id: string
  file_name: string
  file_type: string
  uploaded_at: string
  parsed_data: any
}

interface TransactionWithMeta {
  transaction: any
  statementId: string
  transactionIndex: number
}

interface TransactionCategory {
  category: string
  subcategory?: string
  confidence_score: number
  source: string
}

export default function TransactionsPage() {
  const [statements, setStatements] = useState<BankStatement[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithMeta | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isRecurring, setIsRecurring] = useState(false)
  const [checkingRecurring, setCheckingRecurring] = useState(false)
  const [editingDate, setEditingDate] = useState(false)
  const [editedDate, setEditedDate] = useState('') // Stores YYYY-MM-DD format when editing
  const [recurringTransactionsSet, setRecurringTransactionsSet] = useState<Set<string>>(new Set())
  const [recurringDescriptionsSet, setRecurringDescriptionsSet] = useState<Set<string>>(new Set())
  const [categories, setCategories] = useState<Record<string, TransactionCategory>>({})
  const [categorizingAll, setCategorizingAll] = useState(false)
  const [categorizationProgress, setCategorizationProgress] = useState({ current: 0, total: 0 })
  const [editingCategory, setEditingCategory] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedSubcategory, setSelectedSubcategory] = useState('')
  const [updatingSimilar, setUpdatingSimilar] = useState(false)
  
  // Search, filter, and pagination states
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [transactionType, setTransactionType] = useState<'all' | 'expenses' | 'income'>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [showAutocomplete, setShowAutocomplete] = useState(false)
  const ITEMS_PER_PAGE = 15
  
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClientComponentClient()
  const prevPathnameRef = useRef<string | null>(null)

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

  // Refresh data when navigating back to this page (but not on initial mount)
  useEffect(() => {
    // Only refresh if we're coming from a different page (not initial mount)
    if (prevPathnameRef.current !== null && prevPathnameRef.current !== pathname && pathname === '/dashboard/transactions') {
      console.log('Transactions page: Detected navigation back, forcing refresh')
      
      // Always force refresh when navigating back to ensure we have the latest data
      setTimeout(() => {
        console.log('Transactions page: Forcing refresh from database')
        fetchStatements(true)
      }, 100)
    }
    prevPathnameRef.current = pathname
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  const fetchRecurringTransactions = async () => {
    try {
      const result = await getRecurringTransactions()
      if (!result.error && result.data) {
        // Create a Set of keys for quick lookup: "statementId-transactionIndex"
        const recurringSet = new Set<string>()
        // Create a Set of cleaned descriptions that are recurring
        const descriptionsSet = new Set<string>()
        
        result.data.forEach((recurring: any) => {
          recurringSet.add(`${recurring.statement_id}-${recurring.transaction_index}`)
          // Extract and clean the description from transaction_data
          if (recurring.transaction_data?.description) {
            const cleanedDesc = cleanTransactionDescription(recurring.transaction_data.description)
            if (cleanedDesc) {
              descriptionsSet.add(cleanedDesc)
            }
          }
        })
        setRecurringTransactionsSet(recurringSet)
        setRecurringDescriptionsSet(descriptionsSet)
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

      if (!error && data) {
        const categoriesMap: Record<string, TransactionCategory> = {}
        data.forEach((cat: any) => {
          const key = `${cat.statement_id}-${cat.transaction_index}`
          categoriesMap[key] = {
            category: cat.category,
            subcategory: cat.subcategory,
            confidence_score: cat.confidence_score,
            source: cat.source
          }
        })
        setCategories(categoriesMap)
      }
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }

  const handleCategorizeAll = async () => {
    if (categorizingAll) return
    
    const filteredTxs = getFilteredTransactions()
    if (filteredTxs.length === 0) {
      toast.info('No transactions to categorize', {
        description: 'Upload a bank statement first'
      })
      return
    }

    if (!confirm(`Categorize ${filteredTxs.length} transactions? This may take a moment and may incur OpenAI API costs.`)) {
      return
    }

    setCategorizingAll(true)
    setCategorizationProgress({ current: 0, total: filteredTxs.length })

    const toastId = toast.loading(`Categorizing transactions...`, {
      description: `0 / ${filteredTxs.length} completed`
    })

    try {
      const transactionsToCateg = filteredTxs.map(tx => ({
        description: tx.transaction.description || '',
        amount: tx.transaction.amount || 0,
        statementId: tx.statementId,
        transactionIndex: tx.transactionIndex
      }))

      // Categorize in batches of 5
      const batchSize = 5
      for (let i = 0; i < transactionsToCateg.length; i += batchSize) {
        const batch = transactionsToCateg.slice(i, i + batchSize)
        const result = await categorizeTransactions(batch)
        
        if (result.error) {
          console.error('Batch categorization error:', result.error)
        }
        
        const current = Math.min(i + batchSize, transactionsToCateg.length)
        setCategorizationProgress({ 
          current, 
          total: transactionsToCateg.length 
        })
        
        toast.loading(`Categorizing transactions...`, {
          id: toastId,
          description: `${current} / ${transactionsToCateg.length} completed`
        })
      }

      // Refresh categories from database
      await fetchCategories()
      toast.success('Categorization complete!', {
        id: toastId,
        description: `Successfully categorized ${filteredTxs.length} transactions`
      })
    } catch (error: any) {
      console.error('Error categorizing transactions:', error)
      toast.error('Categorization failed', {
        id: toastId,
        description: error.message
      })
    } finally {
      setCategorizingAll(false)
      setCategorizationProgress({ current: 0, total: 0 })
    }
  }

  const fetchStatements = async (forceRefresh: boolean = false) => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        setLoading(false)
        return []
      }

      // Always fetch fresh data, especially when forceRefresh is true
      const { data, error } = await supabase
        .from('bank_statements')
        .select('*')
        .eq('user_id', session.user.id)
        .order('uploaded_at', { ascending: false })
      
      if (error) {
        console.error('Error fetching statements:', error)
        return []
      } else {
        console.log('fetchStatements: Fetched statements from server', data?.length || 0, 'forceRefresh:', forceRefresh)
        // Log transaction dates to verify we're getting updated data
        if (data && data.length > 0) {
          data.forEach((statement, idx) => {
            if (statement.parsed_data?.transactions?.length > 0) {
              console.log(`fetchStatements: Statement ${idx}, first transaction date:`, statement.parsed_data.transactions[0].date)
            }
          })
        }
        setStatements(data || [])
        return data || []
      }
    } catch (error) {
      console.error('Error:', error)
      return []
    } finally {
      setLoading(false)
    }
  }

  // Helper function to clean transaction descriptions (remove date strings)
  const cleanTransactionDescription = (description: string): string => {
    if (!description) return ''
    // Remove date patterns like "20/08/25", "20-08-25", "20/08/2025", etc.
    return description.replace(/\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s*/g, '').trim()
  }

  // Get all transactions from all statements with metadata
  const getAllTransactions = (): TransactionWithMeta[] => {
    const allTransactions: TransactionWithMeta[] = []
    
    statements.forEach((statement) => {
      const transactions = statement.parsed_data?.transactions || []
      transactions.forEach((transaction: any, index: number) => {
        allTransactions.push({
          transaction,
          statementId: statement.id,
          transactionIndex: index,
        })
      })
    })
    
    return allTransactions
  }

  // Parse date and get month-year string (YYYY-MM)
  const getMonthYear = (dateString: string): string => {
    if (!dateString || dateString === 'N/A') return ''
    
    // Clean the date string
    const cleanDate = dateString.trim()
    
    // Try DD/MM/YYYY or DD-MM-YYYY format first (most common in bank statements)
    const parts = cleanDate.split(/[\/\-\.\s]+/)
    if (parts.length >= 3) {
      const day = parseInt(parts[0])
      const month = parseInt(parts[1])
      let year = parseInt(parts[2])
      
      // Handle 2-digit years
      if (year < 100) {
        year = year < 50 ? 2000 + year : 1900 + year
      }
      
      if (!isNaN(day) && !isNaN(month) && !isNaN(year) && month >= 1 && month <= 12) {
        const parsedDate = new Date(year, month - 1, day)
        if (!isNaN(parsedDate.getTime())) {
          const yearStr = parsedDate.getFullYear()
          const monthStr = String(parsedDate.getMonth() + 1).padStart(2, '0')
          return `${yearStr}-${monthStr}`
        }
      }
    }
    
    // Try standard Date parsing (YYYY-MM-DD, YYYY/MM/DD, etc.)
    const date = new Date(cleanDate)
    if (!isNaN(date.getTime())) {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      return `${year}-${month}`
    }
    
    return ''
  }

  // Get available months from transactions
  const getAvailableMonths = (): string[] => {
    const months = new Set<string>()
    getAllTransactions().forEach(({ transaction }) => {
      const monthYear = getMonthYear(transaction.date)
      if (monthYear) {
        months.add(monthYear)
      }
    })
    return Array.from(months).sort().reverse() // Most recent first
  }

  // Get filtered and sorted transactions
  // Get autocomplete suggestions based on search query
  const getAutocompleteSuggestions = (): string[] => {
    if (!searchQuery || searchQuery.length < 2) return []
    
    const allCategories = getAllCategoryNames()
    return allCategories.filter(cat => 
      cat.toLowerCase().includes(searchQuery.toLowerCase())
    ).slice(0, 5)
  }

  const getFilteredTransactions = (): TransactionWithMeta[] => {
    let transactions = getAllTransactions()
    
    // Filter by selected month
    if (selectedMonth) {
      transactions = transactions.filter(({ transaction }) => {
        return getMonthYear(transaction.date) === selectedMonth
      })
    }
    
    // Filter by transaction type
    if (transactionType === 'expenses') {
      transactions = transactions.filter(({ transaction }) => transaction.amount < 0)
    } else if (transactionType === 'income') {
      transactions = transactions.filter(({ transaction }) => transaction.amount >= 0)
    }
    
    // Filter by category search
    if (searchQuery) {
      transactions = transactions.filter(({ statementId, transactionIndex }) => {
        const key = `${statementId}-${transactionIndex}`
        const category = categories[key]
        if (category) {
          return category.category.toLowerCase().includes(searchQuery.toLowerCase())
        }
        return false
      })
    }
    
    // Sort by date descending
    transactions.sort((a, b) => {
      const parseDateForSort = (dateStr: string): Date => {
        if (!dateStr || dateStr === 'N/A') return new Date(0)
        
        const cleanDate = dateStr.trim()
        const parts = cleanDate.split(/[\/\-\.\s]+/)
        
        if (parts.length >= 3) {
          const day = parseInt(parts[0])
          const month = parseInt(parts[1])
          let year = parseInt(parts[2])
          
          if (year < 100) {
            year = year < 50 ? 2000 + year : 1900 + year
          }
          
          if (!isNaN(day) && !isNaN(month) && !isNaN(year) && month >= 1 && month <= 12) {
            return new Date(year, month - 1, day)
          }
        }
        
        const date = new Date(cleanDate)
        return isNaN(date.getTime()) ? new Date(0) : date
      }
      
      const dateA = parseDateForSort(a.transaction.date)
      const dateB = parseDateForSort(b.transaction.date)
      
      return dateB.getTime() - dateA.getTime()
    })
    
    return transactions
  }

  // Set default month to most recent
  useEffect(() => {
    if (statements.length > 0 && !selectedMonth) {
      const months = new Set<string>()
      getAllTransactions().forEach(({ transaction }) => {
        const monthYear = getMonthYear(transaction.date)
        if (monthYear) {
          months.add(monthYear)
        }
      })
      const availableMonths = Array.from(months).sort().reverse()
      if (availableMonths.length > 0) {
        setSelectedMonth(availableMonths[0])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statements])

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, transactionType, selectedMonth])

  const handleDelete = async () => {
    if (!selectedTransaction) return
    
    if (!confirm('Are you sure you want to delete this transaction?')) {
      return
    }

    const result = await deleteTransaction(selectedTransaction.statementId, selectedTransaction.transactionIndex)
    
    if (result.error) {
      toast.error('Failed to delete transaction', {
        description: result.error
      })
    } else {
      toast.success('Transaction deleted successfully')
      // Refresh the statements list
      fetchStatements()
      router.refresh()
      closeModal()
    }
  }

  const handleDateChange = async (dateInput: string) => {
    if (!selectedTransaction || !dateInput) {
      console.error('handleDateChange: Missing selectedTransaction or dateInput')
      return
    }

    console.log('handleDateChange: Starting', { dateInput, selectedTransaction })
    
    // Get the old month for this transaction
    const oldTransactionMonth = getMonthYear(selectedTransaction.transaction.date)
    console.log('handleDateChange: Old transaction month', oldTransactionMonth)

    // Convert YYYY-MM-DD to DD/MM/YYYY format
    const formattedDate = formatDateForDisplay(dateInput)
    console.log('handleDateChange: Formatted date', formattedDate)
    
    // Get the new month for this transaction
    const newTransactionMonth = getMonthYear(formattedDate)
    console.log('handleDateChange: New transaction month', newTransactionMonth)

    const result = await updateTransactionDate(
      selectedTransaction.statementId,
      selectedTransaction.transactionIndex,
      formattedDate
    )
    
    if (result.error) {
      console.error('handleDateChange: Error updating date', result.error)
      toast.error('Failed to update date', {
        description: result.error
      })
      return
    }

    console.log('handleDateChange: Date updated successfully in database', result)
    
    // Store the old month before closing modal
    const oldMonth = selectedMonth
    
    // Close modal first
    closeModal()
    
    // Wait for database to commit
    await new Promise(resolve => setTimeout(resolve, 800))
    
    // Verify the update was successful by checking the database multiple times if needed
    let verified = false
    let attempts = 0
    const maxAttempts = 5
    
    while (!verified && attempts < maxAttempts) {
      try {
        const { data: verifyData, error: verifyError } = await supabase
          .from('bank_statements')
          .select('parsed_data')
          .eq('id', selectedTransaction.statementId)
          .single()
        
        if (!verifyError && verifyData) {
          const verifyTransaction = verifyData.parsed_data?.transactions?.[selectedTransaction.transactionIndex]
          if (verifyTransaction && verifyTransaction.date === formattedDate) {
            console.log('handleDateChange: Verified - database update is correct', verifyTransaction.date)
            verified = true
          } else {
            console.warn(`handleDateChange: Verification attempt ${attempts + 1} failed`, {
              expected: formattedDate,
              actual: verifyTransaction?.date,
            })
            attempts++
            if (attempts < maxAttempts) {
              await new Promise(resolve => setTimeout(resolve, 400))
            }
          }
        } else if (verifyError) {
          console.error('handleDateChange: Error fetching for verification', verifyError)
          attempts++
          if (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 400))
          }
        }
      } catch (verifyErr) {
        console.error('handleDateChange: Error verifying update', verifyErr)
        attempts++
        if (attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 400))
        }
      }
    }
    
    if (!verified) {
      console.error('handleDateChange: Could not verify update after multiple attempts')
      toast.warning('Update verification failed', {
        description: 'The update may not have been saved. Please refresh the page.'
      })
    }
    
    // Force a complete refresh of data from database
    console.log('handleDateChange: Refreshing statements from database')
    const refreshedData = await fetchStatements(true)
    
    // Verify the transaction was updated in the refreshed data
    if (refreshedData && refreshedData.length > 0) {
      const updatedStatement = refreshedData.find(s => s.id === selectedTransaction.statementId)
      if (updatedStatement) {
        const updatedTransaction = updatedStatement.parsed_data?.transactions?.[selectedTransaction.transactionIndex]
        if (updatedTransaction) {
          const transactionMonth = getMonthYear(updatedTransaction.date)
          console.log('handleDateChange: Transaction month after refresh', transactionMonth, 'Current selected month', selectedMonth)
          if (transactionMonth === selectedMonth) {
            console.warn('handleDateChange: Transaction still in current month - date may not have updated correctly')
          } else {
            console.log('handleDateChange: Transaction correctly moved to new month:', transactionMonth)
          }
        }
      }
    }
    
    // Ensure we stay on the current month (don't change selectedMonth)
    // The transaction should disappear from current view since it's now in a different month
    if (oldMonth && oldMonth !== selectedMonth) {
      setSelectedMonth(oldMonth)
    }
    
    // Refresh router to ensure Next.js cache is updated
    router.refresh()
    
    // Note: We don't change selectedMonth - user stays on current month
    // The transaction will appear in the new month when they navigate there
  }

  const handleRowClick = async (transactionMeta: TransactionWithMeta) => {
    setSelectedTransaction(transactionMeta)
    // Convert date to YYYY-MM-DD format for the input
    setEditedDate(formatDateForInput(transactionMeta.transaction.date || ''))
    setIsModalOpen(true)
    setEditingDate(false)
    setEditingCategory(false)
    setCheckingRecurring(true)
    
    // Load existing category
    const key = `${transactionMeta.statementId}-${transactionMeta.transactionIndex}`
    const existingCategory = categories[key]
    setSelectedCategory(existingCategory?.category || '')
    setSelectedSubcategory(existingCategory?.subcategory || '')
    
    // Check if transaction is already recurring
    const result = await checkIfRecurring(transactionMeta.statementId, transactionMeta.transactionIndex)
    if (!result.error) {
      setIsRecurring(result.isRecurring)
    }
    setCheckingRecurring(false)
  }

  const handleUpdateCategory = async () => {
    if (!selectedTransaction || !selectedCategory) return

    setUpdatingSimilar(true)
    try {
      const result = await updateCategoryForSimilarTransactions(
        selectedTransaction.statementId,
        selectedTransaction.transactionIndex,
        selectedCategory,
        selectedSubcategory || undefined
      )

      if (result.error) {
        toast.error('Failed to update category', {
          description: result.error
        })
      } else {
        toast.success('Category updated successfully!', {
          description: `Updated ${result.updatedCount} similar transaction(s)`
        })
        setEditingCategory(false)
        await fetchCategories()
      }
    } catch (error: any) {
      toast.error('Failed to update category', {
        description: error.message
      })
    } finally {
      setUpdatingSimilar(false)
    }
  }

  const handleToggleRecurring = async () => {
    if (!selectedTransaction) return

    if (isRecurring) {
      // Remove from recurring (removes all transactions with same description)
      const result = await removeRecurringTransaction(
        selectedTransaction.statementId,
        selectedTransaction.transactionIndex
      )
      if (result.error) {
        toast.error('Failed to remove recurring', {
          description: result.error
        })
      } else {
        toast.success('Removed from recurring transactions')
        setIsRecurring(false)
        // Refresh recurring transactions list
        await fetchRecurringTransactions()
        // Dispatch event to update overview page
        window.dispatchEvent(new Event('recurringTransactionUpdated'))
      }
    } else {
      // Add to recurring (adds all transactions with same description)
      const result = await addRecurringTransaction(
        selectedTransaction.statementId,
        selectedTransaction.transactionIndex,
        selectedTransaction.transaction
      )
      if (result.error) {
        toast.error('Failed to add recurring', {
          description: result.error
        })
      } else {
        toast.success('Marked as recurring transaction')
        setIsRecurring(true)
        // Refresh recurring transactions list
        await fetchRecurringTransactions()
        // Dispatch event to update overview page
        window.dispatchEvent(new Event('recurringTransactionUpdated'))
      }
    }
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedTransaction(null)
    setIsRecurring(false)
    setEditingDate(false)
    setEditedDate('')
  }

  // Convert date string to YYYY-MM-DD format for input
  const formatDateForInput = (dateString: string): string => {
    if (!dateString || dateString === 'N/A') return ''
    
    // Try to parse DD/MM/YYYY or DD-MM-YYYY
    const parts = dateString.trim().split(/[\/\-\.\s]+/)
    if (parts.length >= 3) {
      const day = parseInt(parts[0])
      const month = parseInt(parts[1])
      let year = parseInt(parts[2])
      
      if (year < 100) {
        year = year < 50 ? 2000 + year : 1900 + year
      }
      
      if (!isNaN(day) && !isNaN(month) && !isNaN(year) && month >= 1 && month <= 12) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      }
    }
    
    // Try standard Date parsing
    const date = new Date(dateString)
    if (!isNaN(date.getTime())) {
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }
    
    return ''
  }

  // Convert YYYY-MM-DD to DD/MM/YYYY format
  const formatDateForDisplay = (dateString: string): string => {
    if (!dateString) return ''
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return dateString
    
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const year = date.getFullYear()
    return `${day}/${month}/${year}`
  }

  // Format month-year for display
  const formatMonthYear = (monthYear: string): string => {
    const [year, month] = monthYear.split('-')
    const date = new Date(parseInt(year), parseInt(month) - 1)
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  const filteredTransactions = getFilteredTransactions()
  const availableMonths = getAvailableMonths()
  
  // Pagination
  const totalPages = Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE)
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const endIndex = startIndex + ITEMS_PER_PAGE
  const paginatedTransactions = filteredTransactions.slice(startIndex, endIndex)

  return (
    <div className={`${spaceGrotesk.className} space-y-6`}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold mb-2">Transactions</h2>
          <p className="text-muted-foreground">View all your transactions</p>
        </div>
        <div className="flex items-center space-x-3">
          {filteredTransactions.length > 0 && (
            <Button
              onClick={handleCategorizeAll}
              disabled={categorizingAll}
              variant="default"
            >
              {categorizingAll 
                ? `Categorizing... (${categorizationProgress.current}/${categorizationProgress.total})`
                : 'Categorize All'}
            </Button>
          )}
          {availableMonths.length > 0 && (
            <div className="flex items-center space-x-2">
              <label htmlFor="month-select" className="text-sm text-muted-foreground whitespace-nowrap">
                Month:
              </label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableMonths.map((month) => (
                    <SelectItem key={month} value={month}>
                      {formatMonthYear(month)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {/* Search and Filter Bar */}
      <Card className="p-4">
        <div className="flex items-center gap-3">
          {/* Search with Autocomplete */}
          <div className="relative flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search by category..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setSearchQuery(e.target.value)
                  setShowAutocomplete(e.target.value.length >= 2)
                }}
                onFocus={() => setShowAutocomplete(searchQuery.length >= 2)}
                onBlur={() => setTimeout(() => setShowAutocomplete(false), 200)}
                className="w-full pl-10 pr-4 py-2 border border-input bg-background rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              />
            </div>
            {showAutocomplete && getAutocompleteSuggestions().length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-lg shadow-lg">
                {getAutocompleteSuggestions().map((suggestion) => (
                  <button
                    key={suggestion}
                    className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm first:rounded-t-lg last:rounded-b-lg"
                    onMouseDown={() => {
                      setSearchQuery(suggestion)
                      setShowAutocomplete(false)
                    }}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Transaction Type Filter Buttons */}
          <div className="flex gap-2">
            <Button
              variant={transactionType === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTransactionType('all')}
            >
              All
            </Button>
            <Button
              variant={transactionType === 'expenses' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTransactionType('expenses')}
              className={transactionType === 'expenses' ? 'bg-red-600 hover:bg-red-700' : ''}
            >
              Expenses
            </Button>
            <Button
              variant={transactionType === 'income' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTransactionType('income')}
              className={transactionType === 'income' ? 'bg-green-600 hover:bg-green-700' : ''}
            >
              Income
            </Button>
          </div>
        </div>
      </Card>

      {filteredTransactions.length === 0 ? (
        <Card>
          <CardContent className="pt-12 pb-12 text-center">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Transactions</h3>
            <p className="text-muted-foreground">
              {selectedMonth 
                ? `No transactions found for ${formatMonthYear(selectedMonth)}.`
                : 'Upload a bank statement to see transactions.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Transaction</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTransactions.map((transactionMeta, index) => (
                  <TableRow 
                    key={`${transactionMeta.statementId}-${transactionMeta.transactionIndex}`} 
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50"
                    onClick={() => handleRowClick(transactionMeta)}
                  >
                    <TableCell className="text-sm">
                      {transactionMeta.transaction.date || 'N/A'}
                    </TableCell>
                    <TableCell className="text-sm">
                      {transactionMeta.transaction.description ? cleanTransactionDescription(transactionMeta.transaction.description) : 'N/A'}
                    </TableCell>
                    <TableCell className="text-sm">
                      {(() => {
                        const key = `${transactionMeta.statementId}-${transactionMeta.transactionIndex}`
                        const category = categories[key]
                        if (!category) return <span className="text-muted-foreground text-xs">—</span>
                        
                        const categoryDef = Object.values(CATEGORIES).find(c => c.name === category.category)
                        const bgColor = categoryDef?.color || '#9CA3AF'
                        
                        return (
                          <div className="flex items-center gap-2">
                            <Badge 
                              className="text-white"
                              style={{ backgroundColor: bgColor }}
                              title={`${category.subcategory || category.category}\nConfidence: ${(category.confidence_score * 100).toFixed(0)}%\nSource: ${category.source}`}
                            >
                              {categoryDef?.icon} {category.category}
                            </Badge>
                            {category.subcategory && (
                              <span className="text-xs text-muted-foreground">
                                {category.subcategory}
                              </span>
                            )}
                          </div>
                        )
                      })()}
                    </TableCell>
                    <TableCell className="text-sm text-right">
                      <div className="flex items-center justify-end gap-2">
                        {(recurringTransactionsSet.has(`${transactionMeta.statementId}-${transactionMeta.transactionIndex}`) ||
                          (transactionMeta.transaction.description && recurringDescriptionsSet.has(cleanTransactionDescription(transactionMeta.transaction.description)))) && (
                          <div title="Recurring transaction">
                            <RotateCcw className="w-4 h-4 text-primary" />
                          </div>
                        )}
                        <span>
                          {transactionMeta.transaction.amount < 0 ? '-' : '+'}{Math.abs(transactionMeta.transaction.amount).toFixed(2)} €
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {filteredTransactions.length > 0 && totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-muted-foreground">
            Showing {startIndex + 1}-{Math.min(endIndex, filteredTransactions.length)} of {filteredTransactions.length} transactions
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                // Show first page, last page, current page, and pages around current
                if (
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <Button
                      key={page}
                      variant={currentPage === page ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setCurrentPage(page)}
                      className="w-9"
                    >
                      {page}
                    </Button>
                  )
                } else if (page === currentPage - 2 || page === currentPage + 2) {
                  return <span key={page} className="text-muted-foreground px-1">...</span>
                }
                return null
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Transaction Detail Modal */}
      <Sheet open={isModalOpen} onOpenChange={setIsModalOpen}>
        <SheetContent className="overflow-y-auto" side="right">
          <SheetHeader>
            <SheetTitle>Transaction Details</SheetTitle>
            <SheetDescription>
              View and edit transaction information
            </SheetDescription>
          </SheetHeader>

          {selectedTransaction && (
            <div className="space-y-6 mt-6 text-gray-900 dark:text-gray-100">
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400 block mb-2">Date</label>
                {editingDate ? (
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="date"
                      value={editedDate}
                      onChange={(e) => setEditedDate(e.target.value)}
                      className="text-lg border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button
                      size="sm"
                      onClick={async (e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        if (editedDate) {
                          await handleDateChange(editedDate)
                        } else {
                          setEditingDate(false)
                        }
                      }}
                    >
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingDate(false)
                        setEditedDate(formatDateForInput(selectedTransaction.transaction.date || ''))
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-lg">{selectedTransaction.transaction.date || 'N/A'}</p>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingDate(true)
                        setEditedDate(formatDateForInput(selectedTransaction.transaction.date || ''))
                      }}
                    >
                      <Edit2 className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                  </div>
                )}
              </div>
              
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400 block mb-2">Description</label>
                <p className="text-base text-gray-900 dark:text-gray-100">
                  {selectedTransaction.transaction.description || 'N/A'}
                </p>
              </div>

              {selectedTransaction.transaction.detail && (
                <div>
                  <label className="text-sm font-semibold text-gray-600 dark:text-gray-400 block mb-2">Detail</label>
                  <p className="text-base text-gray-900 dark:text-gray-100">{selectedTransaction.transaction.detail}</p>
                </div>
              )}

              {selectedTransaction.transaction.type && (
                <div>
                  <label className="text-sm font-semibold text-gray-600 dark:text-gray-400 block mb-2">Type</label>
                  <p className="text-base text-gray-900 dark:text-gray-100">{selectedTransaction.transaction.type}</p>
                </div>
              )}

              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400 block mb-2">Amount</label>
                <p className={`text-2xl font-bold mt-1 ${
                  selectedTransaction.transaction.amount < 0 ? 'text-red-600' : 'text-green-600'
                }`}>
                  {selectedTransaction.transaction.amount < 0 ? '-' : '+'}
                  {Math.abs(selectedTransaction.transaction.amount).toFixed(2)} €
                </p>
              </div>

              {/* Category Section */}
              <div>
                <label className="text-sm font-semibold text-gray-600 dark:text-gray-400 block mb-2">Category</label>
                {editingCategory ? (
                  <div className="mt-2 space-y-3">
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Main Category</label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => {
                          setSelectedCategory(e.target.value)
                          setSelectedSubcategory('') // Reset subcategory when main category changes
                        }}
                        className="w-full border border-gray-300 text-gray-900 px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
                      >
                        <option value="">Select a category...</option>
                        {getAllCategoryNames().map((catName) => {
                          const catDef = Object.values(CATEGORIES).find(c => c.name === catName)
                          return (
                            <option key={catName} value={catName}>
                              {catDef?.icon} {catName}
                            </option>
                          )
                        })}
                      </select>
                    </div>
                    
                    {selectedCategory && getSubcategories(selectedCategory).length > 0 && (
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Subcategory (optional)</label>
                        <select
                          value={selectedSubcategory}
                          onChange={(e) => setSelectedSubcategory(e.target.value)}
                          className="w-full border border-gray-300 text-gray-900 px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-400"
                        >
                          <option value="">None</option>
                          {getSubcategories(selectedCategory).map((subcat) => (
                            <option key={subcat} value={subcat}>
                              {subcat}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <p className="text-xs text-blue-800 flex items-start gap-2">
                        <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                        <span>
                          This will update <strong>all similar transactions</strong> across all your statements and teach the system for future categorizations.
                        </span>
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        className="flex-1"
                        onClick={handleUpdateCategory}
                        disabled={!selectedCategory || updatingSimilar}
                      >
                        {updatingSimilar ? 'Updating...' : 'Save & Apply to Similar'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditingCategory(false)
                          const key = `${selectedTransaction.statementId}-${selectedTransaction.transactionIndex}`
                          const existingCategory = categories[key]
                          setSelectedCategory(existingCategory?.category || '')
                          setSelectedSubcategory(existingCategory?.subcategory || '')
                        }}
                        disabled={updatingSimilar}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-2">
                    {(() => {
                      const key = `${selectedTransaction.statementId}-${selectedTransaction.transactionIndex}`
                      const category = categories[key]
                      
                      if (!category) {
                        return (
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground text-sm">Not categorized</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingCategory(true)}
                            >
                              Add Category
                            </Button>
                          </div>
                        )
                      }
                      
                      const categoryDef = Object.values(CATEGORIES).find(c => c.name === category.category)
                      const bgColor = categoryDef?.color || '#9CA3AF'
                      
                      return (
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2">
                            <Badge
                              className="text-white px-3 py-1.5"
                              style={{ backgroundColor: bgColor }}
                            >
                              {categoryDef?.icon} {category.category}
                            </Badge>
                            {category.subcategory && (
                              <span className="text-sm text-muted-foreground font-medium">
                                • {category.subcategory}
                              </span>
                            )}
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingCategory(true)}
                          >
                            <Edit2 className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                          <div className="text-xs text-muted-foreground">
                            ({(category.confidence_score * 100).toFixed(0)}% • {category.source})
                          </div>
                        </div>
                      )
                    })()}
                  </div>
                )}
              </div>

            {/* Recurring Toggle */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-base font-semibold text-gray-900 dark:text-gray-100">Recurring Transaction</label>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    Mark this transaction as recurring to track it in the Overview page
                  </p>
                </div>
                <button
                  onClick={handleToggleRecurring}
                  disabled={checkingRecurring}
                  className={cn(
                    "relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-ring",
                    isRecurring ? 'bg-green-500' : 'bg-muted',
                    checkingRecurring && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-6 w-6 transform rounded-full bg-white transition-transform",
                      isRecurring ? 'translate-x-7' : 'translate-x-1'
                    )}
                  />
                </button>
              </div>
              {isRecurring && (
                <p className="text-sm text-green-600 mt-2 flex items-center">
                  <RotateCcw className="w-4 h-4 mr-1" />
                  This transaction is marked as recurring
                </p>
              )}
            </div>

            {/* Delete Button */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-6 mt-6 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                className="text-gray-900 dark:text-gray-100 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800"
                onClick={handleDelete}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Transaction
              </Button>
            </div>
          </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { ThemeToggle } from '@/components/theme-toggle'
import { Home, CreditCard, PieChart, TrendingUp, Lightbulb, Scale, LogOut, Upload } from 'lucide-react'
import { cn } from '@/lib/utils'

const menuItems = [
  { name: 'Home', path: '/dashboard', icon: Home },
  { name: 'Spending', path: '/dashboard/spending', icon: CreditCard },
  { name: 'Portfolio', path: '/dashboard/portfolio', icon: PieChart },
  { name: 'Invest', path: '/dashboard/invest', icon: TrendingUp },
  { name: 'Advice', path: '/dashboard/advice', icon: Lightbulb },
  { name: 'Equity', path: '/dashboard/equity', icon: Scale },
]

function FileUploadForm({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      setError('Please select a file')
      return
    }

    setUploading(true)
    setError(null)
    setSuccess(null)

    try {
      const formData = new FormData()
      formData.append('statement', file)

      const response = await fetch('/dashboard/upload', {
        method: 'POST',
        body: formData,
      })

      const result = await response.json()

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(result.message || 'File uploaded successfully!')
        setTimeout(() => {
          onClose()
          router.refresh()
        }, 1500)
      }
    } catch (err: any) {
      setError(err.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-lg mb-4 text-sm">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-500/10 border border-green-500/20 text-green-400 px-4 py-3 rounded-lg mb-4 text-sm">
          {success}
        </div>
      )}
      <input
        type="file"
        accept=".csv,.xlsx,.xls,.pdf,.txt"
        required
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        className="w-full mb-4 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 file:cursor-pointer cursor-pointer"
      />
      <div className="flex space-x-3">
        <Button
          type="submit"
          disabled={uploading || !file}
          className="flex-1"
        >
          {uploading ? 'Uploading...' : 'Upload'}
        </Button>
        <Button
          type="button"
          onClick={onClose}
          disabled={uploading}
          variant="outline"
          className="flex-1"
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClientComponentClient()
  const [showUpload, setShowUpload] = useState(false)

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut()
    if (!error) {
      router.push('/auth')
      router.refresh()
    }
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className="w-48 bg-background border-r flex-shrink-0 flex flex-col">
        {/* Logo/Brand */}
        <div className="h-16 flex items-center px-6">
          <h1 className="text-xl font-bold">SpendTracker</h1>
        </div>

        <Separator />

        {/* Navigation Menu */}
        <nav className="flex-1 px-4 py-6 space-y-1">
          {menuItems.map((item) => {
            const isActive = pathname === item.path || (item.path === '/dashboard' && pathname === '/dashboard')
            const Icon = item.icon
            return (
              <Button
                key={item.path}
                variant={isActive ? "secondary" : "ghost"}
                className={cn(
                  "w-full justify-start",
                  isActive && "bg-secondary"
                )}
                asChild
              >
                <Link href={item.path}>
                  <Icon className="mr-2 h-4 w-4" />
                  {item.name}
                </Link>
              </Button>
            )
          })}
        </nav>

        <Separator />

        {/* Logout Button */}
        <div className="px-4 py-4">
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 bg-background border-b flex items-center justify-between px-6">
          <nav className="flex items-center space-x-1">
            <Button
              variant={pathname === '/dashboard/breakdown' ? "secondary" : "ghost"}
              size="sm"
              asChild
            >
              <Link href="/dashboard/breakdown">
                Breakdown
              </Link>
            </Button>
            <Button
              variant={pathname === '/dashboard/transactions' ? "secondary" : "ghost"}
              size="sm"
              asChild
            >
              <Link href="/dashboard/transactions">
                Transactions
              </Link>
            </Button>
            <Button
              variant={pathname === '/dashboard/recurring' ? "secondary" : "ghost"}
              size="sm"
              asChild
            >
              <Link href="/dashboard/recurring">
                Recurring
              </Link>
            </Button>
          </nav>
          <div className="flex items-center space-x-2">
            <ThemeToggle />
            <Button onClick={() => setShowUpload(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Upload Statement
            </Button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto pl-6 sm:pl-8 lg:pl-12 pr-3 sm:pr-4 lg:pr-6 py-8 bg-background">
          {children}
        </main>
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl p-6 max-w-md w-full border shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Upload Bank Statement</h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowUpload(false)}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </Button>
            </div>
            <p className="text-muted-foreground text-sm mb-4">
              Upload a CSV, XLSX, PDF, or TXT file containing your bank statement.
            </p>
            <FileUploadForm onClose={() => setShowUpload(false)} />
          </div>
        </div>
      )}
    </div>
  )
}


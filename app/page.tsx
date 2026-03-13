import Link from 'next/link'
import ScrollReveal from '@/components/ScrollReveal'

const chartData = [1200, 980, 1420, 1100, 1650, 1500, 1830, 1720, 1900, 2100, 1980, 2200]

const chartPath = chartData
  .map((value, index) => {
    const x = (index / (chartData.length - 1)) * 100
    const min = Math.min(...chartData)
    const max = Math.max(...chartData)
    const normalized = ((value - min) / (max - min)) * 100
    const y = 100 - normalized
    return `${index === 0 ? 'M' : 'L'} ${x},${y}`
  })
  .join(' ')

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-100">
      {/* Navigation */}
      <nav className="fixed top-0 w-full bg-gray-100/80 backdrop-blur-sm border-b border-gray-300 z-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <div className="text-2xl font-bold text-gray-900">SpendTracker</div>
            </div>
            <div className="hidden md:flex items-center space-x-8">
              <a href="#features" className="text-gray-700 hover:text-gray-900 transition-colors">Features</a>
              <a href="#how-it-works" className="text-gray-700 hover:text-gray-900 transition-colors">How it Works</a>
              <Link href="/auth" className="text-gray-700 hover:text-gray-900 transition-colors">
                Sign In
              </Link>
              <Link href="/auth" className="bg-white text-gray-900 px-6 py-2 rounded-lg hover:bg-gray-100 transition-colors">
                Get Started
              </Link>
            </div>
            <button className="md:hidden text-gray-700">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6 sm:px-8 lg:px-12">
        <div className="max-w-5xl mx-auto flex flex-col items-center text-center">
          <ScrollReveal className="w-full">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-gray-900 leading-tight mb-6">
              Track your
              <span className="text-gray-900 italic font-caveat"> spending</span>
            </h1>
            <p className="text-xl text-gray-700 mb-8 leading-relaxed max-w-2xl mx-auto">
              Track every transaction, understand your habits, and make smarter financial decisions. 
              Your money, your control.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/auth" className="bg-white text-gray-900 px-8 py-4 rounded-lg text-lg font-semibold hover:bg-gray-100 transition-colors shadow-lg text-center">
                Start Tracking Free
              </Link>
              <button className="border-2 border-gray-400 text-gray-900 px-8 py-4 rounded-lg text-lg font-semibold hover:border-gray-500 transition-colors">
                See How It Works
              </button>
            </div>
            <p className="text-sm text-gray-600 mt-4">No credit card required • Free forever</p>
          </ScrollReveal>

          <ScrollReveal className="w-full mt-12">
            <div className="grid lg:grid-cols-2 gap-8">
              <div className="bg-black rounded-2xl p-8 shadow-2xl border border-gray-900/70">
                <div className="bg-black rounded-xl p-6 shadow-lg border border-gray-900">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-white">This Month</h3>
                    <span className="text-sm text-gray-400">January 2024</span>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-gray-900/70 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-blue-900/50 rounded-lg flex items-center justify-center">
                          <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                        </div>
                        <div>
                          <p className="font-medium text-white">Groceries</p>
                          <p className="text-sm text-gray-400">Today, 2:30 PM</p>
                        </div>
                      </div>
                      <span className="font-semibold text-white">-$45.20</span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-gray-900/70 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-green-900/50 rounded-lg flex items-center justify-center">
                          <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <p className="font-medium text-white">Salary</p>
                          <p className="text-sm text-gray-400">Jan 1, 9:00 AM</p>
                        </div>
                      </div>
                      <span className="font-semibold text-green-400">+$3,500.00</span>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-gray-900/70 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-purple-900/50 rounded-lg flex items-center justify-center">
                          <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <div>
                          <p className="font-medium text-white">Netflix</p>
                          <p className="text-sm text-gray-400">Jan 15, 12:00 PM</p>
                        </div>
                      </div>
                      <span className="font-semibold text-white">-$15.99</span>
                    </div>
                  </div>
                  <div className="mt-6 pt-6 border-t border-gray-700">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-300">Total Spent</span>
                      <span className="text-2xl font-bold text-white">$1,234.56</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-black border border-gray-900 rounded-2xl p-8 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-sm text-gray-400">Monthly trend</p>
                    <h3 className="text-2xl font-semibold text-white">Spending insights</h3>
                  </div>
                  <span className="text-green-400 text-sm bg-green-400/10 px-3 py-1 rounded-full">+8.4%</span>
                </div>
                <div className="h-56">
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                    <defs>
                      <linearGradient id="lineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={`${chartPath} L 100,100 L 0,100 Z`} fill="url(#lineGradient)" opacity="0.3" />
                    <path d={chartPath} fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-4 text-left">
                  <div>
                    <p className="text-sm text-gray-400">Avg. transaction</p>
                    <p className="text-2xl font-semibold text-white">$182.40</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-400">Monthly total</p>
                    <p className="text-2xl font-semibold text-white">$4,920.18</p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-6 sm:px-8 lg:px-12 bg-gray-200">
        <div className="max-w-7xl mx-auto">
          <ScrollReveal className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
              Everything you need to manage your money
            </h2>
            <p className="text-xl text-gray-700 max-w-2xl mx-auto">
              Powerful features designed to help you understand and control your spending habits.
            </p>
          </ScrollReveal>
          <ScrollReveal className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-gray-700/50 p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-600/50">
              <div className="w-12 h-12 bg-blue-900/50 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Real-time Tracking</h3>
              <p className="text-gray-700">
                See your spending as it happens. Every transaction is instantly recorded and categorized.
              </p>
            </div>
            <div className="bg-gray-700/50 p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-600/50">
              <div className="w-12 h-12 bg-green-900/50 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Smart Budgeting</h3>
              <p className="text-gray-700">
                Set budgets by category and get alerts when you're approaching your limits.
              </p>
            </div>
            <div className="bg-gray-700/50 p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-600/50">
              <div className="w-12 h-12 bg-purple-900/50 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Insights & Analytics</h3>
              <p className="text-gray-700">
                Understand your spending patterns with detailed reports and visualizations.
              </p>
            </div>
            <div className="bg-gray-700/50 p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-600/50">
              <div className="w-12 h-12 bg-orange-900/50 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Secure & Private</h3>
              <p className="text-gray-700">
                Your financial data is encrypted and stored securely. Your privacy is our priority.
              </p>
            </div>
            <div className="bg-gray-700/50 p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-600/50">
              <div className="w-12 h-12 bg-indigo-900/50 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Auto Categorization</h3>
              <p className="text-gray-700">
                Transactions are automatically categorized using smart AI, saving you time.
              </p>
            </div>
            <div className="bg-gray-700/50 p-8 rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-600/50">
              <div className="w-12 h-12 bg-pink-900/50 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Goal Setting</h3>
              <p className="text-gray-700">
                Set financial goals and track your progress toward achieving them.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 px-6 sm:px-8 lg:px-12 bg-gray-100">
        <div className="max-w-7xl mx-auto">
          <ScrollReveal className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
              Simple, powerful, and free
            </h2>
            <p className="text-xl text-gray-700 max-w-2xl mx-auto">
              Get started in minutes. No complicated setup required.
            </p>
          </ScrollReveal>
          <ScrollReveal className="grid md:grid-cols-3 gap-12">
            <div className="text-center">
              <div className="w-16 h-16 bg-white text-gray-900 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                1
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Sign Up Free</h3>
              <p className="text-gray-700">
                Create your account in seconds. No credit card required.
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white text-gray-900 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                2
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Connect Your Accounts</h3>
              <p className="text-gray-700">
                Securely link your bank accounts or add transactions manually.
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white text-gray-900 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-6">
                3
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">Start Tracking</h3>
              <p className="text-gray-700">
                Watch your spending insights appear automatically.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6 sm:px-8 lg:px-12 bg-gray-100">
        <ScrollReveal className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-6">
            Ready to take control of your finances?
          </h2>
          <p className="text-xl text-gray-700 mb-8">
            Join thousands of people who are already tracking their spending and achieving their financial goals.
          </p>
          <Link href="/auth" className="bg-white text-gray-900 px-8 py-4 rounded-lg text-lg font-semibold hover:bg-gray-100 transition-colors shadow-lg inline-block">
            Get Started Free
          </Link>
        </ScrollReveal>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 sm:px-8 lg:px-12 bg-gray-100 border-t border-gray-300">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="text-2xl font-bold text-gray-900 mb-4">SpendTracker</div>
              <p className="text-gray-700 text-sm">
                Take control of your spending and achieve your financial goals.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-gray-700">
                <li><a href="#" className="hover:text-gray-900 transition-colors">Features</a></li>
                <li><a href="#" className="hover:text-gray-900 transition-colors">Pricing</a></li>
                <li><a href="#" className="hover:text-gray-900 transition-colors">Security</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-gray-700">
                <li><a href="#" className="hover:text-gray-900 transition-colors">About</a></li>
                <li><a href="#" className="hover:text-gray-900 transition-colors">Blog</a></li>
                <li><a href="#" className="hover:text-gray-900 transition-colors">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-4">Legal</h4>
              <ul className="space-y-2 text-sm text-gray-700">
                <li><a href="#" className="hover:text-gray-900 transition-colors">Privacy</a></li>
                <li><a href="#" className="hover:text-gray-900 transition-colors">Terms</a></li>
                <li><a href="#" className="hover:text-gray-900 transition-colors">Cookies</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-gray-800 text-center text-sm text-gray-400">
            © 2024 SpendTracker. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}



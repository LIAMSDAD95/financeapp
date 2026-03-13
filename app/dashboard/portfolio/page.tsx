'use client'

export default function PortfolioPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Portfolio</h2>
        <p className="text-gray-600">View and manage your investment portfolio</p>
      </div>
      <div className="bg-white rounded-xl p-12 text-center border border-gray-300">
        <svg
          className="w-16 h-16 text-gray-400 mx-auto mb-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Portfolio Overview</h3>
        <p className="text-gray-600">
          Your investment portfolio details and performance metrics will be displayed here.
        </p>
      </div>
    </div>
  )
}



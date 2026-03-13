'use client'

export default function EquityPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Equity</h2>
        <p className="text-gray-600">Track your equity and net worth over time</p>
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
            d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
          />
        </svg>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Equity Tracking</h3>
        <p className="text-gray-600">
          Your equity and net worth information will be displayed here.
        </p>
      </div>
    </div>
  )
}



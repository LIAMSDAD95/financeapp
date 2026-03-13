'use client'

export default function InvestPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Invest</h2>
        <p className="text-gray-600">Explore investment opportunities and strategies</p>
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
            d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
          />
        </svg>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">Investment Tools</h3>
        <p className="text-gray-600">
          Investment recommendations and tools will be available here.
        </p>
      </div>
    </div>
  )
}



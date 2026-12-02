import React from 'react'

export function ChevronIcon({ className = '' }: { className?: string }): React.ReactElement {
  return (
    <svg
      className={`chevron ${className}`.trim()}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7.5 5L12.5 10L7.5 15" />
    </svg>
  )
}

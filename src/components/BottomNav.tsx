import { NavLink } from 'react-router-dom'
import type { ReactNode } from 'react'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
}

const navItems: NavItem[] = [
  {
    to: '/',
    label: '今日',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
        <path d="M9.5 21v-6h5v6" />
      </svg>
    ),
  },
  {
    to: '/calendar',
    label: '日历',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <line x1="8" y1="2.5" x2="8" y2="6" />
        <line x1="16" y1="2.5" x2="16" y2="6" />
      </svg>
    ),
  },
  {
    to: '/shop',
    label: '心愿',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <rect x="3" y="8.5" width="18" height="4" rx="1" />
        <path d="M5 12.5V20h14v-7.5" />
        <line x1="12" y1="8.5" x2="12" y2="20" />
        <path d="M12 8.5S10.5 3.5 7.8 4.2C6.3 4.6 6.2 6.8 7.6 7.7c1.4.9 4.4.8 4.4.8z" />
        <path d="M12 8.5s1.5-5 4.2-4.3c1.5.4 1.6 2.6.2 3.5-1.4.9-4.4.8-4.4.8z" />
      </svg>
    ),
  },
  {
    to: '/settings',
    label: '任务',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <path d="m3 6 1.5 1.5L7 5" />
        <path d="m3 12 1.5 1.5L7 11" />
        <path d="m3 18 1.5 1.5L7 17" />
        <line x1="11" y1="6" x2="21" y2="6" />
        <line x1="11" y1="12" x2="21" y2="12" />
        <line x1="11" y1="18" x2="21" y2="18" />
      </svg>
    ),
  },
]

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-sand-300/60 bg-sand-50/95 backdrop-blur supports-[backdrop-filter]:bg-sand-50/80">
      <div className="mx-auto flex max-w-lg px-2 pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className="flex flex-1 flex-col items-center gap-1 py-2.5"
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-9 w-12 items-center justify-center rounded-2xl transition-colors ${
                    isActive ? 'bg-brand-500 text-white' : 'text-ink-400'
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`text-xs font-medium transition-colors ${
                    isActive ? 'text-brand-600' : 'text-ink-400'
                  }`}
                >
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

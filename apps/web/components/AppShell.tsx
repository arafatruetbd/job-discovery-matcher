'use client';

import { ReactNode, useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { SidebarNavigation } from './SidebarNavigation';

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  // Close sidebar drawer automatically when pathname changes on mobile
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  return (
    <div className="app-shell-container">
      {/* Mobile Header Bar */}
      <header className="mobile-header-bar">
        <button
          className="mobile-menu-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: '24px', height: '24px' }}>
            {mobileMenuOpen ? (
              <>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </>
            ) : (
              <>
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
        <span className="mobile-brand-title">Job Discovery Matcher</span>
      </header>

      {/* Sidebar Wrapper */}
      <div className={`app-sidebar-wrapper ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="mobile-sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
        <div className="app-sidebar-content">
          <SidebarNavigation />
        </div>
      </div>

      {/* Main Content Area */}
      <main className="app-main-content">
        {children}
      </main>
    </div>
  );
}

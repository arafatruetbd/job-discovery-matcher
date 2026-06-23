'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1';

export function SidebarNavigation() {
  const pathname = usePathname();

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}/profile`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error();
      return res.json();
    },
    retry: false,
  });

  const profile = profileQuery.data;

  // Calculate completeness score out of 100%
  let qualityPct = 0;
  if (profile) {
    let score = 0;
    const checks = [
      !!profile.displayName,
      !!profile.currentLocation,
      typeof profile.totalYearsExperience === 'number' && profile.totalYearsExperience > 0,
      profile.germanLevel && profile.germanLevel !== 'NONE' && profile.germanLevel !== 'UNKNOWN',
      profile.englishLevel && profile.englishLevel !== 'NONE' && profile.englishLevel !== 'UNKNOWN',
      profile.workAuthorization && profile.workAuthorization !== 'NOT_SPECIFIED',
      profile.targetRoles && profile.targetRoles.length > 0,
      profile.preferredEmploymentTypes && profile.preferredEmploymentTypes.length > 0,
      profile.preferredLocations && profile.preferredLocations.length > 0,
      profile.skills && profile.skills.length > 0,
    ];
    checks.forEach((val) => {
      if (val) score += 10;
    });
    qualityPct = score;
  }

  const navItems = [
    {
      label: 'Dashboard',
      href: '/dashboard',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      ),
    },
    {
      label: 'Jobs',
      href: '/jobs',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      ),
    },
    {
      label: 'Profile',
      href: '/profile',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    {
      label: 'Sources',
      href: '/sources',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
          <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
        </svg>
      ),
    },
    {
      label: 'Collection Runs',
      href: '/collection-runs',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="sidebar-nav-container">
      <div className="sidebar-brand">
        <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <line x1="12" y1="2" x2="12" y2="22" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span>Job Discovery Matcher</span>
      </div>

      <nav className="sidebar-links" aria-label="Sidebar navigation">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} className={`sidebar-link ${isActive ? 'active' : ''}`} href={item.href}>
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Profile Quality Indicator */}
      <div className="sidebar-profile-quality">
        <div className="profile-quality-circle">
          <svg className="progress-ring" width="40" height="40">
            <circle className="progress-ring-circle-bg" stroke="#1e293b" strokeWidth="4" fill="transparent" r="16" cx="20" cy="20" />
            <circle
              className="progress-ring-circle-fill"
              stroke="#10b981"
              strokeWidth="4"
              fill="transparent"
              r="16"
              cx="20"
              cy="20"
              strokeDasharray={`${2 * Math.PI * 16}`}
              strokeDashoffset={`${2 * Math.PI * 16 * (1 - qualityPct / 100)}`}
              strokeLinecap="round"
            />
          </svg>
          <div className="progress-ring-text">{qualityPct}%</div>
        </div>
        <div className="profile-quality-info">
          <div className="profile-quality-label">Profile Quality</div>
          <div className="profile-quality-sub">{qualityPct}% Complete</div>
        </div>
      </div>
    </aside>
  );
}

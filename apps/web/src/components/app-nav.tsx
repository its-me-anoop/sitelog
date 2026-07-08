'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { Role } from '@sitelog/core';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

const NAV_ITEMS = [
  { href: 'sites', label: 'Sites' },
  { href: 'team', label: 'Team' },
];

/** BIL-2: Owner-only, matching the server-side gate in
 * `app/org/[orgId]/billing/page.tsx` — hiding the link for non-Owners is
 * courtesy only (RBAC-9), the page itself still 403s a direct visit. */
const OWNER_NAV_ITEMS = [{ href: 'billing', label: 'Billing' }];

export function AppNav({
  orgId,
  orgName,
  role,
  email,
}: {
  orgId: string;
  orgName: string;
  role: Role;
  email: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const navItems = role === 'owner' ? [...NAV_ITEMS, ...OWNER_NAV_ITEMS] : NAV_ITEMS;

  async function handleLogout() {
    await fetch('/api/auth/session', { method: 'DELETE' });
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="flex items-center justify-between border-b border-border bg-surface px-6 py-3">
      <div className="flex items-center gap-8">
        <Link
          href={`/org/${orgId}`}
          className="font-display text-lg font-semibold text-text-primary"
        >
          SiteLog
        </Link>
        <nav className="flex items-center gap-1" aria-label="Organisation">
          {navItems.map((item) => {
            const href = `/org/${orgId}/${item.href}`;
            const active = pathname?.startsWith(href);
            return (
              <Link
                key={item.href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-brand-100 text-brand-700'
                    : 'text-text-secondary hover:bg-bg-subtle hover:text-text-primary'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <span
            aria-disabled="true"
            title="Coming soon"
            className="cursor-not-allowed rounded-md px-3 py-1.5 text-sm font-medium text-text-muted"
          >
            Checks <span className="text-xs">(coming soon)</span>
          </span>
        </nav>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="sm">
              {orgName} · {roleLabel(role)}
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <div className="px-2 py-1.5 text-xs text-text-muted">{email}</div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleLogout}>Log out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

function roleLabel(role: Role): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

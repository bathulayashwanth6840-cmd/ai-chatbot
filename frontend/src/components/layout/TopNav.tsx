import { useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  ChevronDown,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import type { NotificationItem, Ticket, WorkspaceSettings } from '../../types/support';

interface TopNavProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  tickets: Ticket[];
  onSelectTicketFromSearch: (ticketId: number) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onOpenNewTicket: () => void;
  onOpenMobileSidebar: () => void;
  settings: WorkspaceSettings;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function TopNav({
  searchQuery,
  onSearchChange,
  tickets,
  onSelectTicketFromSearch,
  notifications,
  onMarkAllRead,
  onOpenNewTicket,
  onOpenMobileSidebar,
  settings,
  theme,
  onToggleTheme,
}: TopNavProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const quickMatches = searchQuery.trim()
    ? tickets
        .filter((t) => {
          const q = searchQuery.toLowerCase();
          return (
            t.subject.toLowerCase().includes(q) ||
            t.customer.name.toLowerCase().includes(q) ||
            t.customer.company.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            String(t.id).includes(q)
          );
        })
        .slice(0, 5)
    : [];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#080f1f]/90 px-4 backdrop-blur-md sm:px-6">
      {/* Left: Mobile toggle + Workspace badge */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#0d172e] px-3 py-1.5 sm:flex">
          <Building2 className="h-3.5 w-3.5 text-blue-400" />
          <span className="text-xs font-semibold text-slate-200">
            {settings.workspaceName}
          </span>
          <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
            PROD
          </span>
        </div>
      </div>

      {/* Center: Global Search */}
      <div className="relative flex-1 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tickets, customers, or issues..."
          className="w-full rounded-xl border border-slate-800 bg-[#0d172e] py-2 pl-9 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
        />

        {searchFocused && searchQuery.trim() && (
          <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-slate-700/80 bg-[#0d172e] p-2 shadow-2xl">
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Matching Tickets ({quickMatches.length})
            </p>
            {quickMatches.length === 0 ? (
              <p className="px-2 py-3 text-xs text-slate-400">No matching tickets found.</p>
            ) : (
              quickMatches.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onMouseDown={() => onSelectTicketFromSearch(t.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-800/80 cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-100">
                      #{t.id} · {t.subject}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {t.customer.name} ({t.customer.company})
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-medium text-blue-300">
                    {t.category}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right: Actions + Notifications + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenNewTicket}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-md shadow-blue-950/50 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Ticket</span>
        </button>

        {/* Dark / Light Mode Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          data-testid="theme-toggle"
          className="rounded-xl border border-slate-800 bg-[#0d172e] p-2 text-slate-300 transition hover:border-slate-700 hover:text-white cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-300" />
          ) : (
            <Moon className="h-4 w-4 text-slate-700" />
          )}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative rounded-xl border border-slate-800 bg-[#0d172e] p-2 text-slate-300 transition hover:border-slate-700 hover:text-white cursor-pointer"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-slate-700/80 bg-[#0d172e] p-3 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-semibold text-white">Notifications</span>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              </div>
              <div className="mt-2 space-y-1.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl p-2.5 text-xs transition ${
                      n.unread ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-slate-900/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-100">{n.title}</span>
                      <span className="text-[10px] text-slate-400">{n.time}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{n.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#0d172e] py-1.5 pl-2 pr-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 text-xs font-bold text-white">
            {settings.agentName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)}
          </div>
          <div className="hidden md:block">
            <p className="text-xs font-semibold leading-none text-slate-100">
              {settings.agentName}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">{settings.agentRole}</p>
          </div>
          <ChevronDown className="hidden h-3.5 w-3.5 text-slate-500 md:block" />
        </div>
      </div>
    </header>
  );
}

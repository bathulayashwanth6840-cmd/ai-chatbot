import {
  BarChart3,
  Bot,
  Brain,
  Database,
  LayoutDashboard,
  Lightbulb,
  Settings,
  Sparkles,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import type { NavPage, SystemStatus } from '../../types/support';

interface SidebarProps {
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  openTicketCount: number;
  status: SystemStatus | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: 'tickets';
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'tickets', label: 'Support Tickets', icon: Ticket, badgeKey: 'tickets' },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'memory', label: 'Memory Center', icon: Database },
  { id: 'insights', label: 'Knowledge Insights', icon: Lightbulb },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activePage,
  onSelectPage,
  openTicketCount,
  status,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNav = (page: NavPage) => {
    onSelectPage(page);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-800/80 bg-[#080f1f] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-900/40">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-white">
                SupportIQ
              </span>
              <span className="block text-[11px] font-medium text-blue-300/80">
                Hindsight AI Platform
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800/80 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Platform
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600/25 to-indigo-600/15 text-white border border-blue-500/30 shadow-sm'
                    : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 transition ${
                      isActive ? 'text-blue-400' : 'text-slate-400 group-hover:text-blue-300'
                    }`}
                  />
                  {item.label}
                </span>

                {item.badgeKey === 'tickets' && openTicketCount > 0 && (
                  <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-[11px] font-semibold text-blue-300">
                    {openTicketCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* System Stack Status */}
        <div className="border-t border-slate-800/80 p-4">
          <div className="rounded-xl border border-slate-800 bg-[#0d172e] p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Brain className="h-4 w-4 text-blue-400" />
              Engine Health
            </div>

            <div className="mt-2.5 space-y-2 text-[11px]">
              <div className="flex items-center justify-between" title={status?.groq_error || undefined}>
                <span className="text-slate-400">Groq</span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    status === null
                      ? 'text-slate-400'
                      : status.groq_connected
                        ? 'text-emerald-400'
                        : 'text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      status === null
                        ? 'bg-slate-400'
                        : status.groq_connected
                          ? 'bg-emerald-400'
                          : 'bg-rose-400'
                    }`}
                  />
                  {status === null ? 'Checking...' : status.groq_connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>

              <div className="flex items-center justify-between" title={status?.hindsight_error || undefined}>
                <span className="text-slate-400">Hindsight</span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    status === null
                      ? 'text-slate-400'
                      : status.hindsight_connected
                        ? 'text-emerald-400'
                        : 'text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      status === null
                        ? 'bg-slate-400'
                        : status.hindsight_connected
                          ? 'bg-emerald-400'
                          : 'bg-rose-400'
                    }`}
                  />
                  {status === null ? 'Checking...' : status.hindsight_connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>

              <div className="flex items-center justify-between" title={status?.database_error || undefined}>
                <span className="text-slate-400">Database</span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium ${
                    status === null
                      ? 'text-slate-400'
                      : status.database_connected
                        ? 'text-emerald-400'
                        : 'text-rose-300'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      status === null
                        ? 'bg-slate-400'
                        : status.database_connected
                          ? 'bg-emerald-400'
                          : 'bg-rose-400'
                    }`}
                  />
                  {status === null ? 'Checking...' : status.database_connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopNav } from './components/layout/TopNav';
import { AIAssistantPage } from './components/pages/AIAssistantPage';
import { AnalyticsPage } from './components/pages/AnalyticsPage';
import { CustomersPage } from './components/pages/CustomersPage';
import { KnowledgeInsightsPage } from './components/pages/KnowledgeInsightsPage';
import { MemoryCenterPage } from './components/pages/MemoryCenterPage';
import { OverviewPage } from './components/pages/OverviewPage';
import { SettingsPage } from './components/pages/SettingsPage';
import { SupportTicketsPage } from './components/pages/SupportTicketsPage';
import { NewTicketModal } from './components/tickets/NewTicketModal';
import {
  DEMO_CUSTOMERS,
  DEMO_INSIGHTS,
  DEMO_NOTIFICATIONS,
  DEMO_TICKETS,
} from './data/demoData';
import { api } from './services/api';
import type {
  AISuggestionResponse,
  CreateTicketInput,
  Customer,
  InsightsResponse,
  MessageSender,
  NavPage,
  NotificationItem,
  SystemStatus,
  Ticket,
  TicketFilter,
  TicketStatus,
  WorkspaceSettings,
} from './types/support';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>(DEMO_TICKETS);
  const [customers, setCustomers] = useState<Customer[]>(DEMO_CUSTOMERS);
  const [insights, setInsights] = useState<InsightsResponse>(DEMO_INSIGHTS);
  const [loadingInsights, setLoadingInsights] = useState(false);

  const [openedTicketId, setOpenedTicketId] = useState<number | null>(null);
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const [ticketSearch, setTicketSearch] = useState('');
  const [suggestion, setSuggestion] = useState<AISuggestionResponse | null>(null);
  const [loadingSuggestion, setLoadingSuggestion] = useState(false);

  const THEME_STORAGE_KEY = 'supportiq_theme_v1';
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage read failures
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write failures
    }
  }, [theme]);

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const SETTINGS_STORAGE_KEY = 'supportiq_workspace_settings_v1';
  const [workspaceSettings, setWorkspaceSettings] = useState<WorkspaceSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as WorkspaceSettings;
    } catch {
      // Ignore storage read failures
    }
    return {
      workspaceName: 'SupportIQ Enterprise',
      agentName: 'Aarav Mehta',
      agentRole: 'Lead Support Architect',
      groqModel: 'openai/gpt-oss-20b',
      autoRecallEnabled: true,
      autoRetainFeedback: true,
      slaAlertMinutes: 30,
    };
  });

  const handleSaveSettings = (updated: WorkspaceSettings) => {
    setWorkspaceSettings(updated);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage write failures
    }
  };

  const loadStatus = useCallback(async () => {
    const sysStatus = await api.getStatus();
    setStatus(sysStatus);
    return sysStatus;
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoadingInsights(true);
    try {
      const [ticketRows, customerRows, insightRows] = await Promise.all([
        api.getTickets(),
        api.getCustomers(),
        api.getInsights(),
      ]);
      setTickets(ticketRows);
      setCustomers(customerRows);
      setInsights(insightRows);
    } finally {
      setLoadingInsights(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    loadStatus().then((sysStatus) => {
      if (cancelled) return;
      // Retry once briefly in case backend was restarting during HMR/reload
      if (!sysStatus.database_connected && sysStatus.database_error) {
        retryTimer = setTimeout(() => {
          if (!cancelled) {
            void loadStatus();
          }
        }, 3000);
      }
    });

    void loadInitialData();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [loadInitialData, loadStatus]);

  // Filter + search tickets in React state (scoped strictly to ticketSearch)
  const filteredTickets = useMemo(() => {
    const query = ticketSearch.trim().toLowerCase();

    return tickets.filter((t) => {
      if (ticketFilter === 'open' && t.status !== 'open') return false;
      if (ticketFilter === 'in_progress' && t.status !== 'in_progress') return false;
      if (ticketFilter === 'resolved' && t.status !== 'resolved') return false;
      if (
        ticketFilter === 'high_priority' &&
        t.priority !== 'high' &&
        t.priority !== 'urgent'
      ) {
        return false;
      }

      if (query) {
        return (
          String(t.id).includes(query) ||
          t.subject.toLowerCase().includes(query) ||
          t.description.toLowerCase().includes(query) ||
          t.product_name.toLowerCase().includes(query) ||
          t.product_version.toLowerCase().includes(query) ||
          t.customer.name.toLowerCase().includes(query) ||
          t.customer.email.toLowerCase().includes(query) ||
          t.assigned_agent.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [tickets, ticketFilter, ticketSearch, globalSearch]);

  const openTicketCount = tickets.filter((t) => t.status === 'open').length;

  const consistentInsights = useMemo<InsightsResponse>(() => {
    const categories = Array.from(
      new Set([
        ...tickets.map((t) => t.category),
        ...insights.recurring_patterns.map((p) => p.category),
      ]),
    );
    const patterns = categories
      .map((cat) => {
        const catTickets = tickets.filter((t) => t.category === cat);
        const existing = insights.recurring_patterns.find((p) => p.category === cat);
        return {
          category: cat,
          ticket_count: catTickets.length,
          open_count: catTickets.filter((t) => t.status !== 'resolved').length,
          worked_solutions: existing?.worked_solutions ?? 0,
          failed_attempts: existing?.failed_attempts ?? 0,
          top_resolution:
            existing?.top_resolution ?? 'No verified resolution recorded yet.',
        };
      })
      .filter((p) => p.ticket_count > 0)
      .sort((a, b) => b.ticket_count - a.ticket_count);

    return {
      ...insights,
      total_tickets: tickets.length,
      resolved_tickets: tickets.filter((t) => t.status === 'resolved').length,
      recurring_patterns: patterns,
    };
  }, [tickets, insights]);

  const openedTicket =
    openedTicketId !== null ? tickets.find((t) => t.id === openedTicketId) ?? null : null;

  // Auto-generate AI suggestion when opening a ticket
  const generateSuggestionForTicket = useCallback(async (ticket: Ticket) => {
    setLoadingSuggestion(true);
    try {
      const res = await api.getAISuggestion(ticket);
      setSuggestion(res);
    } finally {
      setLoadingSuggestion(false);
    }
  }, []);

  const openTicketDetail = async (ticketId: number) => {
    let target = tickets.find((t) => t.id === ticketId) ?? null;
    setOpenedTicketId(ticketId);
    setGlobalSearch('');
    setActivePage('tickets');
    try {
      const fresh = await api.getTicketById(ticketId);
      target = fresh;
      setTickets((prev) => prev.map((t) => (t.id === fresh.id ? fresh : t)));
    } catch {
      // Use existing state ticket if backend is offline
    }
    if (target) {
      generateSuggestionForTicket(target);
    }
  };

  const handleAddCustomer = async (payload: {
    name: string;
    email: string;
    company: string;
    plan: string;
  }) => {
    const created = await api.createCustomer(payload);
    setCustomers((prev) => [created, ...prev]);
  };

  const handleGenerateSuggestion = async () => {
    if (!openedTicket) return;
    await generateSuggestionForTicket(openedTicket);
  };

  const handleSendMessage = async (
    ticketId: number,
    sender: MessageSender,
    content: string,
  ) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    const updated = await api.addMessage(ticketId, sender, content, target);
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleUpdateStatus = async (ticketId: number, newStatus: TicketStatus) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    const updated = await api.updateTicketStatus(ticketId, newStatus, target);
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleAssignAgent = async (ticketId: number, agentName: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;
    const updated = await api.updateTicket(ticketId, { assigned_agent: agentName }, target);
    setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleCreateTicket = async (payload: CreateTicketInput) => {
    const created = await api.createTicket(payload, tickets, customers);
    setTickets((prev) => [created, ...prev]);

    setCustomers((prev) => {
      const exists = prev.some(
        (c) => c.email.toLowerCase() === created.customer.email.toLowerCase(),
      );
      if (exists) {
        return prev.map((c) =>
          c.email.toLowerCase() === created.customer.email.toLowerCase()
            ? { ...c, total_tickets: c.total_tickets + 1, last_active: 'Just now' }
            : c,
        );
      }
      return [created.customer, ...prev];
    });

    setOpenedTicketId(created.id);
    setActivePage('tickets');
    await generateSuggestionForTicket(created);
  };

  const handleSubmitResolutionFeedback = async (
    ticketId: number,
    outcome: 'successful' | 'unsuccessful',
    notes: string,
  ): Promise<{ memory_retained?: boolean; memory_error?: string | null }> => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return { memory_retained: false, memory_error: 'Ticket not found' };

    const solutionText =
      notes ||
      suggestion?.recommended_steps?.[0] ||
      `Resolution attempt for: ${target.subject}`;

    const fbSaved = await api.recordFeedback(ticketId, {
      solution_tried: solutionText,
      outcome,
      notes,
      submitted_by: workspaceSettings.agentName,
    });

    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: outcome === 'successful' ? 'resolved' : t.status,
              updated_at: new Date().toISOString(),
              feedback_history: [fbSaved, ...(t.feedback_history ?? [])],
            }
          : t,
      ),
    );

    if (fbSaved.memory_retained) {
      const memoryOutcome = outcome === 'successful' ? 'worked' : 'failed';
      const newMem = {
        id: `hs-${Date.now()}`,
        bank_id: `supportiq-customer-${target.customer_id}`,
        customer_id: target.customer_id,
        ticket_id: target.id,
        category: target.category,
        summary: `${outcome === 'successful' ? '[WORKED]' : '[FAILED]'} ${target.customer.name} · ${target.product_name} ${target.product_version}`,
        solution_tried: solutionText,
        outcome: memoryOutcome as 'worked' | 'failed',
        source: 'hindsight' as const,
        relevance_score: 0.99,
        created_at: new Date().toISOString(),
      };

      setInsights((prev) => ({
        ...prev,
        total_memories: prev.total_memories + 1,
        worked_count: prev.worked_count + (outcome === 'successful' ? 1 : 0),
        failed_count: prev.failed_count + (outcome === 'unsuccessful' ? 1 : 0),
        recent_memories: [newMem, ...prev.recent_memories],
      }));
    }

    return {
      memory_retained: fbSaved.memory_retained,
      memory_error: fbSaved.memory_error,
    };
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#060b16] text-slate-100">
      <Sidebar
        activePage={activePage}
        onSelectPage={(page) => {
          setActivePage(page);
          if (page !== 'tickets') setOpenedTicketId(null);
        }}
        openTicketCount={openTicketCount}
        status={status}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopNav
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          tickets={tickets}
          onSelectTicketFromSearch={openTicketDetail}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
          }
          onOpenNewTicket={() => setIsNewModalOpen(true)}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          settings={workspaceSettings}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        />

        <main className="flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.12),_transparent_55%)] p-4 sm:p-6">
          {activePage === 'overview' && (
            <OverviewPage
              tickets={tickets}
              insights={consistentInsights}
              theme={theme}
              onSelectTicket={openTicketDetail}
              onOpenTicketsPage={() => {
                setOpenedTicketId(null);
                setActivePage('tickets');
              }}
              onOpenInsightsPage={() => setActivePage('insights')}
            />
          )}

          {activePage === 'tickets' && (
            <SupportTicketsPage
              tickets={filteredTickets}
              allTickets={tickets}
              openedTicketId={openedTicketId}
              onOpenTicket={openTicketDetail}
              onCloseTicket={() => setOpenedTicketId(null)}
              ticketFilter={ticketFilter}
              onTicketFilterChange={setTicketFilter}
              searchQuery={ticketSearch}
              onSearchChange={setTicketSearch}
              onOpenNewTicketModal={() => setIsNewModalOpen(true)}
              onUpdateStatus={handleUpdateStatus}
              onAssignAgent={handleAssignAgent}
              onSendMessage={handleSendMessage}
              suggestion={suggestion}
              loadingSuggestion={loadingSuggestion}
              onGenerateSuggestion={handleGenerateSuggestion}
              onSubmitResolutionFeedback={handleSubmitResolutionFeedback}
            />
          )}

          {activePage === 'customers' && (
            <CustomersPage
              customers={customers}
              tickets={tickets}
              onOpenCustomerTicket={openTicketDetail}
              onAddCustomer={handleAddCustomer}
            />
          )}

          {activePage === 'assistant' && (
            <AIAssistantPage
              customers={customers}
              tickets={tickets}
              memories={consistentInsights.recent_memories}
              onOpenTicket={openTicketDetail}
              onAddSampleMemory={(mem) =>
                setInsights((prev) => ({
                  ...prev,
                  total_memories: prev.total_memories + 1,
                  worked_count: prev.worked_count + (mem.outcome === 'worked' ? 1 : 0),
                  failed_count: prev.failed_count + (mem.outcome === 'failed' ? 1 : 0),
                  recent_memories: [mem, ...prev.recent_memories],
                }))
              }
            />
          )}

          {activePage === 'memory' && (
            <MemoryCenterPage
              customers={customers}
              tickets={tickets}
              memories={consistentInsights.recent_memories}
              insights={consistentInsights}
              memoryProvider={
                status?.hindsight_connected
                  ? 'Hindsight Persistent Memory'
                  : 'Hindsight Disconnected'
              }
              onOpenTicket={openTicketDetail}
            />
          )}

          {activePage === 'insights' && (
            <KnowledgeInsightsPage
              tickets={tickets}
              insights={consistentInsights}
              onRefresh={loadInitialData}
              onOpenTicket={openTicketDetail}
              loading={loadingInsights}
            />
          )}

          {activePage === 'analytics' && (
            <AnalyticsPage tickets={tickets} insights={consistentInsights} theme={theme} />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={workspaceSettings}
              onSaveSettings={handleSaveSettings}
              status={status}
            />
          )}
        </main>
      </div>

      <NewTicketModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onCreate={handleCreateTicket}
      />
    </div>
  );
}

export default App;

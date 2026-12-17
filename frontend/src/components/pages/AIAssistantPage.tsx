import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Bot,
  Brain,
  CheckCircle2,
  Database,
  History,
  MessageSquarePlus,
  SearchX,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  assistantApi,
  buildCustomerMemoryContext,
  createInitialConversation,
} from '../../services/assistantApi';
import type {
  AssistantConversation,
  AssistantMessage,
  Customer,
  MemoryContextStatus,
  MemoryItem,
  Ticket,
} from '../../types/support';
import { ContextPanel } from '../assistant/ContextPanel';
import { MarkdownMessage } from '../ui/MarkdownMessage';

interface AIAssistantPageProps {
  customers: Customer[];
  tickets: Ticket[];
  memories: MemoryItem[];
  onOpenTicket: (ticketId: number) => void;
  onAddSampleMemory: (mem: MemoryItem) => void;
}

const MEMORY_INDICATOR_UI: Record<
  MemoryContextStatus,
  { label: string; cls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  memory_retrieved: {
    label: 'Memory retrieved',
    cls: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
    icon: CheckCircle2,
  },
  no_memory_found: {
    label: 'No relevant memory found',
    cls: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
    icon: SearchX,
  },
  new_info_stored: {
    label: 'New information stored',
    cls: 'border-cyan-500/35 bg-cyan-500/15 text-cyan-300',
    icon: BookmarkPlus,
  },
  memory_unavailable: {
    label: 'Memory unavailable',
    cls: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
    icon: AlertTriangle,
  },
};

function getSuggestedQuestions(customer: Customer): string[] {
  return [
    `What previous history and resolutions do we have in Hindsight for ${customer.name}?`,
    `What troubleshooting steps failed previously for ${customer.company}?`,
    'How do we configure custom Kubernetes DNS failover?',
  ];
}

export function AIAssistantPage({
  customers,
  tickets,
  onOpenTicket,
  onAddSampleMemory,
}: AIAssistantPageProps) {
  const defaultCustomer = customers[0];
  const [selectedCustomerId, setSelectedCustomerId] = useState<number>(
    defaultCustomer?.id ?? 1,
  );
  const [conversations, setConversations] = useState<AssistantConversation[]>(() =>
    defaultCustomer ? [createInitialConversation(defaultCustomer)] : [],
  );
  const [activeConvId, setActiveConvId] = useState<string>(
    () => conversations[0]?.id ?? '',
  );

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [memoryIndicator, setMemoryIndicator] =
    useState<MemoryContextStatus>('no_memory_found');
  const [newTipText, setNewTipText] = useState('');
  const [showStoreForm, setShowStoreForm] = useState(false);

  // Real Hindsight context fetched per customer
  const [hindsightAvailable, setHindsightAvailable] = useState(false);
  const [hindsightError, setHindsightError] = useState<string | null>(null);
  const [customerMemories, setCustomerMemories] = useState<MemoryItem[]>([]);
  const [sharedMemories, setSharedMemories] = useState<MemoryItem[]>([]);

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) ?? customers[0];

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) ?? conversations[0];

  const loadCustomerContext = useCallback(async (cid: number) => {
    try {
      const ctx = await assistantApi.fetchCustomerMemoryContext(cid);
      setHindsightAvailable(ctx.hindsight_available);
      setHindsightError(ctx.hindsight_error ?? null);
      setCustomerMemories(ctx.customer_memories);
      setSharedMemories(ctx.shared_memories);
      if (!ctx.hindsight_available) {
        setMemoryIndicator('memory_unavailable');
      } else if (ctx.customer_memories.length > 0 || ctx.shared_memories.length > 0) {
        setMemoryIndicator('memory_retrieved');
      } else {
        setMemoryIndicator('no_memory_found');
      }
    } catch (err) {
      setHindsightAvailable(false);
      setHindsightError(err instanceof Error ? err.message : 'Context load failed');
      setCustomerMemories([]);
      setSharedMemories([]);
    }
  }, []);

  useEffect(() => {
    if (selectedCustomer?.id) {
      loadCustomerContext(selectedCustomer.id);
    }
  }, [selectedCustomer?.id, loadCustomerContext]);

  const customerContext = useMemo(
    () =>
      buildCustomerMemoryContext(
        selectedCustomer,
        tickets,
        customerMemories,
        sharedMemories,
        hindsightAvailable,
        hindsightError,
      ),
    [
      selectedCustomer,
      tickets,
      customerMemories,
      sharedMemories,
      hindsightAvailable,
      hindsightError,
    ],
  );

  const latestMatchedMemories = useMemo(() => {
    const assistantMsgs =
      activeConversation?.messages.filter((m) => m.role === 'assistant') ?? [];
    const last = assistantMsgs[assistantMsgs.length - 1];
    return last?.matchedMemories ?? [];
  }, [activeConversation]);

  const suggestedQuestions = useMemo(
    () => getSuggestedQuestions(selectedCustomer),
    [selectedCustomer],
  );

  const handleCustomerChange = (newCustomerId: number) => {
    setSelectedCustomerId(newCustomerId);
    const existingForCustomer = conversations.find((c) => c.customerId === newCustomerId);
    if (existingForCustomer) {
      setActiveConvId(existingForCustomer.id);
    } else {
      const cust = customers.find((c) => c.id === newCustomerId) ?? selectedCustomer;
      const freshConv = createInitialConversation(cust);
      setConversations((prev) => [freshConv, ...prev]);
      setActiveConvId(freshConv.id);
    }
  };

  const handleNewConversation = () => {
    const freshConv = createInitialConversation(selectedCustomer);
    setConversations((prev) => [freshConv, ...prev]);
    setActiveConvId(freshConv.id);
  };

  const handleSelectConversation = (conv: AssistantConversation) => {
    setActiveConvId(conv.id);
    setSelectedCustomerId(conv.customerId);
    const lastAssistant = [...conv.messages]
      .reverse()
      .find((m) => m.role === 'assistant');
    if (lastAssistant?.memoryStatus) {
      setMemoryIndicator(lastAssistant.memoryStatus);
    }
  };

  const handleSendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isTyping || !activeConversation) return;

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: nowTime,
    };

    const convId = activeConversation.id;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? {
              ...c,
              title: c.messages.length <= 1 ? trimmed.slice(0, 48) : c.title,
              updatedAt: 'Just now',
              messages: [...c.messages, userMsg],
            }
          : c,
      ),
    );
    setInput('');
    setChatError(null);
    setIsTyping(true);

    try {
      const res = await assistantApi.sendMessage(
        {
          customer_id: selectedCustomer.id,
          message: trimmed,
          conversation_id: convId,
        },
        selectedCustomer,
      );

      if (res.memory_status === 'new_info_stored' && res.matched_memories.length > 0) {
        onAddSampleMemory(res.matched_memories[0]);
        await loadCustomerContext(selectedCustomer.id);
      }

      const aiMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        memoryStatus: res.memory_status,
        customerMemoryCount: res.customer_memory_count,
        sharedMemoryCount: res.shared_memory_count,
        retrievedFacts: res.retrieved_facts,
        reflectionSummary: res.reflection_summary,
        matchedMemories: res.matched_memories,
        recommendedSteps: res.recommended_steps,
        avoidSteps: res.avoid_steps,
      };

      setMemoryIndicator(res.memory_status);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, updatedAt: 'Just now', messages: [...c.messages, aiMsg] }
            : c,
        ),
      );
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Unable to reach AI Assistant backend.',
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleStoreCustomMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTipText.trim()) return;
    const storedRes = await assistantApi.storeNewMemory(
      selectedCustomer,
      customerContext.previousComplaints[0]?.category ?? 'General',
      newTipText.trim(),
      'worked',
    );
    if (storedRes.retained) {
      onAddSampleMemory(storedRes.memory);
      setMemoryIndicator('new_info_stored');
      await loadCustomerContext(selectedCustomer.id);
    } else {
      setMemoryIndicator('memory_unavailable');
    }

    const storedNotice: AssistantMessage = {
      id: `mem-${Date.now()}`,
      role: 'assistant',
      content: storedRes.retained
        ? `### Stored in Hindsight\nConfirmed retained in **${storedRes.memory.bank_id}** for **${selectedCustomer.name}**:\n\n- ${newTipText.trim()}`
        : `### Hindsight Retain Failed\nCould not retain in Hindsight (${storedRes.error || 'Hindsight unavailable'}).`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      memoryStatus: storedRes.retained ? 'new_info_stored' : 'memory_unavailable',
      matchedMemories: storedRes.retained ? [storedRes.memory] : [],
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: [...c.messages, storedNotice] }
          : c,
      ),
    );
    setNewTipText('');
    setShowStoreForm(false);
  };

  const indicatorMeta = MEMORY_INDICATOR_UI[memoryIndicator];
  const IndicatorIcon = indicatorMeta.icon;

  return (
    <div className="flex flex-col gap-5">
      {/* Top Banner */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:px-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
            <Brain className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-white sm:text-lg">
                SupportIQ AI Assistant
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                  hindsightAvailable
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                <Database className="h-3 w-3" />
                {hindsightAvailable
                  ? 'Live Hindsight + Groq Grounded'
                  : 'Hindsight Unavailable'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Retrieves verified customer-scoped memories via Hindsight Recall &amp; Reflect
              before generating Groq recommendations. Never fabricates unstored history.
            </p>
          </div>
        </div>

        {/* Memory Context Indicator */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${indicatorMeta.cls}`}
          >
            <IndicatorIcon className="h-3.5 w-3.5" />
            <span>{indicatorMeta.label}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowStoreForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#081022] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-blue-500/50 hover:text-white cursor-pointer"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-cyan-400" />
            Store Resolution
          </button>
        </div>
      </div>

      {showStoreForm && (
        <form
          onSubmit={handleStoreCustomMemory}
          className="surface-card flex flex-wrap items-center gap-3 rounded-2xl p-4"
        >
          <input
            value={newTipText}
            onChange={(e) => setNewTipText(e.target.value)}
            placeholder={`Retain a verified resolution in Hindsight for ${selectedCustomer.name} (${selectedCustomer.company})...`}
            className="flex-1 min-w-[240px] rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newTipText.trim()}
            className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40 cursor-pointer"
          >
            Retain in Hindsight
          </button>
        </form>
      )}

      {/* Main Responsive Grid: Chat (Left) + Context Panel (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Chat Interface + Previous Conversation History */}
        <div className="surface-card flex min-h-[620px] flex-col overflow-hidden rounded-2xl lg:col-span-8">
          {/* Customer Selector + Previous Conversation History Bar */}
          <div className="border-b border-slate-800/80 bg-[#0b1427] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="assistant-customer-select"
                  className="text-xs font-semibold text-slate-300"
                >
                  Customer:
                </label>
                <select
                  id="assistant-customer-select"
                  value={selectedCustomer.id}
                  onChange={(e) => handleCustomerChange(Number(e.target.value))}
                  className="rounded-xl border border-slate-700 bg-[#070d19] px-3 py-1.5 text-xs font-medium text-white focus:border-blue-500 focus:outline-none cursor-pointer"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.company} ({c.plan})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNewConversation}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/15 px-3 py-1.5 text-xs font-semibold text-blue-300 transition hover:bg-blue-500/25 cursor-pointer"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New Conversation
              </button>
            </div>

            {/* Session History Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-400">
                <History className="h-3.5 w-3.5 text-slate-500" />
                Sessions:
              </span>
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversation?.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                      isActive
                        ? 'border-blue-500/50 bg-blue-500/20 text-white'
                        : 'border-slate-800 bg-[#070d19] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {conv.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Message History */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-[#070d1b]/60 p-5">
            {activeConversation?.messages.map((msg) => {
              const isUser = msg.role === 'user';
              const msgMeta = msg.memoryStatus
                ? MEMORY_INDICATOR_UI[msg.memoryStatus]
                : null;
              const MsgIcon = msgMeta?.icon;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium">
                      {!isUser && <Bot className="h-3.5 w-3.5 text-blue-400" />}
                      {isUser ? 'You (Support Agent)' : 'SupportIQ AI'}
                    </span>
                    <span className="text-slate-500">{msg.timestamp}</span>
                  </div>

                  <div
                    className={`max-w-3xl rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'rounded-tr-sm bg-gradient-to-r from-blue-600 to-indigo-600 text-xs text-white shadow-md shadow-blue-950/40 sm:text-sm'
                        : 'rounded-tl-sm border border-slate-700/80 bg-[#101b34] text-slate-100'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <div className="space-y-3">
                        {/* Markdown Rendered AI Response */}
                        <MarkdownMessage content={msg.content} />

                        {/* Distinct Hindsight Reflection Box */}
                        {msg.reflectionSummary && (
                          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-3 text-xs">
                            <p className="mb-1 font-semibold text-indigo-300">
                              Hindsight Reflect Synthesis
                            </p>
                            <MarkdownMessage content={msg.reflectionSummary} />
                          </div>
                        )}

                        {/* Distinct Source Citations with Ticket #ID */}
                        {msg.matchedMemories && msg.matchedMemories.length > 0 && (
                          <div className="rounded-xl border border-slate-700/70 bg-[#081022] p-3 text-xs">
                            <p className="mb-2 font-semibold text-cyan-300">
                              Source Hindsight Recall Records ({msg.matchedMemories.length})
                            </p>
                            <div className="space-y-1.5">
                              {msg.matchedMemories.map((m) => (
                                <div
                                  key={m.id}
                                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b152a] px-2.5 py-1.5 text-[11px]"
                                >
                                  <span className="min-w-0 flex-1 text-slate-300">
                                    <strong className="text-slate-100">
                                      [
                                      {m.scope === 'customer'
                                        ? `Customer #${m.customer_id}`
                                        : m.scope === 'product'
                                          ? 'Product'
                                          : 'Shared Org'}
                                      {m.ticket_id ? ` · Ticket #${m.ticket_id}` : ''}]
                                    </strong>{' '}
                                    {m.summary}
                                  </span>
                                  {m.ticket_id && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenTicket(m.ticket_id!)}
                                      className="shrink-0 font-mono text-[10px] font-semibold text-blue-300 underline hover:text-white cursor-pointer"
                                    >
                                      #{m.ticket_id}
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {msgMeta && MsgIcon && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/60 pt-2 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${msgMeta.cls}`}
                            >
                              <MsgIcon className="h-3 w-3" />
                              {msgMeta.label}
                            </span>
                            <span className="text-slate-400">
                              Customer memories: {msg.customerMemoryCount ?? 0} · Shared org/product:{' '}
                              {msg.sharedMemoryCount ?? 0}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing / Loading Indicator */}
            {isTyping && (
              <div className="flex items-start gap-2">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-blue-500/30 bg-[#101b34] px-4 py-3 text-xs text-blue-200">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse text-blue-400" />
                  <span>Running Hindsight Recall, Reflect &amp; Groq reasoning...</span>
                  <span className="inline-flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400 [animation-delay:120ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400 [animation-delay:240ms]" />
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Suggested Questions + Input Composer */}
          <div className="border-t border-slate-800/80 bg-[#0b1427] p-4 space-y-3">
            {chatError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                API Error: {chatError}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-slate-400">
                Suggested:
              </span>
              {suggestedQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isTyping}
                  onClick={() => handleSendMessage(q)}
                  className="rounded-lg border border-slate-700/80 bg-[#081022] px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-blue-500/50 hover:text-white disabled:opacity-50 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage(input);
              }}
              className="flex gap-2.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask SupportIQ about ${selectedCustomer.name} (or type "Remember: <fix>" to retain in Hindsight)...`}
                className="flex-1 rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isTyping || !input.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>

        {/* Right: Real Customer & Memory Context Panel */}
        <div className="lg:col-span-4">
          <ContextPanel
            context={customerContext}
            highlightedMemories={latestMatchedMemories}
            onOpenTicket={onOpenTicket}
          />
        </div>
      </div>
    </div>
  );
}

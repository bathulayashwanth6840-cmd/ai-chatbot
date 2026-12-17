import {
  DEMO_CUSTOMERS,
  DEMO_INSIGHTS,
  DEMO_MEMORIES,
  DEMO_TICKETS,
} from '../data/demoData';
import type {
  AISuggestionResponse,
  CreateTicketInput,
  Customer,
  InsightsResponse,
  MemoryOutcome,
  ResolutionFeedback,
  SystemStatus,
  Ticket,
  TicketPriority,
  TicketStatus,
} from '../types/support';

/**
 * Configurable API base URL via Vite environment variables (`VITE_API_BASE_URL`).
 * Accepts either `<origin>` or `<origin>/api` and defaults to `/api` (Vite dev proxy).
 */
function resolveApiBaseUrl(raw?: string): string {
  const cleaned = raw?.trim().replace(/\/+$/, '');
  if (!cleaned) return '/api';
  if (cleaned === '/api' || cleaned.endsWith('/api')) return cleaned;
  return `${cleaned}/api`;
}

export const API_BASE_URL: string = resolveApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
);

export const USE_FASTAPI_BACKEND: boolean =
  import.meta.env.VITE_USE_BACKEND !== 'false';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errBody = (await response.json()) as { detail?: string; error?: string };
      if (typeof errBody.detail === 'string') {
        message = errBody.detail;
      } else if (errBody.error) {
        message = errBody.error;
      }
    } catch {
      const text = await response.text();
      if (text) message = text;
    }
    throw new ApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

export function inferCategoryFromProduct(productName: string, subject: string): string {
  const text = `${productName} ${subject}`.toLowerCase();
  if (text.includes('auth') || text.includes('sso') || text.includes('okta')) {
    return 'Authentication & SSO';
  }
  if (text.includes('webhook') || text.includes('api') || text.includes('hmac')) {
    return 'Webhook & API';
  }
  if (text.includes('sync') || text.includes('connector')) {
    return 'Workspace Sync';
  }
  if (text.includes('bill') || text.includes('invoice')) {
    return 'Billing & Invoices';
  }
  return 'Performance';
}

export function buildLocalSuggestion(ticket: Ticket): AISuggestionResponse {
  const matched = DEMO_MEMORIES.filter(
    (m) => m.customer_id === ticket.customer_id || m.category === ticket.category,
  );
  const worked = matched.filter((m) => m.outcome === 'worked').map((m) => m.solution_tried);
  const failed = matched.filter((m) => m.outcome === 'failed').map((m) => m.solution_tried);

  const firstName = ticket.customer.name.split(' ')[0];
  const reply = worked.length
    ? `Hi ${firstName},\n\nLooking at our persistent Hindsight history for ${ticket.customer.company} on ${ticket.product_name} (${ticket.product_version}), here is the verified resolution that worked previously:\n\n1. ${worked[0]}\n${
        failed.length
          ? `\nWe are skipping steps that failed previously (${failed[0]}).`
          : ''
      }\n\nPlease apply this update and let us know if your issue is resolved!`
    : `Hi ${firstName},\n\nThanks for reporting "${ticket.subject}" on ${ticket.product_name} (${ticket.product_version}). We are reviewing your ${ticket.category} diagnostics for ${ticket.customer.company} and will follow up with exact remediation steps shortly.`;

  return {
    ticket_id: ticket.id,
    suggested_reply: reply,
    root_cause_hypothesis: worked.length
      ? `Hindsight matched ${matched.length} historical memory records in ${ticket.category} for ${ticket.product_name}, identifying a recurring configuration root cause.`
      : `New incident pattern on ${ticket.product_name} ${ticket.product_version}; awaiting verified fix to retain in Hindsight.`,
    recommended_steps:
      worked.length > 0
        ? worked
        : [
            `Inspect ${ticket.product_name} (${ticket.product_version}) configuration logs`,
            'Capture diagnostic headers or stack trace from the affected environment',
            'Record final resolution outcome in Hindsight feedback below',
          ],
    avoid_steps: failed,
    confidence: worked.length > 0 ? 0.94 : 0.76,
    recalled_memories: matched,
    reflection_summary: worked.length
      ? `Prior resolution worked: ${worked[0]}${failed.length ? ` | Avoid: ${failed[0]}` : ''}`
      : 'No prior verified resolutions yet for this pattern.',
    llm_provider: 'Groq (Demo Fallback)',
    memory_provider: 'Hindsight Local Store',
  };
}

export const api = {
  getStatus: async (): Promise<SystemStatus> => {
    if (!USE_FASTAPI_BACKEND) {
      return {
        groq_connected: false,
        groq_configured: false,
        groq_error: 'Backend disabled',
        hindsight_connected: false,
        hindsight_configured: false,
        hindsight_error: 'Backend disabled',
        database_connected: false,
        database_error: 'Backend disabled',
        groq_model: 'llama-3.3-70b-versatile',
        memory_mode: 'hindsight_disconnected',
      };
    }
    try {
      return await request<SystemStatus>('/status');
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Backend unreachable';
      return {
        groq_connected: false,
        groq_configured: false,
        groq_error: reason,
        hindsight_connected: false,
        hindsight_configured: false,
        hindsight_error: reason,
        database_connected: false,
        database_error: reason,
        groq_model: 'llama-3.3-70b-versatile',
        memory_mode: 'hindsight_disconnected',
      };
    }
  },

  getCustomers: async (): Promise<Customer[]> => {
    if (!USE_FASTAPI_BACKEND) return DEMO_CUSTOMERS;
    try {
      const rows = await request<Customer[]>('/customers');
      return rows.map((c, idx) => ({
        ...c,
        last_active: DEMO_CUSTOMERS[idx]?.last_active ?? 'Today',
      }));
    } catch {
      return DEMO_CUSTOMERS;
    }
  },

  createCustomer: async (payload: {
    name: string;
    email: string;
    company?: string;
    plan?: string;
  }): Promise<Customer> => {
    return request<Customer>('/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getTickets: async (): Promise<Ticket[]> => {
    if (!USE_FASTAPI_BACKEND) return DEMO_TICKETS;
    try {
      return await request<Ticket[]>('/tickets');
    } catch {
      return DEMO_TICKETS;
    }
  },

  getTicketById: async (ticketId: number): Promise<Ticket> => {
    return request<Ticket>(`/tickets/${ticketId}`);
  },

  createTicket: async (
    payload: CreateTicketInput,
    existingTickets: Ticket[],
    existingCustomers: Customer[],
  ): Promise<Ticket> => {
    if (USE_FASTAPI_BACKEND) {
      try {
        return await request<Ticket>('/tickets', {
          method: 'POST',
          body: JSON.stringify({
            customer_name: payload.customer_name,
            customer_email: payload.customer_email,
            company: payload.company || 'Independent',
            subject: payload.subject,
            description: payload.description,
            product_name: payload.product_name,
            product_version: payload.product_version,
            category:
              payload.category ||
              inferCategoryFromProduct(payload.product_name, payload.subject),
            priority: payload.priority,
            message: payload.description,
          }),
        });
      } catch (err) {
        if (err instanceof ApiError && err.status < 500) {
          throw err;
        }
      }
    }

    const nowIso = new Date().toISOString();
    const matchedCustomer = existingCustomers.find(
      (c) => c.email.toLowerCase() === payload.customer_email.toLowerCase(),
    );
    const maxTicketId = existingTickets.reduce((max, t) => Math.max(max, t.id), 1042);
    const newId = maxTicketId + 1;
    const category =
      payload.category || inferCategoryFromProduct(payload.product_name, payload.subject);

    const customer: Customer = matchedCustomer
      ? { ...matchedCustomer, total_tickets: matchedCustomer.total_tickets + 1 }
      : {
          id: existingCustomers.length + 10,
          name: payload.customer_name,
          email: payload.customer_email,
          company: payload.company || payload.customer_email.split('@')[1] || 'Enterprise',
          plan: 'Pro',
          total_tickets: 1,
          csat_score: 4.8,
          last_active: 'Just now',
          created_at: nowIso,
        };

    const isRecurring =
      Boolean(matchedCustomer) || existingTickets.some((t) => t.category === category);

    return {
      id: newId,
      customer_id: customer.id,
      customer,
      subject: payload.subject,
      description: payload.description,
      product_name: payload.product_name,
      product_version: payload.product_version,
      category,
      status: 'open',
      priority: payload.priority,
      assigned_agent: 'Aarav Mehta',
      is_recurring: isRecurring,
      created_at: nowIso,
      updated_at: nowIso,
      messages: [
        {
          id: Date.now(),
          ticket_id: newId,
          sender: 'customer',
          content: payload.description,
          created_at: nowIso,
        },
      ],
      feedback_history: [],
    };
  },

  addMessage: async (
    ticketId: number,
    sender: 'customer' | 'agent' | 'ai',
    content: string,
    currentTicket: Ticket,
  ): Promise<Ticket> => {
    if (USE_FASTAPI_BACKEND) {
      try {
        return await request<Ticket>(`/tickets/${ticketId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ sender, content }),
        });
      } catch {
        // Fallback below if backend is offline
      }
    }

    const nowIso = new Date().toISOString();
    return {
      ...currentTicket,
      status:
        sender === 'agent' && currentTicket.status === 'open'
          ? 'in_progress'
          : currentTicket.status,
      updated_at: nowIso,
      messages: [
        ...currentTicket.messages,
        { id: Date.now(), ticket_id: ticketId, sender, content, created_at: nowIso },
      ],
    };
  },

  updateTicket: async (
    ticketId: number,
    patch: {
      status?: TicketStatus;
      priority?: TicketPriority;
      assigned_agent?: string;
    },
    currentTicket: Ticket,
  ): Promise<Ticket> => {
    if (USE_FASTAPI_BACKEND) {
      try {
        return await request<Ticket>(`/tickets/${ticketId}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
      } catch {
        // Fallback below if backend is offline
      }
    }
    return {
      ...currentTicket,
      ...patch,
      updated_at: new Date().toISOString(),
    };
  },

  updateTicketStatus: async (
    ticketId: number,
    status: TicketStatus,
    currentTicket: Ticket,
  ): Promise<Ticket> => {
    return api.updateTicket(ticketId, { status }, currentTicket);
  },

  getAISuggestion: async (ticket: Ticket): Promise<AISuggestionResponse> => {
    if (USE_FASTAPI_BACKEND) {
      try {
        return await request<AISuggestionResponse>(`/tickets/${ticket.id}/ai-suggest`, {
          method: 'POST',
        });
      } catch {
        return buildLocalSuggestion(ticket);
      }
    }
    return buildLocalSuggestion(ticket);
  },

  recordFeedback: async (
    ticketId: number,
    payload: {
      solution_tried: string;
      outcome: MemoryOutcome | 'successful' | 'unsuccessful';
      notes?: string;
      submitted_by?: string;
    },
  ): Promise<ResolutionFeedback> => {
    if (USE_FASTAPI_BACKEND) {
      try {
        return await request<ResolutionFeedback>(`/tickets/${ticketId}/feedback`, {
          method: 'POST',
          body: JSON.stringify({
            outcome:
              payload.outcome === 'worked' || payload.outcome === 'successful'
                ? 'successful'
                : 'unsuccessful',
            solution_tried: payload.solution_tried,
            notes: payload.notes ?? '',
            submitted_by: payload.submitted_by ?? 'Support Agent',
          }),
        });
      } catch {
        // Fallback below if backend is offline
      }
    }

    return {
      id: `fb-${Date.now()}`,
      outcome:
        payload.outcome === 'worked' || payload.outcome === 'successful'
          ? 'successful'
          : 'unsuccessful',
      notes: payload.notes || payload.solution_tried,
      submitted_by: payload.submitted_by || 'Support Agent',
      created_at: new Date().toISOString(),
    };
  },

  getInsights: async (): Promise<InsightsResponse> => {
    if (!USE_FASTAPI_BACKEND) return DEMO_INSIGHTS;
    try {
      return await request<InsightsResponse>('/insights');
    } catch {
      return DEMO_INSIGHTS;
    }
  },
};

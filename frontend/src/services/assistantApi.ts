import type {
  AssistantConversation,
  Customer,
  MemoryContextStatus,
  MemoryItem,
  Ticket,
} from '../types/support';
import { API_BASE_URL, USE_FASTAPI_BACKEND } from './api';

export const USE_REAL_AI_BACKEND = USE_FASTAPI_BACKEND;

export interface AssistantChatRequest {
  customer_id: number;
  message: string;
  conversation_id: string;
}

export interface AssistantChatResponse {
  reply: string;
  memory_status: MemoryContextStatus;
  memory_error?: string | null;
  customer_memory_count?: number;
  shared_memory_count?: number;
  retrieved_facts?: string[];
  reflection_summary?: string;
  matched_memories: MemoryItem[];
  recommended_steps: string[];
  avoid_steps: string[];
  llm_connected?: boolean;
  llm_error?: string | null;
  llm_provider?: string;
  storable_tip?: string;
  is_sample_data: boolean;
}

export interface CustomerMemoryContext {
  customer: Customer;
  previousComplaints: Ticket[];
  successfulSolutions: MemoryItem[];
  failedSolutions: MemoryItem[];
  relevantMemories: MemoryItem[];
  hindsightAvailable: boolean;
  hindsightError?: string | null;
}

export function createInitialConversation(customer: Customer): AssistantConversation {
  return {
    id: `conv-${customer.id}-${Date.now()}`,
    title: `${customer.name} · Session`,
    customerId: customer.id,
    updatedAt: 'Now',
    messages: [
      {
        id: `intro-${customer.id}`,
        role: 'assistant',
        content:
          `Ready to assist with **${customer.name}** (${customer.company}). ` +
          `Ask a question below—SupportIQ will run **Hindsight Recall** and **Hindsight Reflect** ` +
          `against real stored memories before generating **Groq** recommendations.`,
        timestamp: 'Now',
      },
    ],
  };
}

export function buildCustomerMemoryContext(
  customer: Customer,
  allTickets: Ticket[],
  customerMemories: MemoryItem[],
  sharedMemories: MemoryItem[],
  hindsightAvailable: boolean,
  hindsightError?: string | null,
): CustomerMemoryContext {
  const previousComplaints = allTickets.filter(
    (t) =>
      t.customer_id === customer.id ||
      t.customer.email.toLowerCase() === customer.email.toLowerCase(),
  );

  // Separate customer-specific memories first, followed by relevant shared org memories
  const combined = [...customerMemories, ...sharedMemories];
  const successfulSolutions = combined.filter((m) => m.outcome === 'worked');
  const failedSolutions = combined.filter((m) => m.outcome === 'failed');

  return {
    customer,
    previousComplaints,
    successfulSolutions,
    failedSolutions,
    relevantMemories: customerMemories.length ? customerMemories : sharedMemories,
    hindsightAvailable,
    hindsightError,
  };
}

export const assistantApi = {
  async fetchCustomerMemoryContext(customerId: number): Promise<{
    hindsight_available: boolean;
    hindsight_error?: string | null;
    customer_memories: MemoryItem[];
    shared_memories: MemoryItem[];
  }> {
    if (!USE_REAL_AI_BACKEND) {
      return {
        hindsight_available: false,
        hindsight_error: 'Backend disabled',
        customer_memories: [],
        shared_memories: [],
      };
    }

    const response = await fetch(`${API_BASE_URL}/customers/${customerId}/memory-context`);
    if (!response.ok) {
      throw new Error(`Failed to fetch customer memory context (${response.status})`);
    }
    return response.json();
  },

  async sendMessage(
    payload: AssistantChatRequest,
    customer: Customer,
  ): Promise<AssistantChatResponse> {
    if (!USE_REAL_AI_BACKEND) {
      throw new Error('Backend integration is disabled.');
    }

    const trimmed = payload.message.trim();
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith('remember:') ||
      lower.startsWith('note:') ||
      lower.startsWith('new solution:')
    ) {
      const tip = trimmed.replace(/^(remember:|note:|new solution:)/i, '').trim();
      const stored = await assistantApi.storeNewMemory(customer, 'General', tip, 'worked');
      return {
        reply: stored.retained
          ? `### Stored in Hindsight\nConfirmed saved in Hindsight bank **${stored.memory.bank_id}** for **${customer.name}**:\n\n- ${tip}`
          : `### Hindsight Retain Failed\nCould not store memory in Hindsight (${stored.error || 'unavailable'}).`,
        memory_status: stored.retained ? 'new_info_stored' : 'memory_unavailable',
        memory_error: stored.error,
        customer_memory_count: stored.retained ? 1 : 0,
        shared_memory_count: 0,
        retrieved_facts: stored.retained ? [tip] : [],
        reflection_summary: '',
        matched_memories: stored.retained ? [stored.memory] : [],
        recommended_steps: [],
        avoid_steps: [],
        llm_connected: false,
        storable_tip: tip,
        is_sample_data: false,
      };
    }

    const response = await fetch(`${API_BASE_URL}/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let message = `AI Assistant request failed (${response.status})`;
      try {
        const errJson = (await response.json()) as { detail?: string; error?: string };
        if (typeof errJson.detail === 'string') message = errJson.detail;
        else if (errJson.error) message = errJson.error;
      } catch {
        // Keep default message
      }
      throw new Error(message);
    }

    const data = (await response.json()) as {
      reply: string;
      memory_status: MemoryContextStatus;
      memory_error?: string | null;
      customer_memory_count?: number;
      shared_memory_count?: number;
      retrieved_facts?: string[];
      reflection_summary?: string;
      matched_memories: MemoryItem[];
      recommended_steps: string[];
      avoid_steps: string[];
      llm_connected?: boolean;
      llm_error?: string | null;
      llm_provider?: string;
    };

    return {
      reply: data.reply,
      memory_status: data.memory_status,
      memory_error: data.memory_error,
      customer_memory_count: data.customer_memory_count ?? 0,
      shared_memory_count: data.shared_memory_count ?? 0,
      retrieved_facts: data.retrieved_facts ?? [],
      reflection_summary: data.reflection_summary ?? '',
      matched_memories: data.matched_memories,
      recommended_steps: data.recommended_steps,
      avoid_steps: data.avoid_steps,
      llm_connected: data.llm_connected,
      llm_error: data.llm_error,
      llm_provider: data.llm_provider,
      is_sample_data: false,
    };
  },

  async storeNewMemory(
    customer: Customer,
    category: string,
    solutionText: string,
    outcome: 'worked' | 'failed',
  ): Promise<{ memory: MemoryItem; retained: boolean; error?: string | null }> {
    const response = await fetch(`${API_BASE_URL}/assistant/memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_id: customer.id,
        category,
        solution_tried: solutionText,
        outcome,
      }),
    });

    if (!response.ok) {
      return {
        retained: false,
        error: `Hindsight store request failed (${response.status})`,
        memory: {
          id: `err-${Date.now()}`,
          bank_id: 'supportiq',
          customer_id: customer.id,
          ticket_id: null,
          category,
          summary: solutionText,
          solution_tried: solutionText,
          outcome,
          source: 'hindsight',
          relevance_score: 0,
          created_at: new Date().toISOString(),
        },
      };
    }

    const res = (await response.json()) as {
      retained: boolean;
      bank_id: string;
      error?: string | null;
    };

    return {
      retained: res.retained,
      error: res.error,
      memory: {
        id: `hs-mem-${Date.now()}`,
        bank_id: res.bank_id,
        scope: 'customer',
        customer_id: customer.id,
        ticket_id: null,
        category,
        summary: solutionText,
        solution_tried: solutionText,
        outcome,
        source: 'hindsight',
        relevance_score: 1.0,
        created_at: new Date().toISOString(),
      },
    };
  },
};

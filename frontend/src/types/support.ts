export type NavPage =
  | 'overview'
  | 'tickets'
  | 'customers'
  | 'assistant'
  | 'memory'
  | 'insights'
  | 'analytics'
  | 'settings';

export type TicketStatus = 'open' | 'in_progress' | 'resolved';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketFilter = 'all' | 'open' | 'in_progress' | 'resolved' | 'high_priority';
export type MessageSender = 'customer' | 'agent' | 'ai';
export type MemoryOutcome = 'worked' | 'failed' | 'observation';

export interface Customer {
  id: number;
  name: string;
  email: string;
  company: string;
  plan: string;
  total_tickets: number;
  csat_score?: number;
  last_active?: string;
  created_at: string;
}

export interface Message {
  id: number;
  ticket_id: number;
  sender: MessageSender;
  content: string;
  created_at: string;
}

export interface ResolutionFeedback {
  id: string;
  outcome: 'successful' | 'unsuccessful';
  notes: string;
  submitted_by: string;
  created_at: string;
  memory_retained?: boolean;
  memory_status?: 'retained' | 'unavailable' | 'failed';
  memory_banks_updated?: string[];
  memory_error?: string | null;
}

export interface Ticket {
  id: number;
  customer_id: number;
  customer: Customer;
  subject: string;
  description: string;
  product_name: string;
  product_version: string;
  category: string;
  status: TicketStatus;
  priority: TicketPriority;
  assigned_agent: string;
  is_recurring: boolean;
  created_at: string;
  updated_at: string;
  messages: Message[];
  feedback_history?: ResolutionFeedback[];
}

export interface CreateTicketInput {
  customer_name: string;
  customer_email: string;
  company?: string;
  subject: string;
  description: string;
  product_name: string;
  product_version: string;
  category?: string;
  priority: TicketPriority;
}

export interface MemoryItem {
  id: string;
  bank_id: string;
  scope?: 'customer' | 'organization' | 'product';
  customer_id: number | null;
  ticket_id: number | null;
  category: string;
  summary: string;
  solution_tried: string;
  outcome: MemoryOutcome;
  source: 'hindsight' | 'local_memory';
  relevance_score: number;
  tags?: string[];
  created_at: string;
}

export interface AISuggestionResponse {
  ticket_id: number;
  suggested_reply: string;
  root_cause_hypothesis: string;
  recommended_steps: string[];
  avoid_steps: string[];
  confidence: number;
  recalled_memories: MemoryItem[];
  reflection_summary: string;
  memory_available?: boolean;
  memory_status?: 'memory_retrieved' | 'no_relevant_memory' | 'memory_unavailable';
  memory_error?: string | null;
  llm_connected?: boolean;
  llm_error?: string | null;
  llm_provider: string;
  memory_provider: string;
}

export interface RecurringPattern {
  category: string;
  ticket_count: number;
  open_count: number;
  worked_solutions: number;
  failed_attempts: number;
  top_resolution: string;
}

export interface SystemStatus {
  groq_connected: boolean;
  groq_configured: boolean;
  groq_error?: string | null;
  hindsight_connected: boolean;
  hindsight_configured: boolean;
  hindsight_base_url_configured?: boolean;
  hindsight_error?: string | null;
  database_connected: boolean;
  database_error?: string | null;
  groq_model: string;
  memory_mode: 'hindsight_live' | 'hindsight_disconnected';
}

export interface InsightsResponse {
  total_tickets: number;
  resolved_tickets: number;
  hindsight_available?: boolean;
  hindsight_error?: string | null;
  total_memories: number;
  worked_count: number;
  failed_count: number;
  recurring_patterns: RecurringPattern[];
  recent_memories: MemoryItem[];
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  type: 'memory' | 'ticket' | 'alert';
}

export interface WorkspaceSettings {
  workspaceName: string;
  agentName: string;
  agentRole: string;
  groqModel: string;
  autoRecallEnabled: boolean;
  autoRetainFeedback: boolean;
  slaAlertMinutes: number;
}

export type MemoryContextStatus =
  | 'memory_retrieved'
  | 'no_memory_found'
  | 'new_info_stored'
  | 'memory_unavailable';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  memoryStatus?: MemoryContextStatus;
  customerMemoryCount?: number;
  sharedMemoryCount?: number;
  retrievedFacts?: string[];
  reflectionSummary?: string;
  matchedMemories?: MemoryItem[];
  recommendedSteps?: string[];
  avoidSteps?: string[];
  canStoreTip?: string;
}

export interface AssistantConversation {
  id: string;
  title: string;
  customerId: number;
  updatedAt: string;
  messages: AssistantMessage[];
}

export interface HindsightOperation {
  id: string;
  operation: 'retain' | 'recall' | 'reflect';
  bank_id: string;
  summary: string;
  latency_ms: number;
  timestamp: string;
  is_sample: boolean;
}

export interface CustomerPreferenceProfile {
  customer_id: number;
  preferences: string[];
  interaction_highlights: string[];
}

export interface ProductMemoryRecord {
  id: string;
  product_name: string;
  affected_versions: string;
  problem_title: string;
  version_specific_notes: string;
  troubleshooting_steps: string[];
  is_sample: boolean;
}

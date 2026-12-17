import type {
  CustomerPreferenceProfile,
  HindsightOperation,
  MemoryItem,
  ProductMemoryRecord,
} from '../types/support';

/**
 * Clean API adapter for the SupportIQ Memory Center.
 *
 * Runs on clearly labelled sample records while `USE_REAL_HINDSIGHT_API` is `false`.
 * Flip to `true` once connected to live FastAPI + Hindsight (`hindsight-client`) endpoints.
 */
export const USE_REAL_HINDSIGHT_API = false;
const API_BASE = '/api';

export const SAMPLE_CUSTOMER_PREFERENCES: CustomerPreferenceProfile[] = [
  {
    customer_id: 1,
    preferences: [
      'Prefers concise, step-by-step Okta/SAML configuration checklists over long prose',
      'Requires staging verification before applying any production SSO changes',
      'Primary contact window: 09:00–17:00 CET (EU/US cross-region team)',
    ],
    interaction_highlights: [
      '14d ago: Resolved production Okta redirect loop (#1037) via ACS callback + SameSite=None',
      '2h ago: Reported repeat redirect loop on staging.northstar.io (#1042)',
    ],
  },
  {
    customer_id: 2,
    preferences: [
      'Prefers Python / FastAPI code snippets for API and webhook debugging',
      'Likes root-cause summary upfront with exact HTTP header/payload examples',
      'Security-sensitive fintech environment — avoids secret rotation during market hours',
    ],
    interaction_highlights: [
      '9d ago: Confirmed raw body HMAC verification solved FastAPI 401 errors',
      '4h ago: Opened #1041 for new ingestion microservice webhook validation',
    ],
  },
  {
    customer_id: 3,
    preferences: [
      'Prefers PDF invoice line-item breakdowns and finance-ready explanations',
      'Appreciates proactive billing credit confirmation emails',
    ],
    interaction_highlights: [
      '6h ago: Opened #1040 regarding duplicate prorated seat charges on October PDF',
    ],
  },
  {
    customer_id: 4,
    preferences: [
      'Prefers CLI / worker configuration flags and batch-tuning parameters',
      'Runs large archival Slack imports (>40k messages) on weekends',
    ],
    interaction_highlights: [
      '19d ago: Resolved backfill queue congestion (#1034) via worker partition isolation',
      '1d ago: Reported #1039 sync stall at 92% on archival Slack channel import',
    ],
  },
  {
    customer_id: 5,
    preferences: [
      'Strict HIPAA compliance requirements — never include PII in support logs',
      'Prefers signed async export links with 24h expiration',
    ],
    interaction_highlights: [
      '1d ago: Resolved #1038 504 timeout using async S3 audit log export worker',
    ],
  },
];

export const SAMPLE_PRODUCT_MEMORIES: ProductMemoryRecord[] = [
  {
    id: 'prod-mem-1',
    product_name: 'SupportIQ Auth Gateway',
    affected_versions: 'v4.7.x – v4.8.2',
    problem_title: 'SAML 2.0 Redirect Loop on Multi-Subdomain Tenants',
    version_specific_notes:
      'In v4.7.0+, strict subdomain cookie isolation defaults auth cookies to SameSite=Lax, causing cross-origin Okta POST callbacks on new subdomains to drop session state.',
    troubleshooting_steps: [
      'Whitelist the exact subdomain ACS callback URL in the customer IdP (Okta / Azure AD)',
      'Set AUTH_COOKIE_SAMESITE=None and AUTH_COOKIE_SECURE=true in gateway config',
      'Skip browser cookie clearing — Hindsight logs confirm 0% success rate for this symptom',
    ],
    is_sample: true,
  },
  {
    id: 'prod-mem-2',
    product_name: 'EventStream Webhooks',
    affected_versions: 'v3.2.0 – v3.4.0',
    problem_title: 'HTTP 401 Invalid Signature in JSON-Parsing Frameworks',
    version_specific_notes:
      'v3.4.0 preserves original key order in signed payloads; frameworks that re-serialize parsed JSON (e.g. FastAPI dict->json) alter whitespace and break HMAC-SHA256 digests.',
    troubleshooting_steps: [
      'Verify X-SupportIQ-Signature against raw request bytes (`await request.body()`)',
      'Use constant-time `hmac.compare_digest` rather than string equality',
      'Do not rotate the webhook secret until raw-body verification is confirmed',
    ],
    is_sample: true,
  },
  {
    id: 'prod-mem-3',
    product_name: 'Workspace Sync Connector',
    affected_versions: 'v5.0.0 – v5.1.0',
    problem_title: 'Channel Import Stalls at 92% on >25k Archived Threads',
    version_specific_notes:
      'v5.1.0 uses a 30-second default cursor TTL during final thread graph linking; large Enterprise channels exceed this window with default batch_size=2000.',
    troubleshooting_steps: [
      'Set connector env `SYNC_CURSOR_BATCH_SIZE=500` and `SYNC_CURSOR_TTL_SEC=120`',
      'Isolate bulk archival imports onto the `sync-backfill` worker queue',
    ],
    is_sample: true,
  },
  {
    id: 'prod-mem-4',
    product_name: 'Compliance & Audit Suite',
    affected_versions: 'v4.1.0 – v4.2.5',
    problem_title: '504 Gateway Timeout on 90-Day Audit CSV Exports',
    version_specific_notes:
      'Synchronous HTTP streaming in v4.2.5 times out at 30s when audit event count exceeds 50,000 rows.',
    troubleshooting_steps: [
      'Toggle org flag `async_audit_export=true` to route exports via background S3 worker',
      'Deliver presigned download URL via notification webhook (~6s completion)',
    ],
    is_sample: true,
  },
];

export const SAMPLE_HINDSIGHT_OPERATIONS: HindsightOperation[] = [
  {
    id: 'op-1',
    operation: 'recall',
    bank_id: 'supportiq-customer-1',
    summary: 'Recalled 2 prior Okta SAML memories for Ticket #1042 (Northstar Labs)',
    latency_ms: 42,
    timestamp: '2 mins ago',
    is_sample: true,
  },
  {
    id: 'op-2',
    operation: 'reflect',
    bank_id: 'supportiq-global',
    summary:
      'Synthesized guidance: Prioritize ACS callback + SameSite=None; suppress cookie-clear advice',
    latency_ms: 118,
    timestamp: '2 mins ago',
    is_sample: true,
  },
  {
    id: 'op-3',
    operation: 'retain',
    bank_id: 'supportiq-customer-5',
    summary: 'Retained successful async S3 export fix for Ticket #1038 (Meridian Health)',
    latency_ms: 64,
    timestamp: '1 hr ago',
    is_sample: true,
  },
  {
    id: 'op-4',
    operation: 'recall',
    bank_id: 'supportiq-global',
    summary: 'Recalled raw-body HMAC verification pattern for Ticket #1041 (FinPulse)',
    latency_ms: 39,
    timestamp: '2 hrs ago',
    is_sample: true,
  },
  {
    id: 'op-5',
    operation: 'retain',
    bank_id: 'supportiq-global',
    summary: 'Retained failed outcome: rotating webhook secret did not fix 401 HMAC errors',
    latency_ms: 58,
    timestamp: '9 days ago',
    is_sample: true,
  },
];

export const memoryApi = {
  async fetchOperations(): Promise<HindsightOperation[]> {
    if (!USE_REAL_HINDSIGHT_API) return SAMPLE_HINDSIGHT_OPERATIONS;
    const res = await fetch(`${API_BASE}/memory/operations`);
    if (!res.ok) throw new Error('Failed to fetch Hindsight operations');
    return res.json() as Promise<HindsightOperation[]>;
  },

  async fetchProductMemories(): Promise<ProductMemoryRecord[]> {
    if (!USE_REAL_HINDSIGHT_API) return SAMPLE_PRODUCT_MEMORIES;
    const res = await fetch(`${API_BASE}/memory/products`);
    if (!res.ok) throw new Error('Failed to fetch product memories');
    return res.json() as Promise<ProductMemoryRecord[]>;
  },

  filterMemories(memories: MemoryItem[], query: string): MemoryItem[] {
    const q = query.trim().toLowerCase();
    if (!q) return memories;
    return memories.filter(
      (m) =>
        m.solution_tried.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.bank_id.toLowerCase().includes(q),
    );
  },
};

import type {
  Customer,
  InsightsResponse,
  MemoryItem,
  NotificationItem,
  Ticket,
} from '../types/support';

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86400 * 1000).toISOString();

export const DEMO_CUSTOMERS: Customer[] = [
  {
    id: 1,
    name: 'Elena Rostova',
    email: 'elena@northstar.io',
    company: 'Northstar Labs',
    plan: 'Enterprise',
    total_tickets: 4,
    csat_score: 4.9,
    last_active: '18m ago',
    created_at: daysAgo(90),
  },
  {
    id: 2,
    name: 'Marcus Vance',
    email: 'marcus@finpulse.co',
    company: 'FinPulse',
    plan: 'Growth',
    total_tickets: 3,
    csat_score: 4.7,
    last_active: '1h ago',
    created_at: daysAgo(65),
  },
  {
    id: 3,
    name: 'Priya Nair',
    email: 'priya@cloudcart.dev',
    company: 'CloudCart',
    plan: 'Pro',
    total_tickets: 2,
    csat_score: 4.8,
    last_active: '3h ago',
    created_at: daysAgo(40),
  },
  {
    id: 4,
    name: 'Daniel Park',
    email: 'dpark@veloce.ai',
    company: 'Veloce AI',
    plan: 'Enterprise',
    total_tickets: 5,
    csat_score: 4.6,
    last_active: '5h ago',
    created_at: daysAgo(120),
  },
  {
    id: 5,
    name: 'Sofia Alvarez',
    email: 'sofia@meridianhealth.org',
    company: 'Meridian Health',
    plan: 'Enterprise',
    total_tickets: 2,
    csat_score: 5.0,
    last_active: '1d ago',
    created_at: daysAgo(28),
  },
];

export const DEMO_TICKETS: Ticket[] = [
  {
    id: 1042,
    customer_id: 1,
    customer: DEMO_CUSTOMERS[0],
    subject: 'SSO login stuck in redirect loop on staging subdomain',
    description:
      'We provisioned staging.northstar.io this morning and enabled Okta SAML 2.0 SSO. Every login attempt bounces repeatedly between /auth/callback and Okta without establishing a session. Clearing browser cookies and testing in incognito mode did not resolve the issue.',
    product_name: 'SupportIQ Auth Gateway',
    product_version: 'v4.8.2',
    category: 'Authentication & SSO',
    status: 'open',
    priority: 'high',
    assigned_agent: 'Aarav Mehta',
    is_recurring: true,
    created_at: hoursAgo(1.5),
    updated_at: hoursAgo(0.4),
    messages: [
      {
        id: 1,
        ticket_id: 1042,
        sender: 'customer',
        content:
          'Hi! We added staging.northstar.io this morning and Okta SSO is stuck in a redirect loop again. We already tried clearing browser cookies and incognito mode, which did not help.',
        created_at: hoursAgo(1.5),
      },
    ],
    feedback_history: [],
  },
  {
    id: 1041,
    customer_id: 2,
    customer: DEMO_CUSTOMERS[1],
    subject: 'Webhook HMAC signature verification failing (401 Invalid Signature)',
    description:
      'After upgrading our event ingestion service, incoming SupportIQ webhook events return HTTP 401 Invalid Signature. We confirmed the signing secret matches the dashboard, yet signature digests fail on every JSON payload containing nested arrays.',
    product_name: 'EventStream Webhooks',
    product_version: 'v3.4.0',
    category: 'Webhook & API',
    status: 'in_progress',
    priority: 'high',
    assigned_agent: 'Maya Lin',
    is_recurring: true,
    created_at: hoursAgo(4),
    updated_at: hoursAgo(2),
    messages: [
      {
        id: 2,
        ticket_id: 1041,
        sender: 'customer',
        content:
          'Our FastAPI webhook endpoint keeps rejecting payloads with 401 Invalid Signature even though we pasted the exact signing secret.',
        created_at: hoursAgo(4),
      },
      {
        id: 3,
        ticket_id: 1041,
        sender: 'agent',
        content:
          'Checking our Hindsight records for FastAPI HMAC verification—one moment while I pull the exact middleware snippet.',
        created_at: hoursAgo(2.5),
      },
    ],
    feedback_history: [],
  },
  {
    id: 1040,
    customer_id: 3,
    customer: DEMO_CUSTOMERS[2],
    subject: 'Duplicate prorated line item on October Pro invoice PDF',
    description:
      'Our finance team noticed two separate $49 prorated seat charges on invoice #INV-88412 immediately after adding 3 additional support agent seats mid-cycle.',
    product_name: 'Billing & Metering Engine',
    product_version: 'v2.11.1',
    category: 'Billing & Invoices',
    status: 'open',
    priority: 'medium',
    assigned_agent: 'Noah Brooks',
    is_recurring: false,
    created_at: hoursAgo(6),
    updated_at: hoursAgo(6),
    messages: [
      {
        id: 4,
        ticket_id: 1040,
        sender: 'customer',
        content:
          'Our finance team sees two $49 charges on this month’s invoice PDF right after upgrading 3 seats.',
        created_at: hoursAgo(6),
      },
    ],
    feedback_history: [],
  },
  {
    id: 1039,
    customer_id: 4,
    customer: DEMO_CUSTOMERS[3],
    subject: 'Workspace sync stalling at 92% on large Slack channel import',
    description:
      'Historical thread import for #enterprise-escalations stalls consistently at 92% after roughly 40,000 messages are indexed. Worker logs show a cursor timeout before the final batch commits.',
    product_name: 'Workspace Sync Connector',
    product_version: 'v5.1.0',
    category: 'Workspace Sync',
    status: 'in_progress',
    priority: 'high',
    assigned_agent: 'Aarav Mehta',
    is_recurring: true,
    created_at: daysAgo(1),
    updated_at: hoursAgo(8),
    messages: [
      {
        id: 5,
        ticket_id: 1039,
        sender: 'customer',
        content:
          'Our workspace sync worker hangs at 92% whenever a channel has more than 40k archived threads.',
        created_at: daysAgo(1),
      },
    ],
    feedback_history: [],
  },
  {
    id: 1038,
    customer_id: 5,
    customer: DEMO_CUSTOMERS[4],
    subject: 'HIPAA audit log export CSV timing out after 30 seconds',
    description:
      'Exporting 90 days of compliance audit logs from the admin console fails with a 504 Gateway Timeout whenever row count exceeds 50,000 events.',
    product_name: 'Compliance & Audit Suite',
    product_version: 'v4.2.5',
    category: 'Performance',
    status: 'resolved',
    priority: 'medium',
    assigned_agent: 'Chloe Kim',
    is_recurring: false,
    created_at: daysAgo(2),
    updated_at: daysAgo(1),
    messages: [
      {
        id: 6,
        ticket_id: 1038,
        sender: 'customer',
        content: '90-day audit log CSV exports are hitting a 504 gateway timeout.',
        created_at: daysAgo(2),
      },
      {
        id: 7,
        ticket_id: 1038,
        sender: 'agent',
        content:
          'Switched your organization to async background export with signed download link—completed in 6 seconds.',
        created_at: daysAgo(1),
      },
    ],
    feedback_history: [
      {
        id: 'fb-1038',
        outcome: 'successful',
        notes: 'Async S3 background export resolved the 504 timeout completely.',
        submitted_by: 'Chloe Kim',
        created_at: daysAgo(1),
      },
    ],
  },
  {
    id: 1037,
    customer_id: 1,
    customer: DEMO_CUSTOMERS[0],
    subject: 'Okta SAML SSO infinite redirect loop on login',
    description:
      'Production users on app.northstar.io were caught in an infinite redirect loop between Okta IdP and our callback endpoint after adding a custom domain.',
    product_name: 'SupportIQ Auth Gateway',
    product_version: 'v4.7.9',
    category: 'Authentication & SSO',
    status: 'resolved',
    priority: 'high',
    assigned_agent: 'Maya Lin',
    is_recurring: false,
    created_at: daysAgo(14),
    updated_at: daysAgo(14),
    messages: [
      {
        id: 8,
        ticket_id: 1037,
        sender: 'customer',
        content:
          'Our team keeps getting bounced between /login and Okta after updating our app subdomain.',
        created_at: daysAgo(14),
      },
      {
        id: 9,
        ticket_id: 1037,
        sender: 'agent',
        content:
          'Added the new subdomain ACS callback URL and switched SameSite cookie policy to None; login works now.',
        created_at: daysAgo(14),
      },
    ],
    feedback_history: [
      {
        id: 'fb-1037',
        outcome: 'successful',
        notes: 'Adding ACS callback URL and SameSite=None; Secure fixed login immediately.',
        submitted_by: 'Maya Lin',
        created_at: daysAgo(14),
      },
    ],
  },
  {
    id: 1034,
    customer_id: 4,
    customer: DEMO_CUSTOMERS[3],
    subject: 'Webhook retry queue backing up during batch sync',
    description:
      'Outbound webhook retries queued behind large workspace imports caused a 12-minute delivery delay for Veloce AI.',
    product_name: 'Workspace Sync Connector',
    product_version: 'v5.0.3',
    category: 'Workspace Sync',
    status: 'resolved',
    priority: 'low',
    assigned_agent: 'Aarav Mehta',
    is_recurring: false,
    created_at: daysAgo(19),
    updated_at: daysAgo(18),
    messages: [
      {
        id: 10,
        ticket_id: 1034,
        sender: 'customer',
        content: 'Webhook delivery lagged while we ran our Q3 workspace backfill.',
        created_at: daysAgo(19),
      },
    ],
    feedback_history: [
      {
        id: 'fb-1034',
        outcome: 'successful',
        notes: 'Isolated backfill workers into separate queue partition.',
        submitted_by: 'Aarav Mehta',
        created_at: daysAgo(18),
      },
    ],
  },
];

export const DEMO_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    bank_id: 'supportiq-customer-1',
    customer_id: 1,
    ticket_id: 1037,
    category: 'Authentication & SSO',
    summary:
      'Northstar Labs Okta redirect loops happen when a new subdomain ACS callback URL is missing and auth cookies use SameSite=Lax.',
    solution_tried:
      'Register subdomain ACS callback URL in Okta SAML settings and set SameSite=None; Secure',
    outcome: 'worked',
    source: 'hindsight',
    relevance_score: 0.96,
    created_at: daysAgo(14),
  },
  {
    id: 'mem-2',
    bank_id: 'supportiq-customer-1',
    customer_id: 1,
    ticket_id: 1037,
    category: 'Authentication & SSO',
    summary:
      'Clearing browser cookies or retrying in incognito mode did not resolve Okta SAML redirect loops.',
    solution_tried: 'Clear browser cookies and retry in incognito mode',
    outcome: 'failed',
    source: 'hindsight',
    relevance_score: 0.92,
    created_at: daysAgo(14),
  },
  {
    id: 'mem-3',
    bank_id: 'supportiq-global',
    customer_id: null,
    ticket_id: 1041,
    category: 'Webhook & API',
    summary:
      'FastAPI / Express JSON parsers mutate whitespace and key ordering, breaking HMAC-SHA256 verification.',
    solution_tried:
      'Verify HMAC-SHA256 digest against raw unparsed request body bytes before JSON parsing',
    outcome: 'worked',
    source: 'hindsight',
    relevance_score: 0.94,
    created_at: daysAgo(9),
  },
  {
    id: 'mem-4',
    bank_id: 'supportiq-global',
    customer_id: null,
    ticket_id: 1041,
    category: 'Webhook & API',
    summary: 'Rotating the webhook signing secret alone does not resolve 401 HMAC mismatches.',
    solution_tried: 'Regenerate and re-paste webhook signing secret',
    outcome: 'failed',
    source: 'hindsight',
    relevance_score: 0.89,
    created_at: daysAgo(9),
  },
  {
    id: 'mem-5',
    bank_id: 'supportiq-global',
    customer_id: 4,
    ticket_id: 1039,
    category: 'Workspace Sync',
    summary:
      'Bulk imports > 25k threads exceed single-page cursor timeout unless chunked to 500-message batches.',
    solution_tried: 'Enable cursor pagination batch_size=500 for archival channel imports',
    outcome: 'worked',
    source: 'local_memory',
    relevance_score: 0.91,
    created_at: daysAgo(5),
  },
  {
    id: 'mem-6',
    bank_id: 'supportiq-global',
    customer_id: 5,
    ticket_id: 1038,
    category: 'Performance',
    summary: 'Synchronous CSV generation times out above 50k audit rows.',
    solution_tried: 'Route >30 day audit exports through async S3 worker with presigned link',
    outcome: 'worked',
    source: 'hindsight',
    relevance_score: 0.88,
    created_at: daysAgo(1),
  },
];

export const DEMO_INSIGHTS: InsightsResponse = {
  total_tickets: 148,
  resolved_tickets: 121,
  total_memories: 342,
  worked_count: 268,
  failed_count: 74,
  recurring_patterns: [
    {
      category: 'Authentication & SSO',
      ticket_count: 46,
      open_count: 7,
      worked_solutions: 39,
      failed_attempts: 14,
      top_resolution:
        'Register subdomain ACS callback URL in Okta SAML settings and set SameSite=None; Secure',
    },
    {
      category: 'Webhook & API',
      ticket_count: 38,
      open_count: 9,
      worked_solutions: 31,
      failed_attempts: 19,
      top_resolution:
        'Verify HMAC-SHA256 digest against raw unparsed request body bytes before JSON parsing',
    },
    {
      category: 'Workspace Sync',
      ticket_count: 29,
      open_count: 6,
      worked_solutions: 24,
      failed_attempts: 11,
      top_resolution: 'Enable cursor pagination batch_size=500 for archival channel imports',
    },
    {
      category: 'Billing & Invoices',
      ticket_count: 21,
      open_count: 3,
      worked_solutions: 19,
      failed_attempts: 4,
      top_resolution: 'Trigger proration invoice preview reconciliation before finalizing seat upgrade',
    },
    {
      category: 'Performance',
      ticket_count: 14,
      open_count: 2,
      worked_solutions: 12,
      failed_attempts: 5,
      top_resolution: 'Route >30 day audit exports through async worker with presigned link',
    },
  ],
  recent_memories: DEMO_MEMORIES,
};

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    title: 'Recurring SSO pattern matched',
    description: 'Ticket #1042 from Northstar Labs matches prior ticket #1037 (96% similarity).',
    time: '4m ago',
    unread: true,
    type: 'memory',
  },
  {
    id: 'n2',
    title: 'High priority ticket SLA approaching',
    description: 'Ticket #1042 requires response within 25 minutes.',
    time: '12m ago',
    unread: true,
    type: 'alert',
  },
  {
    id: 'n3',
    title: 'New Hindsight reflection consolidated',
    description: 'Webhook 401 troubleshooting playbook updated with 3 new worked outcomes.',
    time: '1h ago',
    unread: false,
    type: 'ticket',
  },
];

export const TICKET_TREND_SERIES = [
  { day: 'Mon', incoming: 18, resolved: 15 },
  { day: 'Tue', incoming: 24, resolved: 21 },
  { day: 'Wed', incoming: 21, resolved: 20 },
  { day: 'Thu', incoming: 29, resolved: 25 },
  { day: 'Fri', incoming: 26, resolved: 24 },
  { day: 'Sat', incoming: 14, resolved: 13 },
  { day: 'Sun', incoming: 16, resolved: 15 },
];

export const RESOLUTION_PERFORMANCE_SERIES = [
  { label: 'W1', aiAssistedMins: 14, manualMins: 52 },
  { label: 'W2', aiAssistedMins: 12, manualMins: 49 },
  { label: 'W3', aiAssistedMins: 10, manualMins: 48 },
  { label: 'W4', aiAssistedMins: 8, manualMins: 46 },
];

export const MEMORY_ACTIVITY_SERIES = [
  { day: 'Mon', retain: 14, recall: 38, reflect: 9 },
  { day: 'Tue', retain: 19, recall: 46, reflect: 12 },
  { day: 'Wed', retain: 16, recall: 41, reflect: 11 },
  { day: 'Thu', retain: 24, recall: 59, reflect: 16 },
  { day: 'Fri', retain: 21, recall: 54, reflect: 14 },
  { day: 'Sat', retain: 11, recall: 28, reflect: 7 },
  { day: 'Sun', retain: 13, recall: 33, reflect: 8 },
];

export const EMERGING_PATTERNS = [
  {
    title: 'Okta Staging Subdomain Redirect Loops',
    growth: '+34% this week',
    affectedCustomers: 6,
    severity: 'high' as const,
    summary:
      'Customers spinning up preview/staging environments frequently forget to whitelist wildcard ACS URLs and set SameSite=None.',
  },
  {
    title: 'FastAPI / Next.js Raw Body HMAC Mismatch',
    growth: '+22% this week',
    affectedCustomers: 5,
    severity: 'medium' as const,
    summary:
      'Framework middleware re-serializes JSON payloads before signature verification, causing false 401 rejections.',
  },
  {
    title: 'Large Archive Workspace Sync Stalls at 92%',
    growth: '+15% this week',
    affectedCustomers: 3,
    severity: 'medium' as const,
    summary:
      'Enterprise channels exceeding 40k threads hit default cursor pagination timeouts unless batch size is tuned.',
  },
];

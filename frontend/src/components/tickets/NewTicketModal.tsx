import { useState } from 'react';
import { X } from 'lucide-react';
import type { CreateTicketInput, TicketPriority } from '../../types/support';

interface NewTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: CreateTicketInput) => Promise<void>;
}

const PRODUCT_OPTIONS = [
  'SupportIQ Auth Gateway',
  'EventStream Webhooks',
  'Workspace Sync Connector',
  'Billing & Metering Engine',
  'Compliance & Audit Suite',
];

const DEMO_PRESET: CreateTicketInput = {
  customer_name: 'Elena Rostova',
  customer_email: 'elena@northstar.io',
  company: 'Northstar Labs',
  subject: 'Okta SAML redirect loop on production EU tenant',
  description:
    'We enabled our EU workspace subdomain (eu.northstar.io) and Okta SAML 2.0 login is bouncing users in an infinite redirect loop. Clearing browser cookies and incognito mode did not fix it.',
  product_name: 'SupportIQ Auth Gateway',
  product_version: 'v4.8.2',
  priority: 'high',
};

export function NewTicketModal({ isOpen, onClose, onCreate }: NewTicketModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [productName, setProductName] = useState(PRODUCT_OPTIONS[0]);
  const [productVersion, setProductVersion] = useState('v4.8.2');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const fillPreset = () => {
    setCustomerName(DEMO_PRESET.customer_name);
    setCustomerEmail(DEMO_PRESET.customer_email);
    setSubject(DEMO_PRESET.subject);
    setDescription(DEMO_PRESET.description);
    setProductName(DEMO_PRESET.product_name);
    setProductVersion(DEMO_PRESET.product_version);
    setPriority(DEMO_PRESET.priority);
  };

  const resetForm = () => {
    setCustomerName('');
    setCustomerEmail('');
    setSubject('');
    setDescription('');
    setProductName(PRODUCT_OPTIONS[0]);
    setProductVersion('v4.8.2');
    setPriority('medium');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !customerEmail.trim() ||
      !subject.trim() ||
      !description.trim() ||
      !productName.trim() ||
      !productVersion.trim()
    ) {
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        subject: subject.trim(),
        description: description.trim(),
        product_name: productName.trim(),
        product_version: productVersion.trim(),
        priority,
      });
      resetForm();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <div className="surface-card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Create New Support Ticket</h2>
            <p className="text-xs text-slate-400">
              Log a customer support issue and let Hindsight recall matching fixes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="flex items-center justify-between rounded-xl border border-blue-500/25 bg-blue-500/10 px-3.5 py-2 text-xs text-blue-200">
            <span>Want to test repeat-customer Hindsight recall?</span>
            <button
              type="button"
              onClick={fillPreset}
              className="font-semibold text-blue-300 underline hover:text-white cursor-pointer"
            >
              Fill Demo Ticket
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Customer Name *
              </label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Elena Rostova"
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Customer Email *
              </label>
              <input
                required
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="elena@northstar.io"
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Issue Title *</label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Okta SAML redirect loop on production EU tenant"
              className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Product Name *
              </label>
              <select
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-2.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {PRODUCT_OPTIONS.map((prod) => (
                  <option key={prod} value={prod}>
                    {prod}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Product Version *
              </label>
              <input
                required
                value={productVersion}
                onChange={(e) => setProductVersion(e.target.value)}
                placeholder="e.g. v4.8.2"
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Priority *</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-2.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Detailed Issue Description *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include steps to reproduce, error codes, and what was already attempted..."
              className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Creating Ticket...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

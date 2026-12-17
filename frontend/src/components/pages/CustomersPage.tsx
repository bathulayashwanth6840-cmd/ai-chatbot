import { useState } from 'react';
import { ArrowRight, Building2, Mail, Plus, Search, Star, X } from 'lucide-react';
import type { Customer, Ticket } from '../../types/support';

interface CustomersPageProps {
  customers: Customer[];
  tickets: Ticket[];
  onOpenCustomerTicket: (ticketId: number) => void;
  onAddCustomer: (payload: {
    name: string;
    email: string;
    company: string;
    plan: string;
  }) => Promise<void>;
}

export function CustomersPage({
  customers,
  tickets,
  onOpenCustomerTicket,
  onAddCustomer,
}: CustomersPageProps) {
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [plan, setPlan] = useState('Pro');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await onAddCustomer({
        name: name.trim(),
        email: email.trim(),
        company: company.trim() || 'Independent',
        plan,
      });
      setName('');
      setEmail('');
      setCompany('');
      setPlan('Pro');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create customer');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = customers.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">Customers & Memory Profiles</h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Every customer has an isolated Hindsight memory bank tracking recurring issues and
            proven fixes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter customers or companies..."
              className="w-full rounded-xl border border-slate-800 bg-[#0d172e] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer"
          >
            {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showAddForm ? 'Close' : 'Add Customer'}
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="surface-card space-y-3 rounded-2xl p-5"
        >
          <h2 className="text-sm font-semibold text-white">Create Customer Profile</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Customer Name *"
              className="rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company"
              className="rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              className="rounded-xl border border-slate-800 bg-[#070d19] px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="Pro">Pro</option>
              <option value="Growth">Growth</option>
              <option value="Enterprise">Enterprise</option>
            </select>
          </div>
          {formError && <p className="text-xs text-rose-300">{formError}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Customer'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((customer) => {
          const customerTickets = tickets.filter((t) => t.customer_id === customer.id);
          const latestTicket = customerTickets[0];

          return (
            <div key={customer.id} className="surface-card surface-card-hover rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">
                    {customer.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{customer.name}</h3>
                    <p className="flex items-center gap-1 text-xs text-slate-400">
                      <Building2 className="h-3 w-3 text-blue-400" />
                      {customer.company}
                    </p>
                  </div>
                </div>

                <span className="rounded-full border border-blue-500/30 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300">
                  {customer.plan}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-xs text-slate-300">
                <p className="flex items-center gap-2 text-slate-400">
                  <Mail className="h-3.5 w-3.5 text-slate-500" />
                  {customer.email}
                </p>

                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-[#081022] p-3 text-center">
                  <div>
                    <p className="text-[10px] text-slate-400">Tickets</p>
                    <p className="mt-0.5 font-semibold text-white">
                      {Math.max(customer.total_tickets, customerTickets.length)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">CSAT</p>
                    <p className="mt-0.5 inline-flex items-center gap-0.5 font-semibold text-amber-300">
                      <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                      {customer.csat_score ?? 4.8}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Memory Bank</p>
                    <p className="mt-0.5 font-mono text-[11px] text-cyan-300">
                      bank-{customer.id}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                <span className="text-slate-400">
                  Last active: {customer.last_active ?? 'Today'}
                </span>

                {latestTicket ? (
                  <button
                    type="button"
                    onClick={() => onOpenCustomerTicket(latestTicket.id)}
                    className="inline-flex items-center gap-1 font-semibold text-blue-300 hover:text-white cursor-pointer"
                  >
                    View Latest Ticket #{latestTicket.id}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="text-slate-500">No open tickets</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

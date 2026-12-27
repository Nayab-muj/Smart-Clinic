import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Receipt,
  RefreshCw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { ClinicOnboardingStatus, SettlementStatus, SubscriptionPlan } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  formatInr,
  formatTimestampShort,
} from '../utils/payments';
import { PaymentStatusBadge, SubscriptionStatusBadge } from './PaymentStatusBadge';

export const AdminSubscriptionPlansPanel: React.FC = () => {
  const { db, saveSubscriptionPlan, notify } = useClinic();
  const plans = db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS;
  const [editing, setEditing] = useState<Record<string, { name: string; priceInr: string; description: string }>>(() =>
    Object.fromEntries(
      plans.map((p) => [
        p.id,
        { name: p.name, priceInr: String(p.priceInr), description: p.description },
      ])
    )
  );

  const handleSave = (plan: SubscriptionPlan) => {
    const draft = editing[plan.id];
    const price = Math.round(Number(draft?.priceInr));
    if (!draft?.name.trim() || !Number.isFinite(price) || price <= 0) {
      notify('Enter a valid plan name and monthly price greater than ₹0.', 'error');
      return;
    }
    saveSubscriptionPlan({
      ...plan,
      name: draft.name.trim(),
      priceInr: price,
      description: draft.description.trim(),
    });
    notify(`Updated "${draft.name.trim()}" plan to ${formatInr(price)}/month.`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="sc-card p-6">
        <h2 className="font-display text-lg font-bold text-brand-primary">
          Editable Subscription Plans (Smart Clinic Revenue)
        </h2>
        <p className="mt-1 text-xs text-[#516678]">
          These plans apply exclusively to Hospital / Clinic onboarding (Pay Online only) and stay
          completely separate from patient consultation fees.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const draft = editing[plan.id] || {
              name: plan.name,
              priceInr: String(plan.priceInr),
              description: plan.description,
            };
            return (
              <div key={plan.id} className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wide text-brand-accent">
                  {plan.eligibleClinicType}
                  {plan.requiresReceptionist ? ' · Receptionist' : ' · Solo'}
                </div>
                <div>
                  <label className="sc-label">Plan Name</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [plan.id]: { ...draft, name: e.target.value },
                      }))
                    }
                    className="sc-input bg-white"
                  />
                </div>
                <div>
                  <label className="sc-label">Monthly Price (INR)</label>
                  <input
                    type="number"
                    min={1}
                    value={draft.priceInr}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [plan.id]: { ...draft, priceInr: e.target.value },
                      }))
                    }
                    className="sc-input bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="sc-label">Description</label>
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) =>
                      setEditing((prev) => ({
                        ...prev,
                        [plan.id]: { ...draft, description: e.target.value },
                      }))
                    }
                    className="sc-textarea bg-white text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSave(plan)}
                  className="sc-btn sc-btn-primary sc-btn-sm w-full"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Plan
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const AdminClinicSubscriptionsPanel: React.FC = () => {
  const { db, getClinic, approveClinicSubscription, processSubscriptionRenewal } = useClinic();
  const subs = db.subscriptions || [];
  const payments = db.payments || [];

  const subscriptionRevenue = subs.reduce(
    (sum, s) =>
      sum + s.paymentHistory.filter((h) => h.status === 'Paid').reduce((a, h) => a + h.amountInr, 0),
    0
  );
  const hospitalConsultationVolume = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amountInr, 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sc-card border-l-4 border-l-[#102B46] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#6E8294]">
            Platform Subscription Revenue
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-brand-primary tabular-nums">
            {formatInr(subscriptionRevenue)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#516678]">Belongs to Smart Clinic</div>
        </div>
        <div className="sc-card border-l-4 border-l-[#0D9B91] p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#6E8294]">
            Hospital Consultation Volume
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-brand-primary tabular-nums">
            {formatInr(hospitalConsultationVolume)}
          </div>
          <div className="mt-0.5 text-[11px] text-[#516678]">Belongs to Clinics (separate)</div>
        </div>
        <div className="sc-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#6E8294]">
            Active Subscriptions
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
            {subs.filter((s) => s.status === 'Active').length}
          </div>
        </div>
        <div className="sc-card p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-[#6E8294]">
            Past Due / Pending
          </div>
          <div className="mt-1 font-display text-2xl font-extrabold text-amber-700 tabular-nums">
            {subs.filter((s) => s.status === 'Past Due' || s.status === 'Pending').length}
          </div>
        </div>
      </div>

      <div className="sc-card overflow-hidden">
        <div className="border-b border-[#DCE5EE] px-5 py-4">
          <h2 className="font-display text-base font-bold text-brand-primary">
            Clinic Subscriptions ({subs.length})
          </h2>
          <p className="text-xs text-[#516678]">
            Approve pending subscriptions and monitor failed renewals without deleting clinic records.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE5EE] bg-brand-bg font-semibold uppercase tracking-wide text-[#516678]">
                <th className="px-4 py-3">Clinic</th>
                <th className="px-4 py-3">Plan &amp; Fee</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Auto-Renew</th>
                <th className="px-4 py-3">Period End</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFF5]">
              {subs.map((sub) => {
                const clinic = getClinic(sub.clinicId);
                return (
                  <tr key={sub.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-primary">
                        {clinic?.name || sub.clinicId}
                      </div>
                      <div className="text-[11px] text-[#6E8294]">
                        {sub.mode.toUpperCase()} · {sub.adminApproved ? 'Approved' : 'Pending Approval'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#193247]">{sub.planName}</div>
                      <div className="tabular-nums text-[#516678]">{formatInr(sub.amountInr)}/mo</div>
                    </td>
                    <td className="px-4 py-3">
                      <SubscriptionStatusBadge status={sub.status} />
                    </td>
                    <td className="px-4 py-3 font-medium text-[#193247]">
                      {sub.autoRenew ? 'Opted In' : 'Off'}
                    </td>
                    <td className="px-4 py-3 text-[#516678] tabular-nums">
                      {formatTimestampShort(sub.currentPeriodEnd)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {!sub.adminApproved && (
                          <button
                            type="button"
                            onClick={() => approveClinicSubscription(sub.clinicId)}
                            className="sc-btn sc-btn-sm bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                        )}
                        {sub.status === 'Past Due' && (
                          <button
                            type="button"
                            onClick={() => processSubscriptionRenewal(sub.clinicId, 'succeed')}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            Simulate Paid Renewal
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const AdminSettlementRefundsPanel: React.FC = () => {
  const {
    db,
    paymentConfig,
    getClinic,
    updateClinicPaymentSetup,
    confirmRefundResult,
    retryRefundRequest,
    openReceipt,
    notify,
  } = useClinic();

  const payments = [...(db.payments || [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <span>
          <strong>Provider Onboarding Gate:</strong> Live online collection remains locked until
          hospital Razorpay Route onboarding is marked <strong>Active</strong> AND live server keys (
          <code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>) are configured.
        </span>
      </div>

      {/* Per-clinic Route Onboarding Table */}
      <div className="sc-card overflow-hidden">
        <div className="border-b border-[#DCE5EE] px-5 py-4">
          <h2 className="font-display text-base font-bold text-brand-primary">
            Hospital Payment &amp; Settlement Setup
          </h2>
          <p className="text-xs text-[#516678]">
            Track Razorpay Route linked accounts, onboarding KYC status, and settlement status.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCE5EE] bg-brand-bg font-semibold uppercase tracking-wide text-[#516678]">
                <th className="px-4 py-3">Hospital / Clinic</th>
                <th className="px-4 py-3">Linked Account ID</th>
                <th className="px-4 py-3">Onboarding</th>
                <th className="px-4 py-3">Settlement Status</th>
                <th className="px-4 py-3">Live Collection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFF5]">
              {db.clinics.map((c) => {
                const setup = c.paymentSetup || {
                  onboardingStatus: 'Not Started' as ClinicOnboardingStatus,
                  settlementStatus: 'Pending Onboarding' as SettlementStatus,
                  liveCollectionEnabled: false,
                  acceptanceDeadlineMinutes: 30,
                  updatedAt: new Date().toISOString(),
                };
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-primary">{c.name}</div>
                      <div className="text-[11px] text-[#6E8294]">{c.type} · {c.area}</div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        defaultValue={setup.linkedAccountId || ''}
                        placeholder="acc_xxxxxxxx"
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (setup.linkedAccountId || '')) {
                            updateClinicPaymentSetup(c.id, { linkedAccountId: val || undefined });
                          }
                        }}
                        className="sc-input w-36 py-1 font-mono text-[11px]"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={setup.onboardingStatus}
                        onChange={(e) => {
                          const next = e.target.value as ClinicOnboardingStatus;
                          updateClinicPaymentSetup(c.id, { onboardingStatus: next });
                          notify(`${c.name} onboarding set to ${next}.`, 'success');
                        }}
                        className="sc-select py-1 text-xs"
                      >
                        <option value="Not Started">Not Started</option>
                        <option value="In Review">In Review</option>
                        <option value="Active">Active</option>
                        <option value="Restricted">Restricted</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={setup.settlementStatus}
                        onChange={(e) =>
                          updateClinicPaymentSetup(c.id, {
                            settlementStatus: e.target.value as SettlementStatus,
                          })
                        }
                        className="sc-select py-1 text-xs"
                      >
                        <option value="Pending Onboarding">Pending Onboarding</option>
                        <option value="On Hold">On Hold</option>
                        <option value="Active">Active</option>
                        <option value="Suspended">Suspended</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          setup.liveCollectionEnabled && paymentConfig.mode === 'live'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {setup.liveCollectionEnabled && paymentConfig.mode === 'live'
                          ? 'Active'
                          : 'Locked'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patient Consultation Payments & Refunds */}
      <div className="sc-card overflow-hidden">
        <div className="border-b border-[#DCE5EE] px-5 py-4">
          <h2 className="font-display text-base font-bold text-brand-primary">
            Patient Consultation Payments &amp; Refunds ({payments.length})
          </h2>
          <p className="text-xs text-[#516678]">
            Confirm demo refund settlement, inspect failures, and retry failed refunds cleanly.
          </p>
        </div>
        {payments.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#516678]">
            No consultation payment records yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5EE] bg-brand-bg font-semibold uppercase tracking-wide text-[#516678]">
                  <th className="px-4 py-3">Payment / Apt</th>
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {payments.map((p) => {
                  const clinic = getClinic(p.clinicId);
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono">
                        <div className="font-bold text-brand-primary">{p.id}</div>
                        <div className="text-[11px] text-[#6E8294]">{p.appointmentId}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#193247]">
                        {clinic?.name || p.clinicId}
                      </td>
                      <td className="px-4 py-3">
                        {p.method === 'clinic' ? 'Clinic Desk' : 'Razorpay'} ({p.mode})
                      </td>
                      <td className="px-4 py-3 font-semibold text-brand-primary tabular-nums">
                        {formatInr(p.amountInr)}
                      </td>
                      <td className="px-4 py-3">
                        <PaymentStatusBadge status={p.status} />
                        {p.refundStatus === 'Failed' && (
                          <div className="mt-0.5 text-[10px] font-semibold text-rose-700">
                            Follow-up required
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReceipt(p.appointmentId)}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Receipt
                          </button>
                          {p.refundStatus === 'Refund Pending' && p.mode === 'demo' && (
                            <>
                              <button
                                type="button"
                                onClick={() => confirmRefundResult(p.id, 'Refunded')}
                                className="sc-btn sc-btn-sm bg-blue-600 text-white hover:bg-blue-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmRefundResult(p.id, 'Failed')}
                                className="sc-btn sc-btn-danger sc-btn-sm"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Fail
                              </button>
                            </>
                          )}
                          {p.refundStatus === 'Failed' && (
                            <button
                              type="button"
                              onClick={() => retryRefundRequest(p.id)}
                              className="sc-btn sc-btn-primary sc-btn-sm"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Retry Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

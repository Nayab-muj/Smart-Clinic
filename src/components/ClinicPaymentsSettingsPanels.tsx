import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Receipt,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Clinic } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  formatInr,
  formatTimestampShort,
  getEligiblePlansForClinic,
  loadRazorpayCheckoutScript,
  requestBackendCreateOrder,
  requestBackendVerifyPayment,
} from '../utils/payments';
import { PaymentStatusBadge, SubscriptionStatusBadge } from './PaymentStatusBadge';
import {
  DemoRazorpayCheckoutModal,
  RazorpayCheckoutResult,
} from './DemoRazorpayCheckoutModal';

export const ClinicPaymentsSettlementPanel: React.FC<{ clinic: Clinic }> = ({ clinic }) => {
  const { db, paymentConfig, updateClinicPaymentSetup, openReceipt, notify } = useClinic();
  const setup = clinic.paymentSetup;
  const deadlineMinutes = setup?.acceptanceDeadlineMinutes || 30;
  const onboardingStatus = setup?.onboardingStatus || 'Not Started';
  const settlementStatus = setup?.settlementStatus || 'Pending Onboarding';

  const clinicPayments = (db.payments || [])
    .filter((p) => p.clinicId === clinic.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const paidOnlineTotal = clinicPayments
    .filter((p) => p.method === 'razorpay' && p.status === 'Paid')
    .reduce((sum, p) => sum + p.amountInr, 0);
  const clinicDeskTotal = clinicPayments
    .filter((p) => p.method === 'clinic' && p.status === 'Paid')
    .reduce((sum, p) => sum + p.amountInr, 0);
  const refundPendingTotal = clinicPayments
    .filter((p) => p.status === 'Refund Pending')
    .reduce((sum, p) => sum + (p.refundAmountInr || p.amountInr), 0);

  return (
    <div className="space-y-5">
      <div className="sc-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Payments &amp; Settlement — {clinic.name}
            </h2>
            <p className="mt-1 text-xs text-[#516678]">
              Patient consultation payments belong strictly to <strong>{clinic.name}</strong> and
              are kept separate from Smart Clinic platform subscriptions.
            </p>
          </div>
          <span
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
              paymentConfig.mode === 'live' && setup?.liveCollectionEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {paymentConfig.mode === 'live' && setup?.liveCollectionEnabled
              ? 'Live Route Active'
              : 'Demo Mode / Onboarding Required'}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
              Onboarding Status
            </div>
            <div className="mt-1 text-sm font-bold text-brand-primary">{onboardingStatus}</div>
            <div className="mt-0.5 text-[11px] text-[#516678]">
              {setup?.linkedAccountId ? `Linked: ${setup.linkedAccountId}` : 'Razorpay Route pending'}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
              Settlement Status
            </div>
            <div className="mt-1 text-sm font-bold text-brand-primary">{settlementStatus}</div>
            <div className="mt-0.5 text-[11px] text-[#516678]">
              {setup?.bankSummary || 'Configured by provider during KYC'}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
              Live Collection
            </div>
            <div className="mt-1 text-sm font-bold text-brand-primary">
              {setup?.liveCollectionEnabled ? 'Enabled' : 'Locked until Active + Live Keys'}
            </div>
            <div className="mt-0.5 text-[11px] text-[#516678]">
              Managed by Website Admin &amp; provider
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE5EE] bg-white p-4">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="text-sm font-bold text-brand-primary">
                Confirmation Deadline Window
              </div>
              <div className="text-xs text-[#516678]">
                Paid online requests not accepted within this window auto-cancel and initiate a full
                refund once.
              </div>
            </div>
          </div>
          <select
            value={deadlineMinutes}
            onChange={(e) => {
              const mins = Number(e.target.value);
              updateClinicPaymentSetup(clinic.id, { acceptanceDeadlineMinutes: mins });
              notify(`Confirmation deadline updated to ${mins} minutes.`, 'success');
            }}
            className="sc-select w-auto text-xs font-semibold"
          >
            <option value={15}>15 minutes</option>
            <option value={30}>30 minutes (default)</option>
            <option value={45}>45 minutes</option>
            <option value={60}>60 minutes</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
              Online Paid (Hospital)
            </div>
            <div className="mt-1 font-display text-xl font-bold text-emerald-900 tabular-nums">
              {formatInr(paidOnlineTotal)}
            </div>
          </div>
          <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
              Clinic Desk (Walk-in)
            </div>
            <div className="mt-1 font-display text-xl font-bold text-teal-900 tabular-nums">
              {formatInr(clinicDeskTotal)}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              Refund Pending
            </div>
            <div className="mt-1 font-display text-xl font-bold text-amber-900 tabular-nums">
              {formatInr(refundPendingTotal)}
            </div>
          </div>
        </div>
      </div>

      {/* Clinic Consultation Payment Activity */}
      <div className="sc-card overflow-hidden">
        <div className="border-b border-[#DCE5EE] px-5 py-4">
          <h3 className="font-display text-base font-bold text-brand-primary">
            Consultation Payment Activity ({clinicPayments.length})
          </h3>
          <p className="text-xs text-[#516678]">
            Hospital patient fees only — never mixed with Smart Clinic subscription invoices.
          </p>
        </div>
        {clinicPayments.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#516678]">
            No patient consultation payment records yet for this clinic.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5EE] bg-brand-bg font-semibold uppercase tracking-wide text-[#516678]">
                  <th className="px-4 py-3">Payment / Apt ID</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {clinicPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-brand-bg/60">
                    <td className="px-4 py-3 font-mono">
                      <div className="font-bold text-brand-primary">{p.id}</div>
                      <div className="text-[11px] text-[#6E8294]">{p.appointmentId}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#193247]">
                        {p.method === 'clinic' ? 'Clinic Desk' : 'Razorpay Online'}
                      </div>
                      <div className="text-[11px] text-[#6E8294]">
                        {p.collectionMethodNote || (p.mode === 'demo' ? 'Demo Mode' : 'Live')}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-brand-primary tabular-nums">
                      {formatInr(p.amountInr)}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentStatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-[#516678] tabular-nums">
                      {formatTimestampShort(p.collectedAt || p.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openReceipt(p.appointmentId)}
                        className="sc-btn sc-btn-secondary sc-btn-sm"
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const ClinicSubscriptionPanel: React.FC<{ clinic: Clinic }> = ({ clinic }) => {
  const {
    db,
    paymentConfig,
    getSubscriptionForClinic,
    payClinicSubscription,
    toggleSubscriptionAutoRenew,
    cancelClinicSubscription,
    processSubscriptionRenewal,
    openConfirm,
    notify,
  } = useClinic();

  const subscription = getSubscriptionForClinic(clinic.id);
  const plans = db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS;
  const eligiblePlans = getEligiblePlansForClinic(plans, clinic.type, Boolean(clinic.receptionist));
  const targetPlan =
    eligiblePlans.find((p) => p.id === subscription?.planId) || eligiblePlans[0] || plans[0];

  const [autoRenewConsent, setAutoRenewConsent] = useState(Boolean(subscription?.autoRenew));
  const [showDemoCheckout, setShowDemoCheckout] = useState(false);
  const [isPaying, setIsPaying] = useState(false);

  useEffect(() => {
    setAutoRenewConsent(Boolean(subscription?.autoRenew));
  }, [clinic.id, subscription?.autoRenew]);

  const handlePaySubscription = async () => {
    if (!targetPlan || isPaying) return;
    setIsPaying(true);
    try {
      const orderRes = await requestBackendCreateOrder({
        amountInr: targetPlan.priceInr,
        purpose: 'subscription',
        referenceId: `${clinic.id}_${targetPlan.id}`,
        idempotencyKey: `idem_sub_${clinic.id}_${Date.now().toString(36)}`,
        clinicId: clinic.id,
      });

      if (orderRes.ok && orderRes.orderId && orderRes.keyId) {
        const scriptReady = await loadRazorpayCheckoutScript();
        if (!scriptReady) {
          setIsPaying(false);
          notify('Unable to load Razorpay Checkout script.', 'error');
          return;
        }
        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;
        const rzp = new RazorpayCtor({
          key: orderRes.keyId,
          amount: orderRes.amountPaise,
          currency: 'INR',
          name: 'Smart Clinic Platform',
          description: `${targetPlan.name} Subscription (${clinic.name})`,
          order_id: orderRes.orderId,
          theme: { color: '#102B46' },
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verify = await requestBackendVerifyPayment({
              orderId: resp.razorpay_order_id,
              paymentId: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
            });
            setIsPaying(false);
            if (verify.ok && verify.verified) {
              payClinicSubscription(clinic.id, targetPlan.id, {
                orderId: resp.razorpay_order_id,
                paymentId: resp.razorpay_payment_id,
                mode: 'live',
                autoRenew: autoRenewConsent,
                consentAccepted: autoRenewConsent,
              });
            } else {
              notify(verify.error || 'Subscription payment verification failed.', 'error');
            }
          },
        });
        rzp.open();
        return;
      }

      if (orderRes.demoRequired) {
        setIsPaying(false);
        setShowDemoCheckout(true);
        return;
      }

      setIsPaying(false);
      notify(orderRes.error || 'Unable to start subscription checkout.', 'error');
    } catch {
      setIsPaying(false);
      notify('Payment server unavailable.', 'error');
    }
  };

  const handleDemoResult = (res: RazorpayCheckoutResult) => {
    setShowDemoCheckout(false);
    if (res.outcome === 'success' && res.paymentId && targetPlan) {
      payClinicSubscription(clinic.id, targetPlan.id, {
        orderId: res.orderId,
        paymentId: res.paymentId,
        mode: 'demo',
        autoRenew: autoRenewConsent,
        consentAccepted: autoRenewConsent,
      });
    } else if (res.outcome === 'processing') {
      notify('Subscription payment is processing — not marked paid yet.', 'info');
    } else if (res.outcome === 'failed') {
      notify(res.failureReason || 'Subscription payment failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {showDemoCheckout && targetPlan && (
        <DemoRazorpayCheckoutModal
          title="Smart Clinic Subscription Payment"
          recipientLabel="Smart Clinic Platform"
          subtitle={`Separate from patient consultation fees · ${clinic.name}`}
          amountInr={targetPlan.priceInr}
          lineItems={[
            { label: 'Plan', value: targetPlan.name },
            { label: 'Billing Cycle', value: targetPlan.billingCycle },
            { label: 'Hospital', value: clinic.name },
            { label: 'Payment Method', value: 'Pay Online Only (No Pay at Clinic)' },
          ]}
          onResult={handleDemoResult}
          onClose={() => setShowDemoCheckout(false)}
        />
      )}

      <div className="sc-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Smart Clinic Subscription — {clinic.name}
            </h2>
            <p className="mt-1 text-xs text-[#516678]">
              Hospital subscriptions are <strong>Pay Online only</strong> and belong to Smart
              Clinic (strictly separate from patient consultation payments).
            </p>
          </div>
          {subscription && <SubscriptionStatusBadge status={subscription.status} />}
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>
            {paymentConfig.mode === 'demo'
              ? 'Demo Subscription Mode: No real money is billed. Cancellation never deletes your clinic or appointment records.'
              : 'Live Razorpay billing is connected for Smart Clinic subscriptions.'}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase text-[#6E8294]">Current Plan</div>
            <div className="mt-1 font-display text-base font-bold text-brand-primary">
              {subscription?.planName || targetPlan?.name || 'Not Selected'}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase text-[#6E8294]">Price</div>
            <div className="mt-1 font-display text-base font-bold text-brand-primary tabular-nums">
              {formatInr(subscription?.amountInr ?? targetPlan?.priceInr ?? 0)} / month
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase text-[#6E8294]">Period Ends</div>
            <div className="mt-1 text-xs font-bold text-brand-primary tabular-nums">
              {formatTimestampShort(subscription?.currentPeriodEnd)}
            </div>
          </div>
          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="text-[11px] font-semibold uppercase text-[#6E8294]">Next Renewal</div>
            <div className="mt-1 text-xs font-bold text-brand-primary tabular-nums">
              {subscription?.autoRenew
                ? formatTimestampShort(subscription?.nextRenewalDate || subscription?.currentPeriodEnd)
                : 'Auto-renew Off'}
            </div>
          </div>
        </div>

        {/* Auto-renew opt-in control */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE5EE] bg-white p-4">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#193247]">
            <input
              type="checkbox"
              checked={subscription ? subscription.autoRenew : autoRenewConsent}
              onChange={(e) => {
                setAutoRenewConsent(e.target.checked);
                if (subscription) toggleSubscriptionAutoRenew(clinic.id, e.target.checked);
              }}
              className="mt-0.5 accent-brand-accent"
            />
            <span>
              <strong className="text-brand-primary">Optional Auto-Renew Consent:</strong> Renew{' '}
              {targetPlan?.name} automatically each billing cycle at{' '}
              {formatInr(targetPlan?.priceInr)}/month (explicit opt-in; cancel anytime without
              deleting clinic records).
            </span>
          </label>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isPaying}
            onClick={handlePaySubscription}
            className="sc-btn sc-btn-primary"
          >
            {isPaying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            {subscription?.status === 'Active'
              ? `Renew / Pay ${formatInr(targetPlan?.priceInr)} Online`
              : `Activate Plan (${formatInr(targetPlan?.priceInr)} Online)`}
          </button>

          {subscription && subscription.status !== 'Cancelled' && (
            <button
              type="button"
              onClick={() =>
                openConfirm({
                  title: 'Cancel Hospital Subscription',
                  message: `Cancel the subscription for ${clinic.name}? All clinic records, doctors, and appointment history will be safely preserved.`,
                  confirmLabel: 'Cancel Subscription',
                  danger: true,
                  onConfirm: () => cancelClinicSubscription(clinic.id),
                })
              }
              className="sc-btn sc-btn-danger sc-btn-sm"
            >
              Cancel Subscription
            </button>
          )}
        </div>

        {/* Demo renewal controls */}
        {subscription && paymentConfig.mode === 'demo' && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg p-3.5 text-xs">
            <span className="font-semibold text-brand-primary">Demo Renewal Simulation:</span>
            <button
              type="button"
              onClick={() => processSubscriptionRenewal(clinic.id, 'succeed')}
              className="sc-btn sc-btn-sm bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Simulate Renewal Success
            </button>
            <button
              type="button"
              onClick={() => processSubscriptionRenewal(clinic.id, 'fail')}
              className="sc-btn sc-btn-danger sc-btn-sm"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Simulate Renewal Failure
            </button>
          </div>
        )}
      </div>

      {/* Subscription Payment History */}
      <div className="sc-card overflow-hidden">
        <div className="border-b border-[#DCE5EE] px-5 py-4">
          <h3 className="font-display text-base font-bold text-brand-primary">
            Subscription Billing History
          </h3>
          <p className="text-xs text-[#516678]">
            Invoices paid to Smart Clinic Platform (separate from patient fees).
          </p>
        </div>
        {!subscription || subscription.paymentHistory.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#516678]">
            No subscription payment entries recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCE5EE] bg-brand-bg font-semibold uppercase tracking-wide text-[#516678]">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Billing Period</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Paid Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {subscription.paymentHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-3 font-mono">
                      <div className="font-bold text-brand-primary">{h.paymentId || h.orderId}</div>
                      <div className="text-[11px] text-[#6E8294]">{h.mode.toUpperCase()}</div>
                    </td>
                    <td className="px-4 py-3 text-[#193247]">{h.periodLabel}</td>
                    <td className="px-4 py-3 font-semibold text-brand-primary tabular-nums">
                      {formatInr(h.amountInr)}
                    </td>
                    <td className="px-4 py-3">
                      <PaymentStatusBadge
                        status={h.status === 'Paid' ? 'Paid' : 'Failed'}
                      />
                    </td>
                    <td className="px-4 py-3 text-[#516678] tabular-nums">
                      {formatTimestampShort(h.paidAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Unused icons safeguard */}
      <div className="sr-only">
        <Building2 />
        <RefreshCw />
        <ShieldCheck />
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Modal } from './Modal';
import { formatInr } from '../utils/payments';

export interface RazorpayCheckoutResult {
  outcome: 'success' | 'failed' | 'processing' | 'dismissed';
  orderId: string;
  paymentId?: string;
  failureReason?: string;
}

interface DemoRazorpayCheckoutModalProps {
  title: string;
  recipientLabel: string;
  subtitle?: string;
  amountInr: number;
  lineItems: Array<{ label: string; value: string }>;
  onResult: (result: RazorpayCheckoutResult) => void;
  onClose: () => void;
}

export const DemoRazorpayCheckoutModal: React.FC<DemoRazorpayCheckoutModalProps> = ({
  title,
  recipientLabel,
  subtitle,
  amountInr,
  lineItems,
  onResult,
  onClose,
}) => {
  const [stage, setStage] = useState<'select' | 'processing'>('select');
  const [methodHint, setMethodHint] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [orderId] = useState(
    () => `order_demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  );

  const handleSuccess = () => {
    setStage('processing');
    window.setTimeout(() => {
      onResult({
        outcome: 'success',
        orderId,
        paymentId: `pay_demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      });
    }, 650);
  };

  const handleFail = () => {
    onResult({
      outcome: 'failed',
      orderId,
      failureReason: 'Simulated bank/UPI decline in Demo Payment Mode.',
    });
  };

  const handleDelayedProcessing = () => {
    onResult({
      outcome: 'processing',
      orderId,
      paymentId: `pay_demo_pend_${Date.now().toString(36)}`,
    });
  };

  return (
    <Modal
      title={title}
      subtitle={subtitle || `Recipient: ${recipientLabel}`}
      size="sm"
      onClose={() => {
        if (stage !== 'processing') {
          onResult({ outcome: 'dismissed', orderId });
          onClose();
        }
      }}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <strong>Demo Razorpay Checkout:</strong> Live Razorpay server credentials are not
            connected. No real money is transferred.
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-4">
          <div className="flex items-center justify-between border-b border-[#DCE5EE] pb-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
                Paying To
              </div>
              <div className="text-sm font-bold text-brand-primary">{recipientLabel}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
                Total Payable
              </div>
              <div className="font-display text-xl font-extrabold text-brand-primary tabular-nums">
                {formatInr(amountInr)}
              </div>
            </div>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            {lineItems.map((item) => (
              <div key={item.label} className="flex justify-between gap-2">
                <dt className="text-[#516678]">{item.label}</dt>
                <dd className="font-semibold text-brand-primary text-right">{item.value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-2 border-t border-[#DCE5EE] pt-1.5 font-mono text-[11px] text-[#6E8294]">
              <dt>Demo Order ID</dt>
              <dd>{orderId}</dd>
            </div>
          </dl>
        </div>

        {stage === 'processing' ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#DCE5EE] bg-white py-8 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-brand-accent" />
            <div className="mt-3 text-sm font-bold text-brand-primary">
              Verifying demo payment...
            </div>
            <div className="mt-1 text-xs text-[#6E8294]">Please do not close this window.</div>
          </div>
        ) : (
          <>
            <div>
              <div className="mb-2 text-xs font-semibold text-brand-primary">
                Simulated Razorpay Method
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'upi', label: 'UPI / QR' },
                    { id: 'card', label: 'Card' },
                    { id: 'netbanking', label: 'Netbanking' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethodHint(m.id)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition cursor-pointer ${
                      methodHint === m.id
                        ? 'border-brand-accent bg-brand-accent-soft text-brand-accent'
                        : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-primary/30'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleSuccess}
                className="sc-btn sc-btn-primary w-full"
              >
                <CheckCircle2 className="h-4 w-4" />
                Simulate Pay {formatInr(amountInr)} Success
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleFail}
                  className="sc-btn sc-btn-danger sc-btn-sm w-full"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Simulate Failure
                </button>
                <button
                  type="button"
                  onClick={handleDelayedProcessing}
                  className="sc-btn sc-btn-secondary sc-btn-sm w-full"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Simulate Processing
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6E8294]">
              <Lock className="h-3 w-3" />
              <span>Secured Razorpay flow preview · Demo Mode</span>
              <CreditCard className="h-3 w-3 ml-1" />
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-[#DCE5EE] bg-white px-3 py-2 text-[11px] text-[#516678]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                To collect live payments, configure <code>RAZORPAY_KEY_ID</code>,{' '}
                <code>RAZORPAY_KEY_SECRET</code>, webhooks, and clinic Razorpay Route onboarding.
              </span>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

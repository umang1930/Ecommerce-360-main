import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppSidebar } from "@/components/dashboard/AppSidebar";
import { BrandLoader } from "@/components/dashboard/BrandLoader";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/manual-payment")({ component: ManualPaymentPage });

function ManualPaymentPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const [upiId, setUpiId] = useState("");
  const paymentUrl = useMemo(() => {
    const params = new URLSearchParams({ pa: upiId.trim(), pn: "Receiver", am: "3.00", cu: "INR" });
    return `upi://pay?${params.toString()}`;
  }, [upiId]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) window.location.assign("/login?next=%2Fmanual-payment");
  }, [isLoading, isAuthenticated]);

  if (isLoading) return <BrandLoader fullScreen message="Checking your sign-in…" />;
  if (!isAuthenticated) return null;

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader title="Manual Payment" subtitle="Test a basic UPI payment link with a ₹3 request." />
        <main className="w-full max-w-3xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">UPI payment test</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter the receiver’s UPI ID, then open the payment request in a UPI app. Confirm the recipient and amount in that app before paying.
            </p>
            <label className="mt-5 block text-sm font-medium text-foreground" htmlFor="test-upi-id">Receiver UPI ID</label>
            <input
              id="test-upi-id"
              value={upiId}
              onChange={(event) => setUpiId(event.target.value)}
              placeholder="name@bank"
              autoComplete="off"
              className="mt-1 block w-full max-w-md rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            />
            <a
              href={paymentUrl}
              aria-disabled={!/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId.trim())}
              onClick={(event) => {
                if (!/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId.trim())) event.preventDefault();
              }}
              className={`mt-4 inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                /^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId.trim())
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
              }`}
            >
              Pay ₹3
            </a>
            <p className="mt-4 break-all rounded-md bg-muted p-3 font-mono text-xs text-muted-foreground">
              {paymentUrl}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              This is only a UPI app handoff test. The dashboard cannot verify the result or mark an invoice paid. Use an UPI ID you control for testing.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}

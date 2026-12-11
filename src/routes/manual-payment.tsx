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
  const [payeeName, setPayeeName] = useState("Receiver");
  const [merchantCode, setMerchantCode] = useState("");
  const [transactionNote, setTransactionNote] = useState("Invoice payment");
  const [transactionUrl, setTransactionUrl] = useState("");
  const [paymentLink, setPaymentLink] = useState("");
  const [paymentLinkError, setPaymentLinkError] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [amount, setAmount] = useState("3.00");
  const [upiAmount, setUpiAmount] = useState("3.00");
  const [bankMessage, setBankMessage] = useState("");
  const transactionReference = useMemo(
    () => `E360-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    [],
  );
  const paymentUrl = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiId.trim(),
      pn: payeeName.trim() || "Receiver",
      tr: transactionReference,
      tn: transactionNote.trim() || "UPI payment",
      am: (Number(upiAmount) || 0).toFixed(2),
      cu: "INR",
    });
    if (merchantCode.trim()) params.set("mc", merchantCode.trim());
    if (transactionUrl.trim()) params.set("url", transactionUrl.trim());
    return `upi://pay?${params.toString()}`;
  }, [merchantCode, payeeName, transactionNote, transactionReference, transactionUrl, upiAmount, upiId]);
  const validUpiId = /^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId.trim());
  const validPaymentAmount = Number.isFinite(Number(upiAmount)) && Number(upiAmount) > 0;
  const paymentLinkUrl = useMemo(() => {
    try {
      const url = new URL(paymentLink.trim());
      const isWebLink = url.protocol === "https:" || url.protocol === "http:";
      const isUpiDeepLink = (url.protocol === "gpay:" && url.hostname === "upi" && url.pathname === "/pay")
        || (url.protocol === "upi:" && url.hostname === "pay");
      return isWebLink || isUpiDeepLink ? url : null;
    } catch {
      return null;
    }
  }, [paymentLink]);
  const bankDetailsValid = accountHolder.trim().length > 0
    && /^\d{6,20}$/.test(accountNumber.trim())
    && accountNumber.trim() === confirmAccountNumber.trim()
    && /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifsc.trim())
    && Number.isFinite(Number(amount)) && Number(amount) > 0;

  function openPaytmWithBankDetails() {
    if (!bankDetailsValid) return;
    const details = [
      "Bank transfer details (verify before paying)",
      `Account holder: ${accountHolder.trim()}`,
      `Account number: ${accountNumber.trim()}`,
      `IFSC: ${ifsc.trim().toUpperCase()}`,
      `Amount: ₹${Number(amount).toFixed(2)}`,
    ].join("\n");
    void navigator.clipboard.writeText(details).then(() => {
      setBankMessage("Details copied. In Paytm, choose To Bank Account and enter them manually. Verify the beneficiary and amount before paying.");
    }).catch(() => {
      setBankMessage("Clipboard access failed. Use the entered details to manually fill Paytm’s To Bank Account form, then verify the beneficiary and amount.");
    });
    window.location.href = "paytmmp://pay";
  }

  function openPaymentLink() {
    if (!paymentLinkUrl) {
      setPaymentLinkError("Paste a valid http(s), upi://pay, or gpay://upi/pay link.");
      return;
    }
    const deepLink = paymentLinkUrl.toString();
    console.info("[Manual payment trace]", {
      action: "open-pasted-payment-link",
      deepLink,
      createdAt: new Date().toISOString(),
    });
    window.location.assign(deepLink);
  }

  useEffect(() => {
    if (!isLoading && !isAuthenticated) window.location.assign("/login?next=%2Fmanual-payment");
  }, [isLoading, isAuthenticated]);

  if (isLoading) return <BrandLoader fullScreen message="Checking your sign-in…" />;
  if (!isAuthenticated) return null;

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader title="Manual Payment" subtitle="Open a pasted Paytm payment link or test a UPI payment request." />
        <main className="w-full max-w-3xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Pay using a payment link</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Paste a payment URL or UPI app link. Pay now opens it so you can review and complete payment in the selected app.
            </p>
            <label className="mt-5 block text-sm font-medium text-foreground" htmlFor="payment-link">Payment link</label>
            <input
              id="payment-link"
              type="url"
              inputMode="url"
              value={paymentLink}
              onChange={(event) => { setPaymentLink(event.target.value); setPaymentLinkError(""); }}
              placeholder="https://… or gpay://upi/pay?…"
              autoComplete="url"
              className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            />
            <button
              type="button"
              disabled={!paymentLinkUrl}
              onClick={openPaymentLink}
              className={`mt-4 inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors ${paymentLinkUrl ? "bg-primary text-primary-foreground hover:bg-primary/90" : "cursor-not-allowed bg-muted text-muted-foreground"}`}
            >
              Pay now
            </button>
            {paymentLinkError ? <p role="alert" className="mt-2 text-xs text-destructive">{paymentLinkError}</p> : null}
            {paymentLinkUrl ? <p className="mt-3 break-all rounded-md bg-muted p-3 font-mono text-xs text-muted-foreground">Link to open: {paymentLinkUrl.toString()}</p> : null}
          </section>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">UPI payment test</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter the payment details to build a UPI URI. Confirm the recipient and amount in the payment app before paying.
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
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-foreground">Payee name
                <input value={payeeName} onChange={(event) => setPayeeName(event.target.value)} className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">Amount (INR)
                <input type="number" min="0.01" step="0.01" value={upiAmount} onChange={(event) => setUpiAmount(event.target.value)} className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">Merchant code (optional)
                <input value={merchantCode} onChange={(event) => setMerchantCode(event.target.value)} className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">Transaction note
                <input value={transactionNote} onChange={(event) => setTransactionNote(event.target.value)} className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground sm:col-span-2">Transaction URL (optional)
                <input type="url" inputMode="url" value={transactionUrl} onChange={(event) => setTransactionUrl(event.target.value)} placeholder="https://…" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
            </div>
            <a
              href={paymentUrl}
              aria-disabled={!validUpiId || !validPaymentAmount}
              onClick={(event) => {
                if (!validUpiId || !validPaymentAmount) {
                  event.preventDefault();
                  return;
                }
                console.info("[Manual payment trace]", {
                  action: "open-generated-upi-uri",
                  transactionReference,
                  deepLink: paymentUrl,
                  createdAt: new Date().toISOString(),
                });
              }}
              className={`mt-4 inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                validUpiId && validPaymentAmount
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "cursor-not-allowed bg-muted text-muted-foreground"
              }`}
            >
              Pay ₹{validPaymentAmount ? Number(upiAmount).toFixed(2) : "0.00"}
            </a>
            <p className="mt-4 break-all rounded-md bg-muted p-3 font-mono text-xs text-muted-foreground">
              {paymentUrl}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              This is only a UPI app handoff test. The dashboard cannot verify the result or mark an invoice paid. Use an UPI ID you control for testing.
            </p>
          </section>
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-foreground">Bank account transfer via Paytm</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter the recipient’s bank details. Paytm does not accept these details through a prefilled payment link, so they will be copied for you to enter in the app.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-foreground sm:col-span-2">Account holder name
                <input value={accountHolder} onChange={(event) => setAccountHolder(event.target.value)} autoComplete="off" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">Account number
                <input inputMode="numeric" value={accountNumber} onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, ""))} autoComplete="off" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">Confirm account number
                <input inputMode="numeric" value={confirmAccountNumber} onChange={(event) => setConfirmAccountNumber(event.target.value.replace(/\D/g, ""))} autoComplete="off" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">IFSC
                <input value={ifsc} onChange={(event) => setIfsc(event.target.value.toUpperCase())} autoComplete="off" maxLength={11} placeholder="ABCD0123456" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
              <label className="text-sm font-medium text-foreground">Amount (INR)
                <input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
              </label>
            </div>
            <button type="button" disabled={!bankDetailsValid} onClick={openPaytmWithBankDetails} className={`mt-4 inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors ${bankDetailsValid ? "bg-primary text-primary-foreground hover:bg-primary/90" : "cursor-not-allowed bg-muted text-muted-foreground"}`}>
              Copy details and open Paytm
            </button>
            {bankMessage ? <p role="status" className="mt-3 text-xs text-muted-foreground">{bankMessage}</p> : null}
            <p className="mt-3 text-xs text-muted-foreground">The app handoff only attempts to open Paytm; it does not prefill or initiate a transfer, and this dashboard cannot verify payment. Enter your UPI PIN only in Paytm.</p>
          </section>
        </main>
      </div>
    </div>
  );
}

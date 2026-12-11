// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import QRCode from "qrcode";
// import {
//   Download,
//   CircleAlert,
//   CircleCheck,
//   Camera,
//   ExternalLink,
//   FileImage,
//   FileScan,
//   FileText,
//   Wallet,
//   RotateCcw,
//   Trash2,
//   UploadCloud,
// } from "lucide-react";
// import { Button } from "@/components/ui/button";
// import {
//   deleteUploadedPdf,
//   getUploadedPdf,
//   listInvoices,
//   saveInvoices,
//   saveVendorUpiId,
//   markPaymentAttemptReturned,
//   recordInvoicePaymentAttempt,
//   updateInvoiceExtraction,
//   type UploadedPdf,
// } from "@/lib/dashboard/uploaded-pdfs";
// import {
//   getInvoicePriority,
//   priorityOrder,
//   type InvoicePriority,
// } from "@/lib/dashboard/invoice-ocr";
// import { BrandLoader } from "./BrandLoader";

// const MAX_INVOICE_BYTES = 15 * 1024 * 1024;
// const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;
// const HIGH_AMOUNT_THRESHOLD_KEY = "invoice-high-amount-threshold";
// const DEFAULT_HIGH_AMOUNT_THRESHOLD = 10_000;
// const PENDING_PAYMENT_ATTEMPT_KEY = "invoice-pending-payment-attempt";

// function UpiPaymentQr({ upiId, payeeName, amount }: { upiId: string; payeeName: string; amount: number }) {
//   const [qrDataUrl, setQrDataUrl] = useState("");
//   const validUpiId = /^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId.trim());
//   const transactionReference = useMemo(
//     () => `E360-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
//     [amount, upiId],
//   );
//   const paymentUrl = useMemo(() => {
//     const params = new URLSearchParams({
//       pa: upiId.trim(),
//       pn: payeeName.trim() || "Vendor",
//       tr: transactionReference,
//       am: amount.toFixed(2),
//       cu: "INR",
//       tn: "Invoice Payment",
//     });
//     return `upi://pay?${params.toString()}`;
//   }, [amount, payeeName, transactionReference, upiId]);
//   const googlePayUrl = paymentUrl.replace("upi://pay?", "gpay://upi/pay?");

//   useEffect(() => {
//     let active = true;
//     setQrDataUrl("");
//     if (validUpiId && amount > 0) {
//       void QRCode.toDataURL(paymentUrl, { width: 196, margin: 2, errorCorrectionLevel: "M" })
//         .then((dataUrl) => { if (active) setQrDataUrl(dataUrl); })
//         .catch(() => { if (active) setQrDataUrl(""); });
//     }
//     return () => { active = false; };
//   }, [amount, paymentUrl, validUpiId]);

//   return (
//     <aside className="flex flex-col items-center rounded-xl border border-border bg-card p-4 text-center shadow-sm">
//       {qrDataUrl ? (
//         <>
//           <p className="mb-3 text-xs font-semibold text-foreground">Scan to pay {formatMoney(amount)}</p>
//           <a href={googlePayUrl} aria-label={`Open Google Pay to pay ${upiId} ₹${amount.toFixed(2)}`} title="Open in Google Pay" className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
//             <img src={qrDataUrl} alt={`UPI payment QR for ${upiId}, ₹${amount.toFixed(2)}`} className="size-48 max-w-full" />
//           </a>
//           <p className="mt-2 max-w-48 break-all text-[11px] text-muted-foreground">Pay to {upiId}</p>
//           <a href={googlePayUrl} className="mt-3 inline-flex min-h-9 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90">Open Google Pay</a>
//           <a href={paymentUrl} className="mt-2 text-xs font-medium text-primary underline underline-offset-2">Choose another UPI app</a>
//         </>
//       ) : (
//         <p className="text-xs text-muted-foreground">Enter a valid vendor UPI ID to generate its payment QR.</p>
//       )}
//     </aside>
//   );
// }

// function formatSize(bytes: number) {
//   return bytes < 1024 * 1024
//     ? `${Math.max(1, Math.round(bytes / 1024))} KB`
//     : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
// }

// function formatDate(value: string) {
//   return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
// }

// function formatMoney(value: number) {
//   return new Intl.NumberFormat("en-IN", {
//     style: "currency",
//     currency: "INR",
//     maximumFractionDigits: 2,
//   }).format(value);
// }

// async function compressInvoicePhoto(file: File): Promise<File> {
//   if (!file.type.startsWith("image/") || file.size <= MAX_IMAGE_UPLOAD_BYTES) return file;

//   let bitmap: ImageBitmap;
//   try {
//     bitmap = await createImageBitmap(file);
//   } catch {
//     throw new Error(`Could not prepare ${file.name} for upload. Please retake the photo or choose a JPEG/PNG image.`);
//   }

//   try {
//     const qualities = [0.86, 0.78, 0.7, 0.62];
//     for (let attempt = 0; attempt < 7; attempt += 1) {
//       const maxDimension = 2200 * Math.pow(0.84, attempt);
//       const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
//       const canvas = document.createElement("canvas");
//       canvas.width = Math.max(1, Math.round(bitmap.width * scale));
//       canvas.height = Math.max(1, Math.round(bitmap.height * scale));
//       const context = canvas.getContext("2d");
//       if (!context) throw new Error("Photo compression is not supported by this browser.");
//       context.fillStyle = "#fff";
//       context.fillRect(0, 0, canvas.width, canvas.height);
//       context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

//       for (const quality of qualities) {
//         const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
//         if (blob && blob.size <= MAX_IMAGE_UPLOAD_BYTES) {
//           const baseName = file.name.replace(/\.[^.]+$/, "") || "invoice-photo";
//           return new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
//         }
//       }
//     }
//   } finally {
//     bitmap.close();
//   }

//   throw new Error(`Could not compress ${file.name} enough to upload. Please retake it at a lower resolution.`);
// }

// function invoiceDetailTone(priority: InvoicePriority) {
//   const tones: Record<InvoicePriority, string> = {
//     "vendor-priority": "text-violet-700",
//     overdue: "text-red-700",
//     "due-soon": "text-orange-700",
//     "high-amount": "text-blue-700",
//     "needs-review": "text-amber-700",
//     upcoming: "text-slate-600",
//     paid: "text-emerald-700",
//   };
//   return tones[priority];
// }

// export function InvoiceCenter() {
//   const inputRef = useRef<HTMLInputElement>(null);
//   const cameraInputRef = useRef<HTMLInputElement>(null);
//   const [invoices, setInvoices] = useState<UploadedPdf[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [busy, setBusy] = useState(false);
//   const [ocrProgress, setOcrProgress] = useState("");
//   const [message, setMessage] = useState("");
//   const [error, setError] = useState("");
//   const [amountThreshold, setAmountThreshold] = useState(DEFAULT_HIGH_AMOUNT_THRESHOLD);
//   const [statusFilter, setStatusFilter] = useState<InvoicePriority | "all">("all");
//   const [upiDrafts, setUpiDrafts] = useState<Record<string, string>>({});

//   const refresh = useCallback(async () => {
//     try {
//       setInvoices(await listInvoices());
//       setError("");
//     } catch (cause) {
//       setError(cause instanceof Error ? cause.message : "Could not load invoices.");
//     } finally {
//       setLoading(false);
//     }
//   }, []);

//   useEffect(() => {
//     const savedThreshold = Number(window.localStorage.getItem(HIGH_AMOUNT_THRESHOLD_KEY));
//     if (Number.isFinite(savedThreshold) && savedThreshold > 0) setAmountThreshold(savedThreshold);
//     void refresh();
//   }, [refresh]);

//   useEffect(() => {
//     const notePaymentAppReturn = () => {
//       if (document.visibilityState !== "visible") return;
//       let pending: { invoiceId?: unknown; reference?: unknown } | undefined;
//       try {
//         const value = window.sessionStorage.getItem(PENDING_PAYMENT_ATTEMPT_KEY);
//         if (!value) return;
//         pending = JSON.parse(value) as { invoiceId?: unknown; reference?: unknown };
//         window.sessionStorage.removeItem(PENDING_PAYMENT_ATTEMPT_KEY);
//       } catch {
//         try { window.sessionStorage.removeItem(PENDING_PAYMENT_ATTEMPT_KEY); } catch { /* Storage may be disabled. */ }
//         return;
//       }
//       if (typeof pending.invoiceId !== "string" || typeof pending.reference !== "string") return;
//       const invoiceId = pending.invoiceId;
//       const reference = pending.reference;
//       void markPaymentAttemptReturned(invoiceId, reference)
//         .then(async () => {
//           await refresh();
//           setMessage(`Returned from the payment app. The payment result is not verified here. Trace reference: ${reference}`);
//         })
//         .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not update the payment trace."));
//     };
//     document.addEventListener("visibilitychange", notePaymentAppReturn);
//     window.addEventListener("pageshow", notePaymentAppReturn);
//     return () => {
//       document.removeEventListener("visibilitychange", notePaymentAppReturn);
//       window.removeEventListener("pageshow", notePaymentAppReturn);
//     };
//   }, [refresh]);

//   const prioritizedInvoices = useMemo(
//     () =>
//       invoices
//         .filter(
//           (invoice) =>
//             statusFilter === "all" ||
//             getInvoicePriority(invoice.invoiceData, amountThreshold) === statusFilter,
//         )
//         .sort((left, right) => {
//           const leftPriority = getInvoicePriority(left.invoiceData, amountThreshold);
//           const rightPriority = getInvoicePriority(right.invoiceData, amountThreshold);
//           const priorityDifference = priorityOrder(leftPriority) - priorityOrder(rightPriority);
//           if (priorityDifference !== 0) return priorityDifference;
//           if (left.invoiceData?.dueDate && right.invoiceData?.dueDate) {
//             const dueDateDifference = left.invoiceData.dueDate.localeCompare(
//               right.invoiceData.dueDate,
//             );
//             if (dueDateDifference !== 0) return dueDateDifference;
//           }
//           if (leftPriority === "high-amount")
//             return (right.invoiceData?.amount ?? 0) - (left.invoiceData?.amount ?? 0);
//           if (left.invoiceData?.invoiceDate && right.invoiceData?.invoiceDate) {
//             const invoiceDateDifference = left.invoiceData.invoiceDate.localeCompare(
//               right.invoiceData.invoiceDate,
//             );
//             if (invoiceDateDifference !== 0) return invoiceDateDifference;
//           }
//           return right.uploadedAt.localeCompare(left.uploadedAt);
//         }),
//     [invoices, amountThreshold, statusFilter],
//   );
//   const invoiceSummary = useMemo(() => {
//     const now = new Date();
//     const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
//     const totalPaid = invoices.reduce(
//       (total, invoice) => total + (invoice.invoiceData?.paid ? invoice.invoiceData.amount ?? 0 : 0),
//       0,
//     );
//     const totalUnpaid = invoices.reduce(
//       (total, invoice) => total + (!invoice.invoiceData?.paid ? invoice.invoiceData?.amount ?? 0 : 0),
//       0,
//     );
//     const overdueCount = invoices.filter((invoice) => {
//       const data = invoice.invoiceData;
//       if (data?.paid || !data?.dueDate || data.extraction !== "complete") return false;
//       const [year, month, day] = data.dueDate.split("-").map(Number);
//       return new Date(year, month - 1, day) < today;
//     }).length;
//     return { totalPaid, totalUnpaid, overdueCount };
//   }, [invoices]);

//   async function upload(selected: FileList | null) {
//     const files = Array.from(selected ?? []);
//     if (!files.length) return;
//     setError("");
//     setMessage("");

//     const accepted: File[] = [];
//     const rejected: string[] = [];
//     for (const file of files) {
//       const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
//       const isImage = file.type.startsWith("image/");
//       if ((!isPdf && !isImage) || file.size > MAX_INVOICE_BYTES) {
//         rejected.push(file.name);
//         continue;
//       }
//       if (isPdf && !(await file.slice(0, 5).text()).startsWith("%PDF-")) {
//         rejected.push(file.name);
//         continue;
//       }
//       accepted.push(file);
//     }

//     if (accepted.length) {
//       setBusy(true);
//       try {
//         const prepared: File[] = [];
//         for (const file of accepted) {
//           setOcrProgress(file.type.startsWith("image/") && file.size > MAX_IMAGE_UPLOAD_BYTES ? `Compressing ${file.name} for upload…` : `Preparing ${file.name} for upload…`);
//           prepared.push(await compressInvoicePhoto(file));
//         }
//         const emailSummary = await saveInvoices(prepared, (name) => setOcrProgress(`Reading ${name} on the server…`));
//         await refresh();
//         setMessage(`${accepted.length} invoice file${accepted.length === 1 ? "" : "s"} uploaded. Email: ${emailSummary.sent} sent, ${emailSummary.skipped} skipped, ${emailSummary.failed} failed. Check the priority list for any that need review.`);
//       } catch (cause) {
//         setError(cause instanceof Error ? cause.message : "Could not save the selected invoices.");
//       } finally {
//         setBusy(false);
//         setOcrProgress("");
//       }
//     }
//     if (rejected.length)
//       setError(
//         `Unsupported or invalid file${rejected.length === 1 ? "" : "s"}: ${rejected.join(", ")}`,
//       );
//     if (inputRef.current) inputRef.current.value = "";
//     if (cameraInputRef.current) cameraInputRef.current.value = "";
//   }

//   async function openFile(invoice: UploadedPdf, download = false) {
//     if (!download) {
//       window.location.assign(`/api/invoices?file=${encodeURIComponent(invoice.id)}`);
//       return;
//     }
//     try {
//       const file = await getUploadedPdf(invoice.id);
//       const url = URL.createObjectURL(file);
//       const link = document.createElement("a");
//       link.href = url;
//       link.download = invoice.name;
//       link.click();
//       window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
//     } catch (cause) {
//       setError(cause instanceof Error ? cause.message : "Could not open this invoice.");
//     }
//   }

//   async function retryReading(invoice: UploadedPdf) {
//     setBusy(true);
//     setError("");
//     setMessage("");
//     setOcrProgress(`Retrying ${invoice.name}…`);
//     try {
//       await updateInvoiceExtraction(invoice.id);
//       await refresh();
//       setMessage("Invoice reading finished. Check the updated details and review status.");
//     } catch (cause) {
//       setError(cause instanceof Error ? cause.message : "Could not read this invoice.");
//     } finally {
//       setBusy(false);
//       setOcrProgress("");
//     }
//   }

//   async function remove(id: string) {
//     try {
//       await deleteUploadedPdf(id);
//       await refresh();
//     } catch (cause) {
//       setError(cause instanceof Error ? cause.message : "Could not delete this invoice.");
//     }
//   }

//   function currentUpi(invoice: UploadedPdf) {
//     return upiDrafts[invoice.id] ?? invoice.invoiceData?.vendorUpiId ?? "";
//   }

//   async function saveUpi(invoice: UploadedPdf) {
//     const vendorUpiId = currentUpi(invoice).trim();
//     if (vendorUpiId && !/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(vendorUpiId)) {
//       setError("Enter a valid UPI ID, such as vendor@bank.");
//       return;
//     }
//     try {
//       await saveVendorUpiId(invoice.id, vendorUpiId);
//       setUpiDrafts((drafts) => ({ ...drafts, [invoice.id]: vendorUpiId }));
//       await refresh();
//       setMessage("Vendor UPI ID saved with the invoice.");
//     } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the UPI ID."); }
//   }

//   async function startUpiPayment(invoice: UploadedPdf, vendorName: string) {
//     const upiId = currentUpi(invoice).trim();
//     const amount = invoice.invoiceData?.amount;
//     if (!Number.isFinite(amount) || (amount ?? 0) <= 0 || !/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId)) return;
//     if (!window.confirm(`Review payment details\n\nVendor: ${vendorName}\nUPI ID: ${upiId}\nAmount: ${formatMoney(amount!)}\n\nContinue to a UPI app? Review the request there and enter your UPI PIN only in that app.`)) return;
//     const reference = `E360-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
//     try {
//       window.sessionStorage.setItem(PENDING_PAYMENT_ATTEMPT_KEY, JSON.stringify({ invoiceId: invoice.id, reference }));
//     } catch { /* The attempt still launches if browser storage is unavailable. */ }
//     // const params = new URLSearchParams({ pa: upiId, pn: vendorName, am: String(amount), cu: "INR", tn: `Invoice ${invoice.name}`, tr: reference });
//     // const params = new URLSearchParams({
//     //   pa: upiId,
//     //   pn: vendorName,
//     //   am: String(amount),
//     //   cu: "INR",
//     //   tn: `Invoice ${invoice.name}`,
//     //   tr: reference
//     // });
//     // const paymentIntentUrl = `upi://pay?${params.toString()}`;

// const params = {
//   pa: upiId.trim(),
//   pn: vendorName.trim(),
//   am: Number(amount).toFixed(2),
//   cu: "INR",
//   tn: "Invoice Payment",
//   tr: reference,
// };

// const query = Object.entries(params)
//   .map(
//     ([key, value]) =>
//       `${key}=${encodeURIComponent(value)}`
//   )
//   .join("&");

// const paymentIntentUrl = `upi://pay?${query}`;

// console.log("UPI Payment URL:", paymentIntentUrl);

//     const logAttempt = recordInvoicePaymentAttempt(invoice.id, upiId, amount!, reference, paymentIntentUrl);
//     setMessage(`Payment handoff requested. App trace reference: ${reference}. Returning from the payment app will not confirm payment.`);
//     window.location.href = paymentIntentUrl;
//     void logAttempt.then(() => refresh()).catch((cause) => {
//       setError(cause instanceof Error ? `Payment handoff was requested, but its trace could not be saved: ${cause.message}` : "Payment handoff was requested, but its trace could not be saved.");
//     });
//   }

//   const priorityLabels: Record<InvoicePriority, string> = {
//     "vendor-priority": "P1 · U K Packaging",
//     overdue: "Overdue",
//     "due-soon": "Due soon",
//     "high-amount": "High amount",
//     "needs-review": "Needs review",
//     upcoming: "Upcoming",
//     paid: "Paid",
//   };
//   const priorityClasses: Record<InvoicePriority, string> = {
//     "vendor-priority": "border-violet-200 bg-violet-50 text-violet-800",
//     overdue: "border-red-300 bg-red-100 text-red-900 ring-1 ring-red-200",
//     "due-soon": "border-orange-300 bg-orange-100 text-orange-950 ring-1 ring-orange-200",
//     "high-amount": "border-blue-300 bg-blue-100 text-blue-950 ring-1 ring-blue-200",
//     "needs-review": "border-amber-300 bg-amber-100 text-amber-950 ring-1 ring-amber-200",
//     upcoming: "border-slate-300 bg-slate-100 text-slate-900 ring-1 ring-slate-200",
//     paid: "border-emerald-300 bg-emerald-100 text-emerald-950 ring-1 ring-emerald-200",
//   };
//   return (
//     <div className="space-y-5">
//       <section className="card-surface overflow-hidden">
//         <div className="border-b border-border bg-gradient-to-r from-primary/[0.08] via-background to-secondary/50 px-5 py-5 sm:px-7 sm:py-6">
//           <div className="flex items-start gap-3">
//             <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
//               <FileScan className="size-5" />
//             </span>
//             <div>
//               <h2 className="text-lg font-semibold tracking-tight text-foreground">
//                 Invoice inbox
//               </h2>
//               <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
//                 Upload supplier invoices to extract payment details and organize them by priority.
//               </p>
//             </div>
//           </div>
//         </div>

//         <div className="p-5 sm:p-6 lg:p-7">
//           <div>
//             <input
//               ref={inputRef}
//               type="file"
//               accept="application/pdf,image/*,.pdf"
//               multiple
//               className="sr-only"
//               aria-label="Choose invoice PDFs or images"
//               onChange={(event) => void upload(event.target.files)}
//             />
//             <input
//               ref={cameraInputRef}
//               type="file"
//               accept="image/*"
//               capture="environment"
//               className="sr-only"
//               aria-label="Take a photo of a paper invoice"
//               onChange={(event) => void upload(event.target.files)}
//             />
//             <div className="group flex min-h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary/25 bg-primary/[0.025] px-5 py-7 text-center transition-colors hover:border-primary/50 hover:bg-primary/[0.05]">
//               <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-background text-primary shadow-sm transition-transform group-hover:-translate-y-0.5">
//                 <UploadCloud className="size-6" />
//               </span>
//               <span className="text-sm font-semibold text-foreground">
//                 {busy ? "Reading invoice files…" : "Choose invoice files"}
//               </span>
//               <span className="mt-1 text-sm text-muted-foreground">
//                 Select an invoice file or take a photo of a paper copy
//               </span>
//               <div className="mt-4 flex flex-wrap justify-center gap-2">
//                 <Button type="button" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
//                   <UploadCloud className="mr-1.5 size-4" />
//                   Browse files
//                 </Button>
//                 <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => cameraInputRef.current?.click()}>
//                   <Camera className="mr-1.5 size-4" />
//                   Take photo
//                 </Button>
//               </div>
//             </div>
//             {message ? (
//               <p role="status" className="mt-3 text-sm text-emerald-700">
//                 {message}
//               </p>
//             ) : null}
//             {error ? (
//               <p role="alert" className="mt-3 text-sm text-destructive">
//                 {error}
//               </p>
//             ) : null}
//             {ocrProgress ? (
//               <p role="status" className="mt-3 text-xs font-medium text-primary">
//                 {ocrProgress}
//               </p>
//             ) : null}
//           </div>
//         </div>
//       </section>

//       <section aria-labelledby="manual-upi-test-title" className="card-surface flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
//         <div>
//           <h2 id="manual-upi-test-title" className="text-sm font-semibold text-foreground">Manual UPI payment test</h2>
//           <p className="mt-1 text-xs text-muted-foreground">Test recipient: umangshrimali2001-2@okaxis · Amount: ₹3.00. Opens your installed UPI app; verify the details there before paying.</p>
//         </div>
//         <a
//           href="upi://pay?pa=umangshrimali2001-2@okaxis&pn=Receiver&am=3.00&cu=INR"
//           className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
//         >
//           Pay ₹3 test
//         </a>
//       </section>

//       <section aria-label="Invoice summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
//         <article className="card-surface flex items-center gap-3 px-4 py-3.5">
//           <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
//             <FileText className="size-5" />
//           </span>
//           <div className="min-w-0">
//             <p className="text-xs font-medium text-muted-foreground">Total invoices</p>
//             <p className="mt-0.5 text-xl font-semibold tracking-tight text-foreground">{invoices.length}</p>
//           </div>
//         </article>
//         <article className="card-surface flex items-center gap-3 px-4 py-3.5">
//           <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
//             <CircleAlert className="size-5" />
//           </span>
//           <div className="min-w-0">
//             <p className="text-xs font-medium text-muted-foreground">Overdue invoices</p>
//             <p className="mt-0.5 text-xl font-semibold tracking-tight text-rose-600">{invoiceSummary.overdueCount}</p>
//           </div>
//         </article>
//         <article className="card-surface flex items-center gap-3 px-4 py-3.5">
//           <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
//             <CircleCheck className="size-5" />
//           </span>
//           <div className="min-w-0">
//             <p className="text-xs font-medium text-muted-foreground">Paid amount</p>
//             <p className="mt-0.5 truncate text-xl font-semibold tracking-tight text-emerald-700">{formatMoney(invoiceSummary.totalPaid)}</p>
//           </div>
//         </article>
//         <article className="card-surface flex items-center gap-3 px-4 py-3.5">
//           <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
//             <Wallet className="size-5" />
//           </span>
//           <div className="min-w-0">
//             <p className="text-xs font-medium text-muted-foreground">Unpaid amount</p>
//             <p className="mt-0.5 truncate text-xl font-semibold tracking-tight text-cyan-700">{formatMoney(invoiceSummary.totalUnpaid)}</p>
//           </div>
//         </article>
//       </section>

//       <section className="card-surface overflow-hidden">
//         <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
//           <div>
//             <h2 className="text-base font-semibold text-foreground">Invoice priority list</h2>
//             <p className="mt-1 text-xs text-muted-foreground">
//               Priority: U K Packaging first, then due date, high amount, review, upcoming, and paid
//               · {prioritizedInvoices.length} of {invoices.length} files
//             </p>
//           </div>
//           <div className="flex flex-wrap items-end gap-3">
//             <label className="text-xs text-muted-foreground">
//               Invoice status
//               <select
//                 aria-label="Filter invoices by status"
//                 className="mt-1 block min-w-36 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
//                 value={statusFilter}
//                 onChange={(event) => setStatusFilter(event.target.value as InvoicePriority | "all")}
//               >
//                 <option value="all">All statuses</option>
//                 {Object.entries(priorityLabels).map(([value, label]) => (
//                   <option key={value} value={value}>{label}</option>
//                 ))}
//               </select>
//             </label>
//             <Button type="button" variant="outline" onClick={() => void refresh()}>
//               Refresh
//             </Button>
//           </div>
//         </div>
//         {loading ? (
//           <BrandLoader message="Loading invoice files…" />
//         ) : invoices.length === 0 ? (
//           <div className="px-5 py-10 text-center">
//             <FileText className="mx-auto size-8 text-muted-foreground/60" />
//             <p className="mt-3 text-sm font-medium text-foreground">No invoices uploaded yet</p>
//             <p className="mt-1 text-sm text-muted-foreground">
//               Choose a PDF or image above to add the first invoice.
//             </p>
//           </div>
//         ) : prioritizedInvoices.length === 0 ? (
//           <div className="px-5 py-10 text-center">
//             <p className="text-sm font-medium text-foreground">No invoices with this status</p>
//             <p className="mt-1 text-sm text-muted-foreground">Choose another status to see matching invoices.</p>
//           </div>
//         ) : (
//           <ul className="divide-y divide-border">
//             {prioritizedInvoices.map((invoice) => {
//               const image = invoice.type.startsWith("image/");
//               const Icon = image ? FileImage : FileText;
//               const priority = getInvoicePriority(invoice.invoiceData, amountThreshold);
//               const compactVendor = invoice.invoiceData?.vendorName?.replace(/[^A-Za-z]/g, "").toLowerCase();
//               const vendorName = ["originalforrecipient", "invoiceoriginalforrecipient", "invoiceoriginalfordisupplier"].includes(compactVendor ?? "")
//                 ? null
//                 : invoice.invoiceData?.vendorName;
//               const hasPaymentDetails = Boolean(
//                 vendorName || invoice.invoiceData?.vendorGstin || invoice.invoiceData?.bankName ||
//                 invoice.invoiceData?.accountHolder || invoice.invoiceData?.bankAccountNumber || invoice.invoiceData?.ifsc ||
//                 invoice.invoiceData?.contactEmail,
//               );
//               return (
//                 <li key={invoice.id} className="px-5 py-4">
//                   <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-5">
//                     <div className="flex min-w-0 items-center gap-3">
//                       <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
//                         {invoice.invoiceData?.logoDataUrl ? (
//                           <img
//                             src={invoice.invoiceData.logoDataUrl}
//                             alt={`${vendorName ?? "Invoice"} logo`}
//                             className="size-10 rounded-lg bg-white object-contain p-1"
//                           />
//                         ) : vendorName ? (
//                           <span
//                             title={`${vendorName} wordmark from invoice`}
//                             className="flex size-10 items-center justify-center overflow-hidden rounded-lg bg-white px-0.5 text-center text-[7px] font-bold leading-tight tracking-tight text-slate-800"
//                           >
//                             {vendorName}
//                           </span>
//                         ) : (
//                           <Icon className="size-5" />
//                         )}
//                       </span>
//                       <div className="min-w-0 flex-1">
//                         <div className="flex flex-wrap items-center gap-2">
//                           <p
//                             className="break-words text-sm font-semibold leading-5 text-foreground"
//                             title={invoice.name}
//                           >
//                             {invoice.name}
//                           </p>
//                           <span className={`rounded-full border px-3 py-1 text-xs font-bold shadow-sm ${priorityClasses[priority]}`}>
//                             {priorityLabels[priority]}
//                           </span>
//                         </div>
//                         <div className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium ${invoiceDetailTone(priority)}`}>
//                           <span>
//                             Due date:{" "}
//                             <span>
//                               {invoice.invoiceData?.dueDate
//                                 ? new Date(
//                                   `${invoice.invoiceData.dueDate}T00:00:00`,
//                                 ).toLocaleDateString("en-IN")
//                                 : "Not found"}
//                             </span>
//                           </span>
//                           <span>
//                             Invoice date:{" "}
//                             <span>
//                               {invoice.invoiceData?.invoiceDate
//                                 ? new Date(
//                                   `${invoice.invoiceData.invoiceDate}T00:00:00`,
//                                 ).toLocaleDateString("en-IN")
//                                 : "Not found"}
//                             </span>
//                           </span>
//                           <span>
//                             Amount:{" "}
//                             <span className="font-semibold">
//                               {invoice.invoiceData?.amount !== null &&
//                                 invoice.invoiceData?.amount !== undefined
//                                 ? formatMoney(invoice.invoiceData.amount)
//                                 : "Not found"}
//                             </span>
//                           </span>
//                           <span>
//                             File: {formatSize(invoice.size)}
//                           </span>
//                           <span>
//                             Uploaded: {formatDate(invoice.uploadedAt)}
//                           </span>
//                         </div>
//                         {vendorName ? (
//                           <p className="mt-1.5 text-xs font-medium text-foreground/80">
//                             Vendor:{" "}
//                             <span className="font-semibold">{vendorName}</span>
//                           </p>
//                         ) : null}
//                       </div>
//                     </div>
//                     <div className="flex flex-wrap items-center gap-2 sm:justify-end">
//                       <Button
//                         type="button"
//                         variant="outline"
//                         size="sm"
//                         onClick={() => openFile(invoice)}
//                         aria-label={`Open ${invoice.name}`}
//                       >
//                         <ExternalLink className="size-4" />
//                       </Button>
//                       <Button
//                         type="button"
//                         variant="outline"
//                         size="sm"
//                         onClick={() => openFile(invoice, true)}
//                         aria-label={`Download ${invoice.name}`}
//                       >
//                         <Download className="size-4" />
//                       </Button>
//                       <Button
//                         type="button"
//                         variant="outline"
//                         size="sm"
//                         onClick={() => void remove(invoice.id)}
//                         aria-label={`Delete ${invoice.name}`}
//                       >
//                         <Trash2 className="size-4" />
//                       </Button>
//                       <Button
//                         type="button"
//                         variant="outline"
//                         size="sm"
//                         disabled={busy}
//                         onClick={() => void retryReading(invoice)}
//                         aria-label={`Re-read invoice details and email for ${invoice.name}`}
//                         title="Re-read invoice details"
//                       >
//                         <RotateCcw className="size-4" />
//                         <span className="sr-only">Re-read invoice details and email</span>
//                       </Button>
//                     </div>
//                   </div>
//                   <div className="mt-3 rounded-xl border border-border bg-background/80 px-3 py-3 sm:px-4">
//                     <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
//                       Vendor and payment details
//                     </p>
//                     <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-7">
//                       {[
//                         ["Vendor", vendorName],
//                         ["Email for notification", invoice.invoiceData?.contactEmail || "Not found"],
//                         ["GSTIN", invoice.invoiceData?.vendorGstin],
//                         ["Bank", invoice.invoiceData?.bankName],
//                         ["Account holder", invoice.invoiceData?.accountHolder],
//                         ["Account number", invoice.invoiceData?.bankAccountNumber],
//                         ["IFSC", invoice.invoiceData?.ifsc],
//                       ]
//                         .filter(([, value]) => Boolean(value))
//                         .map(([label, value]) => (
//                           <div key={label} className="min-w-0">
//                             <dt className="text-[11px] text-muted-foreground">{label}</dt>
//                             <dd className="mt-0.5 break-words text-xs font-medium text-foreground">
//                               {value}
//                             </dd>
//                           </div>
//                         ))}
//                       {!hasPaymentDetails ? (
//                         <p className="col-span-full text-xs text-muted-foreground">
//                           Vendor and payment details have not been extracted yet.
//                         </p>
//                       ) : null}
//                     </dl>
//                   </div>
//                   <div className="mt-3 rounded-xl border border-border bg-background/80 px-3 py-3 sm:px-4">
//                     <p className="text-sm font-semibold text-foreground">Manual vendor payment</p>
//                     <p className="mt-1 text-xs text-muted-foreground">Invoice amount: {invoice.invoiceData?.amount && invoice.invoiceData.amount > 0 ? formatMoney(invoice.invoiceData.amount) : "Not available"}. No payment provider or transfer verification is connected.</p>
//                     <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start">
//                       <div>
//                         <label className="block text-xs font-medium text-foreground">Vendor UPI ID
//                           <input value={currentUpi(invoice)} onChange={(event) => setUpiDrafts((drafts) => ({ ...drafts, [invoice.id]: event.target.value }))} onBlur={() => void saveUpi(invoice)} placeholder="vendor@bank" autoComplete="off" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
//                         </label>
//                         <div className="mt-3 flex flex-wrap gap-2">
//                           <Button type="button" size="sm" disabled={invoice.invoiceData?.paid || !(Number.isFinite(invoice.invoiceData?.amount) && (invoice.invoiceData?.amount ?? 0) > 0) || !/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(currentUpi(invoice).trim())} onClick={() => void startUpiPayment(invoice, vendorName ?? "Vendor")}>Pay now</Button>
//                         </div>
//                       </div>
//                       <UpiPaymentQr
//                         upiId={currentUpi(invoice)}
//                         payeeName={vendorName ?? "Vendor"}
//                         amount={invoice.invoiceData?.amount ?? 0}
//                       />
//                     </div>
//                   </div>
//                 </li>
//               );
//             })}
//           </ul>
//         )}
//       </section>
//     </div>
//   );
// }
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Download,
  CircleAlert,
  CircleCheck,
  Camera,
  ExternalLink,
  FileImage,
  FileScan,
  FileText,
  Wallet,
  RotateCcw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteUploadedPdf,
  getUploadedPdf,
  listInvoices,
  saveInvoices,
  saveVendorUpiId,
  markPaymentAttemptReturned,
  recordInvoicePaymentAttempt,
  updateInvoiceExtraction,
  type UploadedPdf,
} from "@/lib/dashboard/uploaded-pdfs";
import {
  getInvoicePriority,
  priorityOrder,
  type InvoicePriority,
} from "@/lib/dashboard/invoice-ocr";
import { BrandLoader } from "./BrandLoader";

const MAX_INVOICE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;
const HIGH_AMOUNT_THRESHOLD_KEY = "invoice-high-amount-threshold";
const DEFAULT_HIGH_AMOUNT_THRESHOLD = 10_000;
const PENDING_PAYMENT_ATTEMPT_KEY = "invoice-pending-payment-attempt";

function UpiPaymentQr({ upiId, payeeName, amount }: { upiId: string; payeeName: string; amount: number }) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const validUpiId = /^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId.trim());
  const transactionReference = useMemo(
    () => `E360-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    [amount, upiId],
  );
  const paymentUrl = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiId.trim(),
      pn: payeeName.trim() || "Vendor",
      tr: transactionReference,
      am: amount.toFixed(2),
      cu: "INR",
      tn: "Invoice Payment",
    });
    return `upi://pay?${params.toString()}`;
  }, [amount, payeeName, transactionReference, upiId]);
  const googlePayUrl = paymentUrl.replace("upi://pay?", "gpay://upi/pay?");

  function tracePaymentLink(action: "google-pay" | "another-upi-app", deepLink: string) {
    console.info("[Invoice payment trace]", {
      action,
      payeeUpiId: upiId.trim(),
      amount: amount.toFixed(2),
      deepLink,
      createdAt: new Date().toISOString(),
    });
  }

  useEffect(() => {
    let active = true;
    setQrDataUrl("");
    if (validUpiId && amount > 0) {
      void QRCode.toDataURL(paymentUrl, { width: 196, margin: 2, errorCorrectionLevel: "M" })
        .then((dataUrl) => { if (active) setQrDataUrl(dataUrl); })
        .catch(() => { if (active) setQrDataUrl(""); });
    }
    return () => { active = false; };
  }, [amount, paymentUrl, validUpiId]);

  return (
    <aside className="flex flex-col items-center rounded-xl border border-border bg-card p-4 text-center shadow-sm">
      {qrDataUrl ? (
        <>
          <p className="mb-3 text-xs font-semibold text-foreground">Scan to pay {formatMoney(amount)}</p>
          <a href={googlePayUrl} onClick={() => tracePaymentLink("google-pay", googlePayUrl)} aria-label={`Open Google Pay to pay ${upiId} ₹${amount.toFixed(2)}`} title="Open in Google Pay" className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
            <img src={qrDataUrl} alt={`UPI payment QR for ${upiId}, ₹${amount.toFixed(2)}`} className="size-48 max-w-full" />
          </a>
          <p className="mt-2 max-w-48 break-all text-[11px] text-muted-foreground">Pay to {upiId}</p>
          <a href={googlePayUrl} onClick={() => tracePaymentLink("google-pay", googlePayUrl)} className="mt-3 inline-flex min-h-9 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90">Open Google Pay</a>
          <a href={paymentUrl} onClick={() => tracePaymentLink("another-upi-app", paymentUrl)} className="mt-2 text-xs font-medium text-primary underline underline-offset-2">Choose another UPI app</a>
          <details className="mt-2 max-w-full text-left text-[11px] text-muted-foreground">
            <summary className="cursor-pointer">Payment deep links</summary>
            <p className="mt-1 break-all">UPI: {paymentUrl}</p>
            <p className="mt-1 break-all">Google Pay: {googlePayUrl}</p>
          </details>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">Enter a valid vendor UPI ID to generate its payment QR.</p>
      )}
    </aside>
  );
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

async function compressInvoicePhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= MAX_IMAGE_UPLOAD_BYTES) return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`Could not prepare ${file.name} for upload. Please retake the photo or choose a JPEG/PNG image.`);
  }

  try {
    const qualities = [0.86, 0.78, 0.7, 0.62];
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const maxDimension = 2200 * Math.pow(0.84, attempt);
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Photo compression is not supported by this browser.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of qualities) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && blob.size <= MAX_IMAGE_UPLOAD_BYTES) {
          const baseName = file.name.replace(/\.[^.]+$/, "") || "invoice-photo";
          return new File([blob], `${baseName}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
        }
      }
    }
  } finally {
    bitmap.close();
  }

  throw new Error(`Could not compress ${file.name} enough to upload. Please retake it at a lower resolution.`);
}

function invoiceDetailTone(priority: InvoicePriority) {
  const tones: Record<InvoicePriority, string> = {
    "vendor-priority": "text-violet-700",
    overdue: "text-red-700",
    "due-soon": "text-orange-700",
    "high-amount": "text-blue-700",
    "needs-review": "text-amber-700",
    upcoming: "text-slate-600",
    paid: "text-emerald-700",
  };
  return tones[priority];
}

export function InvoiceCenter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [invoices, setInvoices] = useState<UploadedPdf[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [amountThreshold, setAmountThreshold] = useState(DEFAULT_HIGH_AMOUNT_THRESHOLD);
  const [statusFilter, setStatusFilter] = useState<InvoicePriority | "all">("all");
  const [upiDrafts, setUpiDrafts] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    try {
      setInvoices(await listInvoices());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedThreshold = Number(window.localStorage.getItem(HIGH_AMOUNT_THRESHOLD_KEY));
    if (Number.isFinite(savedThreshold) && savedThreshold > 0) setAmountThreshold(savedThreshold);
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const notePaymentAppReturn = () => {
      if (document.visibilityState !== "visible") return;
      let pending: { invoiceId?: unknown; reference?: unknown } | undefined;
      try {
        const value = window.sessionStorage.getItem(PENDING_PAYMENT_ATTEMPT_KEY);
        if (!value) return;
        pending = JSON.parse(value) as { invoiceId?: unknown; reference?: unknown };
        window.sessionStorage.removeItem(PENDING_PAYMENT_ATTEMPT_KEY);
      } catch {
        try { window.sessionStorage.removeItem(PENDING_PAYMENT_ATTEMPT_KEY); } catch { /* Storage may be disabled. */ }
        return;
      }
      if (typeof pending.invoiceId !== "string" || typeof pending.reference !== "string") return;
      const invoiceId = pending.invoiceId;
      const reference = pending.reference;
      void markPaymentAttemptReturned(invoiceId, reference)
        .then(async () => {
          await refresh();
          setMessage(`Returned from the payment app. The payment result is not verified here. Trace reference: ${reference}`);
        })
        .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not update the payment trace."));
    };
    document.addEventListener("visibilitychange", notePaymentAppReturn);
    window.addEventListener("pageshow", notePaymentAppReturn);
    return () => {
      document.removeEventListener("visibilitychange", notePaymentAppReturn);
      window.removeEventListener("pageshow", notePaymentAppReturn);
    };
  }, [refresh]);

  const prioritizedInvoices = useMemo(
    () =>
      invoices
        .filter(
          (invoice) =>
            statusFilter === "all" ||
            getInvoicePriority(invoice.invoiceData, amountThreshold) === statusFilter,
        )
        .sort((left, right) => {
          const leftPriority = getInvoicePriority(left.invoiceData, amountThreshold);
          const rightPriority = getInvoicePriority(right.invoiceData, amountThreshold);
          const priorityDifference = priorityOrder(leftPriority) - priorityOrder(rightPriority);
          if (priorityDifference !== 0) return priorityDifference;
          if (left.invoiceData?.dueDate && right.invoiceData?.dueDate) {
            const dueDateDifference = left.invoiceData.dueDate.localeCompare(
              right.invoiceData.dueDate,
            );
            if (dueDateDifference !== 0) return dueDateDifference;
          }
          if (leftPriority === "high-amount")
            return (right.invoiceData?.amount ?? 0) - (left.invoiceData?.amount ?? 0);
          if (left.invoiceData?.invoiceDate && right.invoiceData?.invoiceDate) {
            const invoiceDateDifference = left.invoiceData.invoiceDate.localeCompare(
              right.invoiceData.invoiceDate,
            );
            if (invoiceDateDifference !== 0) return invoiceDateDifference;
          }
          return right.uploadedAt.localeCompare(left.uploadedAt);
        }),
    [invoices, amountThreshold, statusFilter],
  );
  const invoiceSummary = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const totalPaid = invoices.reduce(
      (total, invoice) => total + (invoice.invoiceData?.paid ? invoice.invoiceData.amount ?? 0 : 0),
      0,
    );
    const totalUnpaid = invoices.reduce(
      (total, invoice) => total + (!invoice.invoiceData?.paid ? invoice.invoiceData?.amount ?? 0 : 0),
      0,
    );
    const overdueCount = invoices.filter((invoice) => {
      const data = invoice.invoiceData;
      if (data?.paid || !data?.dueDate || data.extraction !== "complete") return false;
      const [year, month, day] = data.dueDate.split("-").map(Number);
      return new Date(year, month - 1, day) < today;
    }).length;
    return { totalPaid, totalUnpaid, overdueCount };
  }, [invoices]);

  async function upload(selected: FileList | null) {
    const files = Array.from(selected ?? []);
    if (!files.length) return;
    setError("");
    setMessage("");

    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      const isImage = file.type.startsWith("image/");
      if ((!isPdf && !isImage) || file.size > MAX_INVOICE_BYTES) {
        rejected.push(file.name);
        continue;
      }
      if (isPdf && !(await file.slice(0, 5).text()).startsWith("%PDF-")) {
        rejected.push(file.name);
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length) {
      setBusy(true);
      try {
        const prepared: File[] = [];
        for (const file of accepted) {
          setOcrProgress(file.type.startsWith("image/") && file.size > MAX_IMAGE_UPLOAD_BYTES ? `Compressing ${file.name} for upload…` : `Preparing ${file.name} for upload…`);
          prepared.push(await compressInvoicePhoto(file));
        }
        const emailSummary = await saveInvoices(prepared, (name) => setOcrProgress(`Reading ${name} on the server…`));
        await refresh();
        setMessage(`${accepted.length} invoice file${accepted.length === 1 ? "" : "s"} uploaded. Email: ${emailSummary.sent} sent, ${emailSummary.skipped} skipped, ${emailSummary.failed} failed. Check the priority list for any that need review.`);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not save the selected invoices.");
      } finally {
        setBusy(false);
        setOcrProgress("");
      }
    }
    if (rejected.length)
      setError(
        `Unsupported or invalid file${rejected.length === 1 ? "" : "s"}: ${rejected.join(", ")}`,
      );
    if (inputRef.current) inputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }

  async function openFile(invoice: UploadedPdf, download = false) {
    if (!download) {
      window.location.assign(`/api/invoices?file=${encodeURIComponent(invoice.id)}`);
      return;
    }
    try {
      const file = await getUploadedPdf(invoice.id);
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = invoice.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this invoice.");
    }
  }

  async function retryReading(invoice: UploadedPdf) {
    setBusy(true);
    setError("");
    setMessage("");
    setOcrProgress(`Retrying ${invoice.name}…`);
    try {
      await updateInvoiceExtraction(invoice.id);
      await refresh();
      setMessage("Invoice reading finished. Check the updated details and review status.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read this invoice.");
    } finally {
      setBusy(false);
      setOcrProgress("");
    }
  }

  async function remove(id: string) {
    try {
      await deleteUploadedPdf(id);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this invoice.");
    }
  }

  function currentUpi(invoice: UploadedPdf) {
    return upiDrafts[invoice.id] ?? invoice.invoiceData?.vendorUpiId ?? "";
  }

  async function saveUpi(invoice: UploadedPdf) {
    const vendorUpiId = currentUpi(invoice).trim();
    if (vendorUpiId && !/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(vendorUpiId)) {
      setError("Enter a valid UPI ID, such as vendor@bank.");
      return;
    }
    try {
      await saveVendorUpiId(invoice.id, vendorUpiId);
      setUpiDrafts((drafts) => ({ ...drafts, [invoice.id]: vendorUpiId }));
      await refresh();
      setMessage("Vendor UPI ID saved with the invoice.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the UPI ID."); }
  }

  async function startUpiPayment(invoice: UploadedPdf, vendorName: string) {
    const upiId = currentUpi(invoice).trim();
    const amount = invoice.invoiceData?.amount;
    if (!Number.isFinite(amount) || (amount ?? 0) <= 0 || !/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId)) return;
    if (!window.confirm(`Review payment details\n\nVendor: ${vendorName}\nUPI ID: ${upiId}\nAmount: ${formatMoney(amount!)}\n\nContinue to a UPI app? Review the request there and enter your UPI PIN only in that app.`)) return;
    const reference = `E360-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    try {
      window.sessionStorage.setItem(PENDING_PAYMENT_ATTEMPT_KEY, JSON.stringify({ invoiceId: invoice.id, reference }));
    } catch { /* The attempt still launches if browser storage is unavailable. */ }
    // const params = new URLSearchParams({ pa: upiId, pn: vendorName, am: String(amount), cu: "INR", tn: `Invoice ${invoice.name}`, tr: reference });
    // const params = new URLSearchParams({
    //   pa: upiId,
    //   pn: vendorName,
    //   am: String(amount),
    //   cu: "INR",
    //   tn: `Invoice ${invoice.name}`,
    //   tr: reference
    // });
    // const paymentIntentUrl = `upi://pay?${params.toString()}`;

const params = {
  pa: upiId.trim(),
  pn: vendorName.trim(),
  am: Number(amount).toFixed(2),
  cu: "INR",
  tn: "Invoice Payment",
  tr: reference,
};

const query = Object.entries(params)
  .map(
    ([key, value]) =>
      `${key}=${encodeURIComponent(value)}`
  )
  .join("&");

const paymentIntentUrl = `upi://pay?${query}`;

console.info("[Invoice payment trace]", {
  action: "pay-now",
  invoiceId: invoice.id,
  reference,
  payeeUpiId: upiId,
  amount: Number(amount).toFixed(2),
  deepLink: paymentIntentUrl,
  createdAt: new Date().toISOString(),
});

    const logAttempt = recordInvoicePaymentAttempt(invoice.id, upiId, amount!, reference, paymentIntentUrl);
    setMessage(`Payment handoff requested. App trace reference: ${reference}. Returning from the payment app will not confirm payment.`);
    window.location.href = paymentIntentUrl;
    void logAttempt.then(() => refresh()).catch((cause) => {
      setError(cause instanceof Error ? `Payment handoff was requested, but its trace could not be saved: ${cause.message}` : "Payment handoff was requested, but its trace could not be saved.");
    });
  }

  function startUpiPaymentTest(invoice: UploadedPdf, vendorName: string) {
    const upiId = currentUpi(invoice).trim();
    if (!/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId)) return;

    const paymentIntentUrl =
      `upi://pay?pa=${encodeURIComponent(upiId)}` +
      `&pn=${encodeURIComponent(vendorName)}` +
      `&cu=INR`;

    console.info("[Invoice payment trace]", {
      action: "test-upi-id",
      invoiceId: invoice.id,
      payeeUpiId: upiId,
      deepLink: paymentIntentUrl,
      createdAt: new Date().toISOString(),
    });
    window.location.href = paymentIntentUrl;
  }

  const priorityLabels: Record<InvoicePriority, string> = {
    "vendor-priority": "P1 · U K Packaging",
    overdue: "Overdue",
    "due-soon": "Due soon",
    "high-amount": "High amount",
    "needs-review": "Needs review",
    upcoming: "Upcoming",
    paid: "Paid",
  };
  const priorityClasses: Record<InvoicePriority, string> = {
    "vendor-priority": "border-violet-200 bg-violet-50 text-violet-800",
    overdue: "border-red-300 bg-red-100 text-red-900 ring-1 ring-red-200",
    "due-soon": "border-orange-300 bg-orange-100 text-orange-950 ring-1 ring-orange-200",
    "high-amount": "border-blue-300 bg-blue-100 text-blue-950 ring-1 ring-blue-200",
    "needs-review": "border-amber-300 bg-amber-100 text-amber-950 ring-1 ring-amber-200",
    upcoming: "border-slate-300 bg-slate-100 text-slate-900 ring-1 ring-slate-200",
    paid: "border-emerald-300 bg-emerald-100 text-emerald-950 ring-1 ring-emerald-200",
  };
  return (
    <div className="space-y-5">
      <section className="card-surface overflow-hidden">
        <div className="border-b border-border bg-gradient-to-r from-primary/[0.08] via-background to-secondary/50 px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <FileScan className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Invoice inbox
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                Upload supplier invoices to extract payment details and organize them by priority.
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 lg:p-7">
          <div>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,image/*,.pdf"
              multiple
              className="sr-only"
              aria-label="Choose invoice PDFs or images"
              onChange={(event) => void upload(event.target.files)}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              aria-label="Take a photo of a paper invoice"
              onChange={(event) => void upload(event.target.files)}
            />
            <div className="group flex min-h-48 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary/25 bg-primary/[0.025] px-5 py-7 text-center transition-colors hover:border-primary/50 hover:bg-primary/[0.05]">
              <span className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-background text-primary shadow-sm transition-transform group-hover:-translate-y-0.5">
                <UploadCloud className="size-6" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                {busy ? "Reading invoice files…" : "Choose invoice files"}
              </span>
              <span className="mt-1 text-sm text-muted-foreground">
                Select an invoice file or take a photo of a paper copy
              </span>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
                  <UploadCloud className="mr-1.5 size-4" />
                  Browse files
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => cameraInputRef.current?.click()}>
                  <Camera className="mr-1.5 size-4" />
                  Take photo
                </Button>
              </div>
            </div>
            {message ? (
              <p role="status" className="mt-3 text-sm text-emerald-700">
                {message}
              </p>
            ) : null}
            {error ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {ocrProgress ? (
              <p role="status" className="mt-3 text-xs font-medium text-primary">
                {ocrProgress}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section aria-labelledby="manual-upi-test-title" className="card-surface flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="manual-upi-test-title" className="text-sm font-semibold text-foreground">Manual UPI payment test</h2>
          <p className="mt-1 text-xs text-muted-foreground">Test recipient: umangshrimali2001-2@okaxis · Amount: ₹3.00. Opens your installed UPI app; verify the details there before paying.</p>
        </div>
        <a
          href="upi://pay?pa=umangshrimali2001-2@okaxis&pn=Receiver&am=3.00&cu=INR"
          className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          Pay ₹3 test
        </a>
      </section>

      <section aria-label="Invoice summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="card-surface flex items-center gap-3 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Total invoices</p>
            <p className="mt-0.5 text-xl font-semibold tracking-tight text-foreground">{invoices.length}</p>
          </div>
        </article>
        <article className="card-surface flex items-center gap-3 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <CircleAlert className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Overdue invoices</p>
            <p className="mt-0.5 text-xl font-semibold tracking-tight text-rose-600">{invoiceSummary.overdueCount}</p>
          </div>
        </article>
        <article className="card-surface flex items-center gap-3 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CircleCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Paid amount</p>
            <p className="mt-0.5 truncate text-xl font-semibold tracking-tight text-emerald-700">{formatMoney(invoiceSummary.totalPaid)}</p>
          </div>
        </article>
        <article className="card-surface flex items-center gap-3 px-4 py-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
            <Wallet className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Unpaid amount</p>
            <p className="mt-0.5 truncate text-xl font-semibold tracking-tight text-cyan-700">{formatMoney(invoiceSummary.totalUnpaid)}</p>
          </div>
        </article>
      </section>

      <section className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Invoice priority list</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Priority: U K Packaging first, then due date, high amount, review, upcoming, and paid
              · {prioritizedInvoices.length} of {invoices.length} files
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted-foreground">
              Invoice status
              <select
                aria-label="Filter invoices by status"
                className="mt-1 block min-w-36 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as InvoicePriority | "all")}
              >
                <option value="all">All statuses</option>
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <Button type="button" variant="outline" onClick={() => void refresh()}>
              Refresh
            </Button>
          </div>
        </div>
        {loading ? (
          <BrandLoader message="Loading invoice files…" />
        ) : invoices.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <FileText className="mx-auto size-8 text-muted-foreground/60" />
            <p className="mt-3 text-sm font-medium text-foreground">No invoices uploaded yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a PDF or image above to add the first invoice.
            </p>
          </div>
        ) : prioritizedInvoices.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-foreground">No invoices with this status</p>
            <p className="mt-1 text-sm text-muted-foreground">Choose another status to see matching invoices.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {prioritizedInvoices.map((invoice) => {
              const image = invoice.type.startsWith("image/");
              const Icon = image ? FileImage : FileText;
              const priority = getInvoicePriority(invoice.invoiceData, amountThreshold);
              const compactVendor = invoice.invoiceData?.vendorName?.replace(/[^A-Za-z]/g, "").toLowerCase();
              const vendorName = ["originalforrecipient", "invoiceoriginalforrecipient", "invoiceoriginalfordisupplier"].includes(compactVendor ?? "")
                ? null
                : invoice.invoiceData?.vendorName;
              const hasPaymentDetails = Boolean(
                vendorName || invoice.invoiceData?.vendorGstin || invoice.invoiceData?.bankName ||
                invoice.invoiceData?.accountHolder || invoice.invoiceData?.bankAccountNumber || invoice.invoiceData?.ifsc ||
                invoice.invoiceData?.contactEmail,
              );
              return (
                <li key={invoice.id} className="px-5 py-4">
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                        {invoice.invoiceData?.logoDataUrl ? (
                          <img
                            src={invoice.invoiceData.logoDataUrl}
                            alt={`${vendorName ?? "Invoice"} logo`}
                            className="size-10 rounded-lg bg-white object-contain p-1"
                          />
                        ) : vendorName ? (
                          <span
                            title={`${vendorName} wordmark from invoice`}
                            className="flex size-10 items-center justify-center overflow-hidden rounded-lg bg-white px-0.5 text-center text-[7px] font-bold leading-tight tracking-tight text-slate-800"
                          >
                            {vendorName}
                          </span>
                        ) : (
                          <Icon className="size-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className="break-words text-sm font-semibold leading-5 text-foreground"
                            title={invoice.name}
                          >
                            {invoice.name}
                          </p>
                          <span className={`rounded-full border px-3 py-1 text-xs font-bold shadow-sm ${priorityClasses[priority]}`}>
                            {priorityLabels[priority]}
                          </span>
                        </div>
                        <div className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium ${invoiceDetailTone(priority)}`}>
                          <span>
                            Due date:{" "}
                            <span>
                              {invoice.invoiceData?.dueDate
                                ? new Date(
                                  `${invoice.invoiceData.dueDate}T00:00:00`,
                                ).toLocaleDateString("en-IN")
                                : "Not found"}
                            </span>
                          </span>
                          <span>
                            Invoice date:{" "}
                            <span>
                              {invoice.invoiceData?.invoiceDate
                                ? new Date(
                                  `${invoice.invoiceData.invoiceDate}T00:00:00`,
                                ).toLocaleDateString("en-IN")
                                : "Not found"}
                            </span>
                          </span>
                          <span>
                            Amount:{" "}
                            <span className="font-semibold">
                              {invoice.invoiceData?.amount !== null &&
                                invoice.invoiceData?.amount !== undefined
                                ? formatMoney(invoice.invoiceData.amount)
                                : "Not found"}
                            </span>
                          </span>
                          <span>
                            File: {formatSize(invoice.size)}
                          </span>
                          <span>
                            Uploaded: {formatDate(invoice.uploadedAt)}
                          </span>
                        </div>
                        {vendorName ? (
                          <p className="mt-1.5 text-xs font-medium text-foreground/80">
                            Vendor:{" "}
                            <span className="font-semibold">{vendorName}</span>
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openFile(invoice)}
                        aria-label={`Open ${invoice.name}`}
                      >
                        <ExternalLink className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openFile(invoice, true)}
                        aria-label={`Download ${invoice.name}`}
                      >
                        <Download className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void remove(invoice.id)}
                        aria-label={`Delete ${invoice.name}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => void retryReading(invoice)}
                        aria-label={`Re-read invoice details and email for ${invoice.name}`}
                        title="Re-read invoice details"
                      >
                        <RotateCcw className="size-4" />
                        <span className="sr-only">Re-read invoice details and email</span>
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 rounded-xl border border-border bg-background/80 px-3 py-3 sm:px-4">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Vendor and payment details
                    </p>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-7">
                      {[
                        ["Vendor", vendorName],
                        ["Email for notification", invoice.invoiceData?.contactEmail || "Not found"],
                        ["GSTIN", invoice.invoiceData?.vendorGstin],
                        ["Bank", invoice.invoiceData?.bankName],
                        ["Account holder", invoice.invoiceData?.accountHolder],
                        ["Account number", invoice.invoiceData?.bankAccountNumber],
                        ["IFSC", invoice.invoiceData?.ifsc],
                      ]
                        .filter(([, value]) => Boolean(value))
                        .map(([label, value]) => (
                          <div key={label} className="min-w-0">
                            <dt className="text-[11px] text-muted-foreground">{label}</dt>
                            <dd className="mt-0.5 break-words text-xs font-medium text-foreground">
                              {value}
                            </dd>
                          </div>
                        ))}
                      {!hasPaymentDetails ? (
                        <p className="col-span-full text-xs text-muted-foreground">
                          Vendor and payment details have not been extracted yet.
                        </p>
                      ) : null}
                    </dl>
                  </div>
                  <div className="mt-3 rounded-xl border border-border bg-background/80 px-3 py-3 sm:px-4">
                    <p className="text-sm font-semibold text-foreground">Manual vendor payment</p>
                    <p className="mt-1 text-xs text-muted-foreground">Invoice amount: {invoice.invoiceData?.amount && invoice.invoiceData.amount > 0 ? formatMoney(invoice.invoiceData.amount) : "Not available"}. No payment provider or transfer verification is connected.</p>
                    <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start">
                      <div>
                        <label className="block text-xs font-medium text-foreground">Vendor UPI ID
                          <input value={currentUpi(invoice)} onChange={(event) => setUpiDrafts((drafts) => ({ ...drafts, [invoice.id]: event.target.value }))} onBlur={() => void saveUpi(invoice)} placeholder="vendor@bank" autoComplete="off" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
                        </label>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button type="button" size="sm" disabled={invoice.invoiceData?.paid || !(Number.isFinite(invoice.invoiceData?.amount) && (invoice.invoiceData?.amount ?? 0) > 0) || !/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(currentUpi(invoice).trim())} onClick={() => void startUpiPayment(invoice, vendorName ?? "Vendor")}>Pay now</Button>
                          <Button type="button" size="sm" variant="outline" disabled={!/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(currentUpi(invoice).trim())} onClick={() => startUpiPaymentTest(invoice, vendorName ?? "Vendor")}>Test UPI ID only</Button>
                        </div>
                      </div>
                      <UpiPaymentQr
                        upiId={currentUpi(invoice)}
                        payeeName={vendorName ?? "Vendor"}
                        amount={invoice.invoiceData?.amount ?? 0}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

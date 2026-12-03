import type { InvoiceExtraction } from "./invoice-ocr";
import nodemailer from "nodemailer";

export type InvoiceEmailStatus = "sent" | "skipped" | "failed";

export async function emailInvoiceInProcess(data: InvoiceExtraction | undefined): Promise<InvoiceEmailStatus> {
  if (!data?.contactEmail) return "skipped";
  const host = process.env["SMTP_HOST"];
  const port = Number(process.env["SMTP_PORT"] ?? 465);
  const user = process.env["SMTP_USER"];
  const password = process.env["SMTP_PASSWORD"];
  const from = process.env["INVOICE_EMAIL_FROM"] ?? user;
  if (!host || !Number.isInteger(port) || !user || !password || !from) return "skipped";

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env["SMTP_SECURE"] === "true" || port === 465,
      auth: { user, pass: password },
    });
    await transporter.sendMail({
      from,
      to: data.contactEmail,
      subject: "Your invoice is in process",
      text: "We have received your invoice and it is now in process.",
    });
    return "sent";
  } catch {
    return "failed";
  }
}

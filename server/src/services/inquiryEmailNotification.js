import { Resend } from "resend";
import { getPrimaryOrigin } from "../config/origins.js";
import { logSafeError } from "../utils/safeErrorLogger.js";

const ADMIN_RECIPIENT = "attelier.dev@gmail.com";
const ADMIN_SUBJECT = "New inquiry received — Attelier.dev";
const CUSTOMER_SUBJECT = "Thank you for contacting Attelier.dev!";
const MESSAGE_PREVIEW_LENGTH = 300;
const DEFAULT_TIMEOUT_MS = 4000;

function isValidEmailAddress(value) {
  return typeof value === "string"
    && value.length <= 254
    && /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(value);
}

function isValidSender(value) {
  if (typeof value !== "string" || !value.trim() || /[\r\n]/.test(value)) return false;
  const sender = value.trim();
  const directAddress = sender.match(/^([^<>]+)$/)?.[1];
  if (directAddress && isValidEmailAddress(directAddress)) return true;

  const namedAddress = sender.match(/^(?:"[^"\r\n]+"|[^"<>\r\n]+)\s*<([^<>]+)>$/);
  return Boolean(namedAddress && isValidEmailAddress(namedAddress[1]));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function buildAdminUrl(clientOrigin, inquiryId) {
  const origin = new URL(clientOrigin);
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password) {
    throw new TypeError("Invalid client origin");
  }
  return new URL(`/admin/inquiries/${encodeURIComponent(String(inquiryId))}`, origin).toString();
}

function buildAdminEmail(inquiry, clientOrigin) {
  const adminUrl = buildAdminUrl(clientOrigin, inquiry._id);
  const submittedAt = new Date(inquiry.createdAt).toISOString();
  const messagePreview = String(inquiry.message).slice(0, MESSAGE_PREVIEW_LENGTH);
  const details = [
    ["Name", String(inquiry.name)],
    ["Email", String(inquiry.email)],
    ["Service", String(inquiry.service)],
    ["Submitted", submittedAt],
  ];
  const text = [
    "A new customer inquiry has been received.",
    ...details.map(([label, value]) => `${label}: ${value}`),
    "",
    "Message preview:",
    messagePreview,
    "",
    `View inquiry: ${adminUrl}`,
  ].join("\n");
  const htmlDetails = details
    .map(([label, value]) => `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`)
    .join("");
  const html = [
    "<p>A new customer inquiry has been received.</p>",
    `<ul>${htmlDetails}</ul>`,
    `<p><strong>Message preview:</strong><br>${escapeHtml(messagePreview).replace(/\n/g, "<br>")}</p>`,
    `<p><a href="${escapeHtml(adminUrl)}">View inquiry in the admin dashboard</a></p>`,
  ].join("");

  return { text, html };
}

function buildCustomerEmail(inquiry) {
  const customerName = String(inquiry.name).trim();
  const service = String(inquiry.service).trim();

  const text = [
    `Hi ${customerName},`,
    "",
    "Thank you for reaching out to Attelier.dev!",
    `We have received your inquiry regarding "${service}". Our team is reviewing your message and will get back to you within 24 hours.`,
    "",
    "Best regards,",
    "The Attelier.dev Team",
  ].join("\n");

  const html = [
    `<p>Hi <strong>${escapeHtml(customerName)}</strong>,</p>`,
    "<p>Thank you for reaching out to <strong>Attelier.dev</strong>!</p>",
    `<p>We have received your inquiry regarding <em>"${escapeHtml(service)}"</em>. Our team is reviewing your details and will get back to you within 24 hours.</p>`,
    "<br>",
    "<p>Best regards,<br><strong>The Attelier.dev Team</strong></p>",
  ].join("");

  return { text, html };
}

export function createInquiryEmailNotifier({
  env = process.env,
  createClient = (apiKey) => new Resend(apiKey),
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logger = logSafeError,
} = {}) {
  let client;

  return async function notifyInquiry(inquiry) {
    const apiKey = typeof env.EMAIL_PROVIDER_API_KEY === "string"
      ? env.EMAIL_PROVIDER_API_KEY.trim()
      : "";
    const sender = typeof env.EMAIL_FROM === "string" ? env.EMAIL_FROM.trim() : "";
    if (!apiKey || !sender || !isValidSender(sender)) {
      logger("InquiryEmailConfigurationMissing", new Error("Email provider API key or sender is missing or invalid."));
      return { sent: false, reason: "configuration" };
    }

    const configuredAdminRecipient = typeof env.ADMIN_NOTIFICATION_EMAIL === "string"
      ? env.ADMIN_NOTIFICATION_EMAIL.trim()
      : "";
    const adminRecipient = isValidEmailAddress(configuredAdminRecipient)
      ? configuredAdminRecipient
      : ADMIN_RECIPIENT;

    try {
      const origin = getPrimaryOrigin(env.CLIENT_ORIGIN, env.NODE_ENV);
      const adminEmail = buildAdminEmail(inquiry, origin);
      const customerEmail = buildCustomerEmail(inquiry);

      client ??= createClient(apiKey);
      const abortController = new AbortController();
      const timeout = setTimeout(() => abortController.abort(), timeoutMs);

      try {
        // Send Admin Email First
        const adminResult = await client.emails.send({
          from: sender,
          to: adminRecipient,
          subject: ADMIN_SUBJECT,
          html: adminEmail.html,
          text: adminEmail.text,
        }, { signal: abortController.signal });

        if (adminResult?.error) {
          logger("InquiryEmailNotificationFailed", new Error("Admin email failed to send"));
          return { sent: false, reason: "provider" };
        }

        // Send Customer Thank You Email Second
        if (isValidEmailAddress(inquiry.email)) {
          const customerResult = await client.emails.send({
            from: sender,
            to: inquiry.email,
            subject: CUSTOMER_SUBJECT,
            html: customerEmail.html,
            text: customerEmail.text,
          }, { signal: abortController.signal });

          if (customerResult?.error) {
            logger("CustomerEmailNotificationFailed", new Error("Customer email failed to send"));
          }
        }

        return { sent: true };
      } finally {
        clearTimeout(timeout);
      }
    } catch (error) {
      logger("InquiryEmailNotificationFailed", error);
      return { sent: false, reason: error?.name === "AbortError" ? "timeout" : "provider" };
    }
  };
}

export const notifyNewInquiry = createInquiryEmailNotifier();

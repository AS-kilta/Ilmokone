import Mailgun from "mailgun.js";
import nodemailer, { Transport } from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool";

import config from "../config";

/** Attachment format valid for both nodemailer and mailgun.js. */
export type AbstractMailAttachment = {
  filename: string;
  content: string | Buffer;
  cid?: string;
  contentType?: string;
};

export type EmailAttachment = AbstractMailAttachment;

/** Common input values valid for both nodemailer and mailgun.js. */
export type AbstractMailOptions = {
  to: string;
  from: string;
  subject: string;
  html: string;
  attachments?: AbstractMailAttachment[];
};

/** Base type for the minimal interface we use in nodemailer. */
export type AbstractTransporter = {
  sendMail: (options: AbstractMailOptions) => Promise<unknown>;
  transporter: Pick<Transport, "name">;
  verify?: (callback: (err: Error | null, success: true) => void) => void;
};

const mailTransporter: AbstractTransporter = (() => {
  if (config.nodeEnv === "test") {
    return nodemailer.createTransport({
      name: "console fallback",
      version: "0",
      send(_mail, callback) {
        // Completely ignore emails in test environment - mocking is done at EmailService.send before calling this
        setImmediate(() => callback(null, null));
      },
    });
  }

  if (config.mailgunApiKey) {
    if (!config.mailgunDomain) {
      throw new Error("Invalid email config: MAILGUN_DOMAIN must be set with MAILGUN_API_KEY.");
    }
    if (!config.mailFrom) {
      console.warn("MAIL_FROM is not set. Outgoing emails may fail or be rejected by recipient mail servers.");
    }
    const mailgun = new Mailgun(FormData);
    const client = mailgun.client({
      username: "api",
      key: config.mailgunApiKey,
      url: config.mailgunHost ? `https://${config.mailgunHost}` : undefined,
    });
    return {
      sendMail: ({ attachments, ...msg }) => {
        const inlineAttachments = attachments
          ?.filter((att) => att.cid)
          .map(({ content, filename, contentType }) => ({
            data: content,
            filename,
            contentType,
          }));
        const regularAttachments = attachments
          ?.filter((att) => !att.cid)
          .map(({ content, filename, contentType }) => ({
            data: content,
            filename,
            contentType,
          }));
        return client.messages.create(config.mailgunDomain!, {
          ...msg,
          ...(inlineAttachments && inlineAttachments.length > 0 ? { inline: inlineAttachments } : {}),
          ...(regularAttachments && regularAttachments.length > 0 ? { attachment: regularAttachments } : {}),
        });
      },
      transporter: { name: "Mailgun" },
    };
  }

  if (config.smtpHost) {
    if (!config.mailFrom) {
      console.warn("MAIL_FROM is not set. Outgoing emails may fail or be rejected by recipient mail servers.");
    }

    if (config.smtpPort === 587 && config.smtpTls) {
      console.warn(
        "SMTP_PORT is set to 587 with SMTP_TLS=true. Port 587 expects STARTTLS (SMTP_TLS=false). " +
          "Setting SMTP_TLS=true on port 587 causes 'wrong version number' SSL errors.",
      );
    } else if (config.smtpPort === 465 && !config.smtpTls) {
      console.warn(
        "SMTP_PORT is set to 465 with SMTP_TLS=false. Port 465 usually requires implicit TLS (SMTP_TLS=true).",
      );
    }

    const hasOAuth = Boolean(config.googleClientId || config.googleRefreshToken || config.googleClientSecret);

    if (hasOAuth) {
      if (!config.googleClientId || !config.googleRefreshToken) {
        console.warn(
          "Partial Google OAuth credentials configured for SMTP. " +
            "Both GOOGLE_CLIENT_ID and GOOGLE_REFRESH_TOKEN are required for OAuth2.",
        );
      }
      if (config.googleClientId && config.googleRefreshToken) {
        if (!config.smtpUser) {
          throw new Error("Invalid email config: SMTP_USER must be set when using Google OAuth with SMTP_HOST.");
        }
        return nodemailer.createTransport({
          host: config.smtpHost,
          port: config.smtpPort ?? undefined,
          secure: config.smtpTls,
          pool: true,
          auth: {
            type: "OAuth2",
            user: config.smtpUser,
            clientId: config.googleClientId,
            clientSecret: config.googleClientSecret ?? undefined,
            refreshToken: config.googleRefreshToken,
          },
        } as SMTPPool.Options);
      }
    }

    if (!config.smtpUser || !config.smtpPassword) {
      throw new Error("Invalid email config: SMTP_USER and SMTP_PASSWORD must be set with SMTP_HOST.");
    }
    return nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort ?? undefined,
      secure: config.smtpTls,
      pool: true,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPassword,
      },
    } as SMTPPool.Options);
  }

  console.warn(
    "Neither Mailgun nor SMTP is configured. " +
      "Falling back to debug mail service (emails will be logged to console and not sent).",
  );
  return nodemailer.createTransport({
    name: "console fallback",
    version: "0",
    send(mail, callback) {
      const { message } = mail;
      const input = message!.createReadStream();
      let data = "";
      input.on("data", (chunk: string) => {
        data += chunk;
      });
      input.on("end", () => {
        console.log(data);
        setImmediate(() => callback(null, null));
      });
    },
  });
})();

if (config.nodeEnv !== "test" && config.smtpHost && typeof mailTransporter.verify === "function") {
  mailTransporter.verify((error) => {
    if (error) {
      console.warn("SMTP connection verification failed. Outgoing emails might fail to send:", error);
    }
  });
}

export default mailTransporter;

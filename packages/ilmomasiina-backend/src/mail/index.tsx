import { createEvent } from "ics";
import path from "path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nextProvider } from "react-i18next";
import inline from "web-resource-inliner";

import config from "../config";
import i18n, { isKnownLanguage } from "../i18n";
import type { Event } from "../models/event";
import { Setting } from "../models/setting";
import { icsAttrsFromEvent, isICalExportable } from "../routes/ical";
import { getBranding, getDefaultLanguage, getTimezone } from "../settings";
import mailTransporter, { AbstractMailAttachment, EmailAttachment } from "./config";
import { EmailRenderContext } from "./context";
import Confirmation, { ConfirmationMailParams } from "./templates/Confirmation";
import NewUser, { CredentialsMailParams } from "./templates/NewUser";
import Payment, { PaymentMailParams } from "./templates/Payment";
import QueueMail, { QueueMailParams } from "./templates/QueueMail";
import ResetPassword from "./templates/ResetPassword";

export type { ConfirmationMailParams, CredentialsMailParams, EmailAttachment, PaymentMailParams, QueueMailParams };

const assetsDir = path.resolve(__dirname, "../../emails");

const DOCTYPE =
  '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" ' +
  '"http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">';

interface RenderEmailOptions {
  isSending?: boolean;
}

async function renderEmail(
  element: ReactElement,
  language: string,
  options: RenderEmailOptions = {},
): Promise<{ html: string; attachments: EmailAttachment[] }> {
  const { isSending = false } = options;
  const attachments: EmailAttachment[] = [];
  let imageCounter = 0;

  const addAttachment = (att: Omit<EmailAttachment, "filename" | "cid">) => {
    imageCounter += 1;
    const cid = `img_${imageCounter}`;
    const attachment: EmailAttachment = {
      ...att,
      filename: `${cid}.png`,
      cid,
    };
    attachments.push(attachment);
    return cid;
  };

  const i18nInstance = i18n.cloneInstance({ lng: language });
  const branding = Setting.sequelize ? await getBranding() : config.defaultSettings.branding;

  const wrapped = (
    <I18nextProvider i18n={i18nInstance}>
      <EmailRenderContext.Provider value={{ isSending, addAttachment, branding }}>
        {element}
      </EmailRenderContext.Provider>
    </I18nextProvider>
  );
  const html = renderToStaticMarkup(wrapped);
  const withDoctype = `${DOCTYPE}\n${html}`;

  // Skip resource inlining only for console transport when actually sending
  if (isSending && mailTransporter.transporter.name === "console fallback") {
    return { html: withDoctype, attachments };
  }

  return new Promise((resolve, reject) => {
    inline.html(
      {
        fileContent: withDoctype,
        relativeTo: assetsDir,
        strict: true,
      },
      (error: Error | null, inlined: string) => {
        if (error) {
          reject(error);
        } else {
          resolve({ html: inlined, attachments });
        }
      },
    );
  });
}

export async function getLanguage(language: string | null): Promise<string> {
  if (isKnownLanguage(language)) return language;
  return Setting.sequelize ? getDefaultLanguage() : config.defaultSettings.defaultLanguage;
}

/** Creates an invite.ics attachment for the event, or returns null if the event lacks a start or end date. */
async function createICalAttachment(
  event: ConfirmationMailParams["event"],
  language: string,
): Promise<AbstractMailAttachment | null> {
  if (!isICalExportable(event as Event)) return null;

  const { icalCalendarName } = Setting.sequelize ? await getBranding() : config.defaultSettings.branding;
  const timezone = Setting.sequelize ? await getTimezone() : config.defaultSettings.timezone;
  const { error, value } = createEvent(
    icsAttrsFromEvent(event as Event & { date: Date; endDate: Date }, { icalCalendarName, language, timezone }),
  );
  if (error || !value) {
    // Don't prevent sending the email if the invite fails to generate.
    console.error("Failed to generate iCalendar attachment:", error);
    return null;
  }

  return {
    filename: "invite.ics",
    content: value,
    contentType: "text/calendar; charset=utf-8; method=PUBLISH",
  };
}

const EmailService = {
  send(to: string, subject: string, html: string, attachments?: AbstractMailAttachment[]) {
    if (!config.mailFrom) {
      console.warn(`Attempted to send an email to ${to} ("${subject}") but MAIL_FROM is not configured.`);
    }
    const msg = {
      to,
      from: config.mailFrom,
      subject,
      html,
      attachments,
    };

    return mailTransporter.sendMail(msg);
  },

  createConfirmationEmailPreview: async (
    language: string | null,
    params: ConfirmationMailParams,
  ): Promise<string | undefined> => {
    try {
      const lng = await getLanguage(language);
      const { html } = await renderEmail(<Confirmation {...params} />, lng, { isSending: false });
      return html;
    } catch (error) {
      console.error("Failed to generate confirmation email preview:", error);
      return undefined;
    }
  },

  sendConfirmationMail: async (to: string, language: string | null, params: ConfirmationMailParams) => {
    try {
      const lng = await getLanguage(language);
      const subject = i18n.t(`emails.confirmation.${params.type}.subject`, { lng, event: params.event.title });
      const { html, attachments } = await renderEmail(<Confirmation {...params} />, lng, { isSending: true });

      const icalAttachment = await createICalAttachment(params.event, lng);
      const allAttachments = icalAttachment ? [...attachments, icalAttachment] : attachments;

      await EmailService.send(to, subject, html, allAttachments.length > 0 ? allAttachments : undefined);
    } catch (error) {
      console.error(`Failed to send confirmation email to ${to}:`, error);
      throw error;
    }
  },

  sendPaymentConfirmationMail: async (to: string, language: string | null, params: PaymentMailParams) => {
    try {
      const lng = await getLanguage(language);
      const subject = i18n.t("emails.payment.subject", { lng, event: params.event.title });
      const { html, attachments } = await renderEmail(<Payment {...params} />, lng, { isSending: true });
      await EmailService.send(to, subject, html, attachments);
    } catch (error) {
      console.error(`Failed to send payment confirmation email to ${to}:`, error);
      throw error;
    }
  },

  sendNewUserMail: async (to: string, language: string | null, params: CredentialsMailParams) => {
    try {
      const lng = await getLanguage(language);
      const subject = i18n.t("emails.newUser.subject", { lng });
      const { html, attachments } = await renderEmail(<NewUser {...params} />, lng, { isSending: true });
      await EmailService.send(to, subject, html, attachments);
    } catch (error) {
      console.error(`Failed to send new user invitation email to ${to}:`, error);
      throw error;
    }
  },

  sendResetPasswordMail: async (to: string, language: string | null, params: CredentialsMailParams) => {
    try {
      const lng = await getLanguage(language);
      const subject = i18n.t("emails.resetPassword.subject", { lng });
      const { html, attachments } = await renderEmail(<ResetPassword {...params} />, lng, { isSending: true });
      await EmailService.send(to, subject, html, attachments);
    } catch (error) {
      console.error(`Failed to send password reset email to ${to}:`, error);
      throw error;
    }
  },

  sendPromotedFromQueueMail: async (to: string, language: string | null, params: QueueMailParams) => {
    try {
      const lng = await getLanguage(language);
      const subject = i18n.t("emails.queueMail.subject", { lng, event: params.event.title });
      const { html, attachments } = await renderEmail(<QueueMail {...params} />, lng, { isSending: true });
      await EmailService.send(to, subject, html, attachments);
    } catch (error) {
      console.error(`Failed to send queue promotion email to ${to}:`, error);
      throw error;
    }
  },
};

export default EmailService;

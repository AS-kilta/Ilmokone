import { createContext } from "react";

import type { BrandingSettings } from "@tietokilta/ilmomasiina-models";
import config from "../config";
import type { EmailAttachment } from "./config";

export interface EmailRenderContextValue {
  isSending: boolean;
  addAttachment: (attachment: Omit<EmailAttachment, "filename" | "cid">) => string;
  branding: BrandingSettings;
}

export const EmailRenderContext = createContext<EmailRenderContextValue>({
  isSending: false,
  addAttachment: () => "img_1",
  branding: config.defaultSettings.branding,
});

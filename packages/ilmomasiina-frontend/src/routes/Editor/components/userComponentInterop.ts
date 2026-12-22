import {
  PaymentMode,
  SignupForEdit,
  SignupPaymentStatus,
  SignupStatus,
  UserEventResponse,
} from "@tietokilta/ilmomasiina-models";
import { editorEventToServer } from "../../../modules/editor/selectors";
import type { EditorEvent } from "../../../modules/editor/types";

export const editorEventToUserEvent = (form: EditorEvent): UserEventResponse => {
  const serverEvent = editorEventToServer(form);

  let registrationClosed = true;
  let millisTillOpening: number | null = null;

  if (serverEvent.registrationStartDate !== null && serverEvent.registrationEndDate !== null) {
    const startDate = new Date(serverEvent.registrationStartDate);
    const now = new Date();
    millisTillOpening = Math.max(0, startDate.getTime() - now.getTime());

    const endDate = new Date(serverEvent.registrationEndDate);
    registrationClosed = now > endDate;
  } else if (serverEvent.registrationStartDate === null && serverEvent.registrationEndDate === null) {
    registrationClosed = true;
    millisTillOpening = null;
  }

  return {
    ...serverEvent,
    id: "preview",
    quotas: serverEvent.quotas.map((quota) => ({
      ...quota,
      id: quota.id ?? `preview${Math.random()}`,
      signupCount: 0,
      price: quota.price,
      signups: [],
    })),
    questions: serverEvent.questions.map((question) => ({
      ...question,
      prices: question.prices ?? [],
      id: question.id ?? `preview${Math.random()}`,
    })),
    registrationClosed,
    millisTillOpening,
  };
};

export const previewDummyQuota = (event?: UserEventResponse): SignupForEdit["quota"] =>
  event?.quotas[0] ?? {
    id: `preview${Math.random()}`,
    title: "\u2013",
    size: 0,
    price: 0,
  };

export const previewDummySignup = (event: UserEventResponse, currency: string): SignupForEdit => ({
  id: "preview",
  firstName: null,
  lastName: null,
  email: null,
  answers: [],
  confirmed: false,
  createdAt: new Date().toISOString(),
  namePublic: false,
  quota: previewDummyQuota(event),
  status: SignupStatus.IN_QUOTA,
  position: 1,
  confirmableForMillis: 30 * 60 * 60 * 1000,
  editableForMillis: 30 * 60 * 60 * 1000,
  price: event.payments !== PaymentMode.DISABLED ? (event.quotas[0]?.price ?? 0) : 0,
  currency,
  products:
    event.payments !== PaymentMode.DISABLED && event.quotas[0]
      ? [
          {
            name: event.quotas[0].title,
            unitPrice: event.quotas[0].price,
            amount: 1,
          },
        ]
      : [],
  paymentStatus: SignupPaymentStatus.PENDING,
  deletedAt: null,
});

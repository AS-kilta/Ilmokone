import React from "react";

import { Button } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useSingleEventContext } from "@tietokilta/ilmomasiina-client";
import LinkButton from "../../../components/LinkButton";
import useStore from "../../../modules/store";
import paths from "../../../paths";
import { useEventDateTimeFormatter } from "../../../utils/dateFormat";
import CCTextEn from "./CCTextEn";
import CCTextFi from "./CCTextFi";

const EventDescription = () => {
  const event = useSingleEventContext().localizedEvent!;
  const { preview } = useSingleEventContext();
  const loggedIn = useStore((state) => state.auth.loggedIn);
  const { t, i18n } = useTranslation();
  const eventDateFormat = useEventDateTimeFormatter();
  const ccText = i18n.language === "en" ? CCTextEn : CCTextFi;

  return (
    <>
      <nav className="ilmo--title-nav">
        <h1>{event.title}</h1>
        {loggedIn && !preview && paths.hasAdmin && (
          <LinkButton variant="primary" to={paths.adminEditEvent(event.id)}>
            {t("singleEvent.editEvent")}
          </LinkButton>
        )}
      </nav>
      <div className="ilmo--event-heading">
        {event.category && (
          <p>
            <strong>{t("singleEvent.info.category")}</strong> {event.category}
          </p>
        )}
        {event.date && (
          <p>
            <strong>{event.endDate ? t("singleEvent.info.startDate") : t("singleEvent.info.date")}</strong>{" "}
            {eventDateFormat.format(new Date(event.date))}
          </p>
        )}
        {event.endDate && (
          <p>
            <strong>{t("singleEvent.info.endDate")}</strong> {eventDateFormat.format(new Date(event.endDate))}
          </p>
        )}
        {event.location && (
          <p>
            <strong>{t("singleEvent.info.location")}</strong> {event.location}
          </p>
        )}
        {event.price && (
          <p>
            <strong>{t("singleEvent.info.price")}</strong> {event.price} <strong>€</strong>
          </p>
        )}
        {event.bankId && (
          <p>
            <strong>{t("singleEvent.info.bankId")}</strong> {event.bankId}
          </p>
        )}
        {event.recipient && (
          <p>
            <strong>{t("singleEvent.info.recipient")}</strong> {event.recipient}
          </p>
        )}
        {event.message && (
          <p>
            <strong>{t("singleEvent.info.message")}</strong> {event.message}
          </p>
        )}
        {event.paymentBarcode && (
          <Button
            variant="secondary"
            className="ilmo--copy-barcode"
            onClick={() => {
              void navigator.clipboard.writeText(event.paymentBarcode || "");
            }}
          >
            {t("singleEvent.info.copyBarcode")}
          </Button>
        )}
        {event.webpageUrl && (
          <p>
            <strong>{t("singleEvent.info.website")}</strong>{" "}
            <a href={event.webpageUrl} title={t("singleEvent.info.website")}>
              {event.webpageUrl}
            </a>
          </p>
        )}
        {event.facebookUrl && (
          <p>
            <strong>{t("singleEvent.info.facebookEvent")}</strong>{" "}
            <a href={event.facebookUrl} title={t("singleEvent.info.facebookEvent")}>
              {event.facebookUrl}
            </a>
          </p>
        )}
      </div>
      <div className="ilmo--event-description">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{event.description || ""}</ReactMarkdown>
      </div>
      <div className="ilmo--cc-text">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{ccText}</ReactMarkdown>
      </div>
    </>
  );
};

export default EventDescription;

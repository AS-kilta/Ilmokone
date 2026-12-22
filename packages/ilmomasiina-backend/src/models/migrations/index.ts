import { Sequelize } from "sequelize";
import { RunnableMigration } from "umzug";

import _0000_initial from "./0000-initial";
import _0001_add_audit_logs from "./0001-add-audit-logs";
import _0002_add_event_endDate from "./0002-add-event-endDate";
import _0003_add_signup_language from "./0003-add-signup-language";
import _0004_answers_to_json from "./0004-answers-to-json";
import _0005_add_indexes from "./0005-add-indexes";
import _0006_add_payment_info from "./0006-add-payment-info";
import _0007_date_include_ms from "./0007-date-include-ms";
import _0008_json_datatype from "./0008-json-datatype";
import _0009_add_languages from "./0009-add-languages";
import _0010_add_signup_email_error from "./0010-add-signup-email-error";
import _0011_add_price_fields from "./0011-add-price-fields";
import _0012_add_payments from "./0012-add-payments";
import _0013_add_preferredFrontend from "./0013-add-preferredFrontend";
import _0014_add_hideQuotaSizes from "./0014-add-hideQuotaSizes";
import _0015_null_empty_question_options from "./0015-null-empty-question-options";
import _0016_add_settings from "./0016-add-settings";

const migrations: RunnableMigration<Sequelize>[] = [
  _0000_initial,
  _0001_add_audit_logs,
  _0002_add_event_endDate,
  _0003_add_signup_language,
  _0004_answers_to_json,
  _0005_add_indexes,
  _0006_add_payment_info,
  _0007_date_include_ms,
  _0008_json_datatype,
  _0009_add_languages,
  _0010_add_signup_email_error,
  _0011_add_price_fields,
  _0012_add_payments,
  _0013_add_preferredFrontend,
  _0014_add_hideQuotaSizes,
  _0015_null_empty_question_options,
  _0016_add_settings,
];

export default migrations;

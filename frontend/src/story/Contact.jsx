import { useState } from "react";
import { useTranslation } from "react-i18next";
import { identity, whatsappHref } from "../data/site";

export default function Contact() {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(identity.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${identity.email}`;
    }
  };
  return (
    <section data-chapter="contact" id="contact" className="chapter chapter--contact" aria-labelledby="t-contact">
      <div className="pin">
        <div className="farewell" data-range="0.4,2">
          <h2 id="t-contact">{t("story.contact.title")}</h2>
          <p>{t("story.contact.body")}</p>
          <div className="actions">
            <a className="btn btn--ink" href={whatsappHref(t("contact.whatsappMessage"))} target="_blank" rel="noreferrer">
              {t("contact.whatsappCta")}
            </a>
            <a className="btn" href={`mailto:${identity.email}`}>
              {identity.email}
            </a>
            <button type="button" className="btn btn--quiet" onClick={copy} aria-live="polite">
              {copied ? t("contact.copied") : t("story.contact.copy")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

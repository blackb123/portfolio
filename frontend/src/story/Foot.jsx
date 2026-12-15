import { useTranslation } from "react-i18next";
import { identity, socials, whatsappHref } from "../data/site";
import "./foot.css";

export default function Foot({ faq = false }) {
  const { t } = useTranslation();
  const items = t("contact.faq", { returnObjects: true });
  return (
    <footer className="foot">
      {faq && (
        <section className="foot__faq" aria-labelledby="t-faq">
          <h2 id="t-faq">{t("contact.faqTitle")}</h2>
          <div>
            {items.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q}
                  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" stroke="currentColor" strokeWidth="1.8">
                    <path d="M10 3v14" className="plus-v" />
                    <path d="M3 10h14" />
                  </svg>
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
      <div className="foot__row">
        <address>
          <a href={`mailto:${identity.email}`}>{identity.email}</a>
          <a href={whatsappHref()} target="_blank" rel="noreferrer">
            {identity.whatsappDisplay}
          </a>
          <span>{t("hero.location")}</span>
        </address>
        <ul>
          {socials.map((s) => (
            <li key={s.id}>
              <a href={s.href} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <p>{t("footer.rights", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}

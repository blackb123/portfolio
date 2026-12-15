import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import Foot from "../story/Foot";
import Nav from "../story/Nav";
import "./case.css";

export default function NotFound({ message, cta, to = "/" }) {
  const { t } = useTranslation();
  return (
    <>
      <Nav />
      <main id="main" className="lost">
        <h1>{message ?? t("story.lost.title")}</h1>
        <Link className="btn btn--ink" to={to}>
          {cta ?? t("story.lost.cta")}
        </Link>
      </main>
      <Foot />
    </>
  );
}

// Which version of the site the visitor is in. Case studies are shared by both, so they
// look here to know what to show behind them and where "All work" leads.
export const VIEWS = { standard: "/standard", immersive: "/immersive" };
const KEY = "bradstudio-view";

export const viewOf = (pathname) => Object.keys(VIEWS).find((v) => pathname.startsWith(VIEWS[v]));
export function readView() {
  try {
    return sessionStorage.getItem(KEY) === "immersive" ? "immersive" : "standard";
  } catch {
    return "standard";
  }
}
export function saveView(v) {
  try {
    sessionStorage.setItem(KEY, v);
  } catch {
    /* private mode: the standard version is the default */
  }
}

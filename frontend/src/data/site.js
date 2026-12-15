// Non-translatable identity data. Translatable copy lives in src/i18n/locales.

export const SITE_URL = "https://bradstudio.onrender.com";

export const identity = {
  name: "Brad Emery",
  studio: "Brad Studio",
  email: "emerybrad4@gmail.com",
  // International format, no "+", as wa.me requires (country code 237 = Cameroon)
  whatsapp: "237671810319",
  whatsappDisplay: "+237 671 810 319",
  timeZone: "Africa/Douala",
  coords: "4.05° N — 9.70° E",
};

export const socials = [
  { id: "github", label: "GitHub", handle: "brad-emery", href: "https://github.com/brad-emery" },
  { id: "linkedin", label: "LinkedIn", handle: "brad-emery", href: "https://www.linkedin.com/in/brad-emery-75692b1b4" },
  { id: "x", label: "X / Twitter", handle: "@BradEmery99", href: "https://twitter.com/BradEmery99" },
  { id: "instagram", label: "Instagram", handle: "brad.emery99", href: "https://www.instagram.com/brad.emery99" },
];

export const whatsappHref = (message) =>
  `https://wa.me/${identity.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`;

// Home chapters, in story order. `id` is the anchor, `key` the i18n label.
export const chapters = [
  { id: "top", key: "nav.home", n: "00" },
  { id: "about", key: "nav.about", n: "01" },
  { id: "work", key: "nav.work", n: "02" },
  { id: "stack", key: "nav.stack", n: "03" },
  { id: "process", key: "nav.process", n: "04" },
  { id: "journey", key: "nav.journey", n: "05" },
  { id: "contact", key: "nav.contact", n: "06" },
];

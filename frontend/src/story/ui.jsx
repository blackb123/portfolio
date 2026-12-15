export function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
      <path d="M3 10h13M11 4.5l5.5 5.5-5.5 5.5" />
    </svg>
  );
}

export function Out() {
  return (
    <svg className="arrow arrow--out" viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
      <path d="M5 15 15 5M7 5h8v8" />
    </svg>
  );
}

/** The mark: a clear lens, the studio's signature. */
export function Mark() {
  return (
    <svg viewBox="0 0 44 24" width="44" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6">
      <path d="M2 4.6C5 2.9 14.6 2.5 18 5.2c1.700 1.300 1.300 6.600-.3 10-1.500 3.200-3.900 5.300-8.400 5.300-4.300 0-6.200-3-6.900-7C1.900 10.600 1.800 6.300 2 4.600Z" />
      <path d="M42 4.6c-3-1.700-12.600-2.100-16 .6-1.700 1.300-1.300 6.600.3 10 1.500 3.200 3.900 5.300 8.400 5.300 4.300 0 6.200-3 6.900-7 .5-2.900.6-7.200.4-8.900Z" />
      <path d="M18.600 8c2-1.600 4.800-1.600 6.800 0" />
    </svg>
  );
}

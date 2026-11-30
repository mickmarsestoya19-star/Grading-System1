export function MdcCrest({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Metro Dumaguete College Official Crest"
      className="shrink-0"
    >
      <circle cx="50" cy="50" r="46" fill="#0B3B8C" stroke="#F4C430" strokeWidth="4" />
      <circle cx="50" cy="50" r="38" fill="#FFFFFF" stroke="#062558" strokeWidth="2" />
      <circle cx="50" cy="50" r="31" fill="#0E6DF3" />
      {/* Open Book */}
      <path
        d="M27 56C27 53 38 51 50 55C62 51 73 53 73 56V69C63 66 54 67 50 70C46 67 37 66 27 69V56Z"
        fill="#FFFFFF"
        stroke="#062558"
        strokeWidth="2"
      />
      <line x1="50" y1="55" x2="50" y2="70" stroke="#062558" strokeWidth="2" />
      {/* Torch & Flame */}
      <rect x="47" y="34" width="6" height="17" rx="2" fill="#F4C430" />
      <path
        d="M50 18C54 24 56 29 50 34C44 29 46 24 50 18Z"
        fill="#F97316"
        stroke="#F4C430"
        strokeWidth="1.5"
      />
      {/* Laurel arcs */}
      <path
        d="M23 58C20 43 27 29 39 23"
        stroke="#F4C430"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M77 58C80 43 73 29 61 23"
        stroke="#F4C430"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

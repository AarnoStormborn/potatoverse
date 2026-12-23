// Small, quiet buttons for the item page. The label is what screen readers and tooltips say.
const PATHS = {
  add: "M8 3v10M3 8h10",
  check: "M2.500 8.500l3.500 3.500 7.500-8",
  uturn: "M6 3L3 6l3 3M3 6h6.500a3.500 3.500 0 010 7H7",
  shelf: "M1.500 14.500h13M3 14V3h2.500v11M5.500 14V4.500H8V14M9 14l2.500-9.500 2.400.6L11.500 14",
  cart: "M1.500 2h2l1.800 8h7.400l1.600-5.500H4.100M6 12.500a1 1 0 100 2 1 1 0 000-2zM12 12.500a1 1 0 100 2 1 1 0 000-2z",
  signIn: "M9 2h4v12H9M2 8h8M7 5l3 3-3 3",
  eye: "M1 8s2.500-4.500 7-4.500S15 8 15 8s-2.500 4.500-7 4.500S1 8 1 8zM8 6a2 2 0 100 4 2 2 0 000-4z",
  signOut: "M7 2H3v12h4M6 8h8M11 5l3 3-3 3",
  star: "M8 2l1.8 3.800 4.200.6-3 2.900.7 4.100L8 11.400 4.300 13.400l.7-4.100-3-2.900 4.200-.6z",
  pencil: "M11 2.500l2.500 2.500L6 12.500l-3.200.7.7-3.200zM9.500 4l2.500 2.500",
  trash: "M3 4.500h10M6.500 4V2.500h3V4M4.500 4.500l.6 9h5.800l.6-9M6.800 7v4M9.200 7v4",
} as const;

export function Icon({ name, size = 16 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: keyof typeof PATHS;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className={icon === "trash" ? "icon-button remove" : "icon-button"} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      <Icon name={icon} />
    </button>
  );
}

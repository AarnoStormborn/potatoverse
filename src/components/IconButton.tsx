// Small, quiet buttons for the item page. The label is what screen readers and tooltips say.
const PATHS = {
  add: "M8 3v10M3 8h10",
  eye: "M1 8s2.500-4.500 7-4.500S15 8 15 8s-2.500 4.500-7 4.500S1 8 1 8zM8 6a2 2 0 100 4 2 2 0 000-4z",
  signOut: "M7 2H3v12h4M6 8h8M11 5l3 3-3 3",
  star: "M8 2l1.8 3.800 4.200.6-3 2.900.7 4.100L8 11.400 4.300 13.400l.7-4.100-3-2.900 4.200-.6z",
  pencil: "M11 2.500l2.500 2.500L6 12.500l-3.200.7.7-3.200zM9.500 4l2.500 2.500",
  trash: "M3 4.500h10M6.500 4V2.500h3V4M4.500 4.500l.6 9h5.800l.6-9M6.800 7v4M9.200 7v4",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

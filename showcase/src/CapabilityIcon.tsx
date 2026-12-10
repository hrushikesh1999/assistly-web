const capabilityPaths = {
  Understand:
    "M12 6a4 4 0 0 0-4-4H3v17h5a4 4 0 0 1 4 4m0-17a4 4 0 0 1 4-4h5v17h-5a4 4 0 0 0-4 4m0-17v17",
  Communicate:
    "M21 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-3 3v-7a7.5 7.5 0 0 1 7.5-7.5h4A7.5 7.5 0 0 1 21 11.5ZM7 13h9",
  Act: "m13 2-9 12h7l-1 8 10-12h-7l1-8Z",
  Manage: "M3 4h18v16H3zM3 9h18M9 9v11",
} as const;

type Capability = keyof typeof capabilityPaths;
export const capabilities = Object.keys(capabilityPaths) as Capability[];

export function CapabilityIcon({ name }: { name: Capability }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={capabilityPaths[name]} />
    </svg>
  );
}

const paths = {
  settings:
    "M9.1 5.1 10.3 4.7 10.7 2.5 13.3 2.5 13.7 4.7 14.9 5.1 16.0 5.6 17.8 4.3 19.7 6.2 18.4 8.0 18.9 9.1 19.3 10.3 21.5 10.7 21.5 13.3 19.3 13.7 18.9 14.9 18.4 16.0 19.7 17.8 17.8 19.7 16.0 18.4 14.9 18.9 13.7 19.3 13.3 21.5 10.7 21.5 10.3 19.3 9.1 18.9 8.0 18.4 6.2 19.7 4.3 17.8 5.6 16.0 5.1 14.9 4.7 13.7 2.5 13.3 2.5 10.7 4.7 10.3 5.1 9.1 5.6 8.0 4.3 6.2 6.2 4.3 8.0 5.6Z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0Z",
  gift: "M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9c-7 0-8-6-5-6 3 0 5 6 5 6s2-6 5-6c3 0 2 6-5 6Z",
  lock: "M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  people:
    "M15 20v-2a5 5 0 0 0-10 0v2 M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M17 5a3 3 0 0 1 0 6 M18 14a5 5 0 0 1 3 5",
  book: "M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v14",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  check: "m5 12 4 4L19 6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6",
  info: "M12 11v6 M12 7v.5 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  mail: "M2 5h20v14H2z M2 5l10 8L22 5",
  trash: "M3 6h18 M9 6V4h6v2 M6 6l1 14h10l1-14 M10 10v6m4-6v6",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  eyeOff: "M3 3l18 18 M10 5.2a12 12 0 0 1 2-.2c6 0 10 7 10 7a21 21 0 0 1-3 3.8 M6.3 6.3A21 21 0 0 0 2 12s4 7 10 7a12 12 0 0 0 5.7-1.7 M9.9 9.9a3 3 0 0 0 4.2 4.2",
  tree: "m12 2-6 7h3l-5 6h4l-5 5h8v3h2v-3h8l-5-5h4l-5-6h3Z",
};
export function Icon({
  name,
  size = 20,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "tree" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

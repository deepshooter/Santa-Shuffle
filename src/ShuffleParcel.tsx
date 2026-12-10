// Drawn above the flying envelopes so they disappear behind the front rim.
export function ShuffleParcel() {
  return (
    <g className="shuffle-parcel">
      <ellipse cx="3" cy="89" rx="88" ry="10" fill="#102f28" opacity=".38" />
      <g className="parcel-body">
        <path
          d="m-69 4 73 17 63-16-1 64-63 18-72-18Z"
          fill="#ae5142"
          stroke="#773a30"
        />
        <path d="m4 21 63-16-1 64L3 87Z" fill="#863e36" />
        <path
          d="m-69 4 73 17 63-16-1 64-63 18-72-18Z"
          fill="url(#parcel-print)"
        />
        <path d="m-39 11 16 4v65l-16-4Zm68 4 13-3-1 65-13 4Z" fill="#dbb777" />
        <path
          d="m-36 13 1 62m9-60v61m56-60-1 61"
          stroke="#f3d69a"
          strokeWidth="1.2"
        />
        <path
          d="m-68 5 71 17 63-17"
          fill="none"
          stroke="#f1c59b"
          strokeWidth="2"
        />
      </g>
      <g className="parcel-lid">
        <path d="m-73 1 65-17L71 2 4 20Z" fill="#cf7d5f" stroke="#773a30" />
        <path
          d="m-73 1 77 19 67-18-1 12-66 18-77-18Z"
          fill="#974839"
          stroke="#773a30"
        />
        <path d="m-41-7 15-4L45 9 30 13Z" fill="#e5c389" />
        <path d="m-40 10 63-17 16 3-64 18v12l-15-4Z" fill="#efcf91" />
        <path d="m30 13 15-4v12l-15 4Z" fill="#cfa164" />
        <g strokeLinejoin="round">
          <path
            d="M1 1c-10-19-36-39-47-28-11 13 21 28 47 32l-5-6c-19-4-39-14-37-20 3-6 25 8 37 23Z"
            fill="#d8b16d"
            stroke="#aa7c44"
          />
          <path
            d="M1 1c3-18 21-40 34-37 18 4-1 30-33 41l-4-4C22-9 40-28 32-29 22-29 9-13 5 3Z"
            fill="#f3d69d"
            stroke="#b28b54"
          />
          <path
            d="M1 1c-14 1-26 8-31 20l8-2 2 6C-14 12-9 6 2 5Zm2 2c11 1 18 12 34 10l-5 5 4 4C17 22 12 9 2 7Z"
            fill="#e6c185"
            stroke="#ba9158"
          />
          <path d="m-3-3 7-2 4 7-8 5-7-4Z" fill="#f9dea7" stroke="#b58c4b" />
        </g>
      </g>
    </g>
  );
}

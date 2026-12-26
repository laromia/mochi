import "./MochiGhost.css";

function MochiGhost() {
  return (
    <div className="mochi">
      <svg
        className="mochi-body"
        viewBox="0 0 240 270"
        role="img"
        aria-label="Mochi the floating ghost"
      >
        <defs>
          <linearGradient id="bodyGradient" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#bfc6dc" />
            <stop offset="30%" stopColor="#f2efff" />
            <stop offset="55%" stopColor="#ffffff" />
            <stop offset="80%" stopColor="#e2dcf5" />
            <stop offset="100%" stopColor="#aaaecb" />
          </linearGradient>

          <radialGradient id="cheekGradient">
            <stop offset="0%" stopColor="#ff9fbb" stopOpacity=".8" />
            <stop offset="100%" stopColor="#ff9fbb" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path
          d="M 28 215
             C 43 171, 49 130, 58 86
             C 65 45, 83 22, 120 22
             C 157 22, 176 47, 183 86
             C 191 131, 203 181, 216 215
             Q 206 234, 187 222
             Q 176 214, 166 232
             Q 151 243, 137 228
             Q 121 213, 106 233
             Q 91 245, 76 228
             Q 65 216, 52 229
             Q 37 238, 28 215 Z"
          fill="url(#bodyGradient)"
        />

        <g className="mochi-eyes" fill="#222039">
          <ellipse cx="96" cy="90" rx="10" ry="19" />
          <ellipse cx="144" cy="90" rx="10" ry="19" />
        </g>

        <ellipse cx="78" cy="115" rx="16" ry="8" fill="url(#cheekGradient)" />
        <ellipse cx="162" cy="115" rx="16" ry="8" fill="url(#cheekGradient)" />

        <path
          d="M 113 113 Q 120 122 127 113"
          fill="none"
          stroke="#625777"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>

      <div className="mochi-shadow" />
    </div>
  );
}

export default MochiGhost;
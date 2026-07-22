import { formatEther } from "viem";
import { SKIN_TONES, HAIR_COLORS, FACES, type AppearanceValues } from "../game/content";

export function num(v: unknown): number {
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "number") return v;
  return 0;
}

/** Format 18-decimal GOLD to a short human string. */
export function formatGold(v: unknown): string {
  if (v == null) return "0";
  try {
    const s = formatEther(typeof v === "bigint" ? v : BigInt(v as number));
    const [int, frac] = s.split(".");
    return frac && frac !== "0" ? `${int}.${frac.slice(0, 2)}` : int;
  } catch {
    return "0";
  }
}

export function StatBar({
  label,
  emoji,
  value,
  kind,
}: {
  label: string;
  emoji: string;
  value: number;
  kind: "health" | "satiety" | "energy";
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="stat">
      <div className="label">
        <span>
          {emoji} {label}
        </span>
        <span>{Math.round(pct)}/100</span>
      </div>
      <div className={`bar ${kind}`}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Avatar({ look, worn = [] }: { look: AppearanceValues; worn?: string[] }) {
  const skin = SKIN_TONES[num(look.skin) % SKIN_TONES.length];
  const hair = HAIR_COLORS[num(look.hairColor) % HAIR_COLORS.length];
  const face = FACES[num(look.face) % FACES.length];
  const bodyHue = ["#4bb673", "#5a8fd0", "#c76b8e", "#c9a24b"][num(look.body) % 4];
  return (
    <div className="avatar" aria-label="Karakter">
      <div className="body" style={{ background: bodyHue }} />
      <div className="hair" style={{ background: hair }} />
      <div className="head" style={{ background: skin }}>
        {face}
      </div>
      {worn.length > 0 && <div className="worn">{worn.join("")}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onClose }: { message: string | null; onClose?: () => void }) {
  if (!message) return null;
  return (
    <div className="banner error">
      ⚠️ {message}
      {onClose && (
        <button className="btn ghost small" style={{ float: "right" }} onClick={onClose}>
          ✕
        </button>
      )}
    </div>
  );
}

export function Spinner() {
  return <span className="spin">⏳</span>;
}

export function formatDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return "siap";
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}j ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

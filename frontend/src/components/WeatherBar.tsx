import { useWeatherNow, useWeatherEffects, useSecondsUntilWeatherChange } from "../game/hooks";
import { WEATHER_META } from "../game/content";
import { num, formatDuration } from "./ui";

export function WeatherBar() {
  const weather = useWeatherNow();
  const effects = useWeatherEffects();
  const untilChange = useSecondsUntilWeatherChange();

  if (weather.data == null) return null;
  const kind = num(weather.data);
  const meta = WEATHER_META[kind];
  const e = effects.data as { growthBps: bigint; yieldBps: bigint; forageOpen: boolean } | undefined;

  const growth = e ? Math.round((num(e.growthBps) / 10000) * 100) : null;
  const yield_ = e ? Math.round((num(e.yieldBps) / 10000) * 100) : null;

  return (
    <div className={`weatherbar ${meta.className}`}>
      <div className="wemoji">{meta.emoji}</div>
      <div className="winfo">
        <div className="wlabel">
          {meta.label}
          {untilChange.data != null && (
            <span className="hint" style={{ marginLeft: 10, fontWeight: 500 }}>
              berganti dalam {formatDuration(num(untilChange.data))}
            </span>
          )}
        </div>
        <div className="hint">{meta.blurb}</div>
      </div>
      {growth != null && (
        <div style={{ display: "flex", gap: 8 }}>
          <span className="badge">🌱 tumbuh {growth}%</span>
          <span className="badge">📦 hasil {yield_}%</span>
          <span className="badge">{e?.forageOpen ? "🌲 hutan buka" : "🚫 hutan tutup"}</span>
        </div>
      )}
    </div>
  );
}

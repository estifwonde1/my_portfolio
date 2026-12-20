"use client";

import {
  MEMORY_SHARDS,
  UNCHARTED_RADIUS,
  WORLD_BOUNDS,
  WORLD_LANDMARKS,
  WORLD_PALETTES,
  type LandmarkId,
  type WorldPaletteId,
} from "@/data/world";
import type { TelemetrySnapshot } from "./ClusterCanvas";

interface RadarCompassProps {
  telemetry: TelemetrySnapshot;
  paletteId: WorldPaletteId;
  discoveredLandmarks: LandmarkId[];
  discoveredShards: string[];
  activeLandmarkId: LandmarkId | null;
  onWarpLandmark: (id: LandmarkId) => void;
  onPing: () => void;
}

export function RadarCompass({
  telemetry,
  paletteId,
  discoveredLandmarks,
  discoveredShards,
  activeLandmarkId,
  onWarpLandmark,
  onPing,
}: RadarCompassProps) {
  const pal = WORLD_PALETTES[paletteId];
  const isLight = pal.uiTheme === "light";

  const size = 144;
  const center = size / 2;
  const maxRadius = size * 0.44;
  const scale = maxRadius / WORLD_BOUNDS;
  const unchartedPx = UNCHARTED_RADIUS * scale;

  const toRadar = (x: number, z: number) => {
    let dx = x * scale;
    let dy = z * scale;
    const mag = Math.hypot(dx, dy);
    if (mag > maxRadius) {
      dx = (dx / mag) * maxRadius;
      dy = (dy / mag) * maxRadius;
    }
    return {
      rx: center + dx,
      ry: center + dy,
    };
  };

  const probe = toRadar(telemetry.x, telemetry.z);
  const facingDeg = (-telemetry.yaw * 180) / Math.PI;
  const drifted = telemetry.isUncharted;

  return (
    <div
      className={`pointer-events-auto hidden flex-col items-center rounded-2xl border p-2.5 backdrop-blur-xl transition-colors duration-300 sm:flex ${
        isLight
          ? "border-[#161314]/15 bg-[#f7f2ea]/82 text-[#161314]"
          : "border-[#f4ede2]/15 bg-[#140e11]/78 text-[#f4ede2]"
      }`}
    >
      <div
        className={`mb-1.5 flex w-full items-center justify-between px-1 font-mono text-[9px] tracking-[0.14em] ${
          isLight ? "text-[#5a5047]" : "text-[#b6a698]"
        }`}
      >
        <span className={drifted ? "animate-signal-drift" : ""}>
          {drifted ? "SIGNAL DRIFT" : "LATENT MAP"}
        </span>
        <span style={{ color: pal.uiAccent }}>N ↑</span>
      </div>

      <div
        className={`relative overflow-hidden rounded-full border transition-all duration-500 ${
          isLight
            ? "border-[#161314]/18 bg-[#ece4d7]"
            : "border-[#f4ede2]/14 bg-[#0d090b]"
        }`}
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="absolute inset-0"
          aria-hidden="true"
        >
          {/* Inner sanctuary basin ring */}
          <circle
            cx={center}
            cy={center}
            r={size * 0.14}
            fill="none"
            stroke={isLight ? "rgba(32, 72, 213, 0.16)" : "rgba(228, 178, 105, 0.16)"}
            strokeWidth="1"
          />
          {/* Uncharted frontier boundary (dashed) */}
          <circle
            cx={center}
            cy={center}
            r={unchartedPx}
            fill="none"
            stroke={isLight ? "rgba(201, 73, 35, 0.34)" : "rgba(232, 90, 60, 0.36)"}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          {/* Outer deep drift perimeter */}
          <circle
            cx={center}
            cy={center}
            r={size * 0.45}
            fill="none"
            stroke={isLight ? "rgba(22, 19, 20, 0.12)" : "rgba(244, 237, 226, 0.1)"}
            strokeWidth="1"
          />
          {/* Subtle axis hairlines */}
          <line
            x1={center}
            y1={5}
            x2={center}
            y2={size - 5}
            stroke={isLight ? "rgba(22, 19, 20, 0.08)" : "rgba(244, 237, 226, 0.07)"}
            strokeWidth="1"
          />
          <line
            x1={5}
            y1={center}
            x2={size - 5}
            y2={center}
            stroke={isLight ? "rgba(22, 19, 20, 0.08)" : "rgba(244, 237, 226, 0.07)"}
            strokeWidth="1"
          />

          {/* Memory shards (only appear when discovered or sensed nearby) */}
          {MEMORY_SHARDS.map((shard) => {
            const found = discoveredShards.includes(shard.id);
            const dist = Math.hypot(
              telemetry.x - shard.position[0],
              telemetry.z - shard.position[2]
            );
            if (!found && dist > 48) return null;
            const pt = toRadar(shard.position[0], shard.position[2]);
            return (
              <rect
                key={shard.id}
                x={pt.rx - 2.3}
                y={pt.ry - 2.3}
                width={4.6}
                height={4.6}
                transform={`rotate(45 ${pt.rx} ${pt.ry})`}
                fill={shard.color}
                opacity={found ? 0.95 : 0.45}
              />
            );
          })}

          {/* Vessel facing cone */}
          <g transform={`translate(${probe.rx}, ${probe.ry}) rotate(${facingDeg})`}>
            <path
              d="M 0 0 L -8 -18 A 20 20 0 0 1 8 -18 Z"
              fill={pal.uiAccent}
              opacity={drifted ? 0.18 : 0.28}
            />
            <circle cx={0} cy={0} r={3.2} fill={pal.uiAccent} />
          </g>
        </svg>

        {/* Interactive sanctuary blips (dim softly when lost far outside the charted ring) */}
        {WORLD_LANDMARKS.map((lm) => {
          const pt = toRadar(lm.position[0], lm.position[2]);
          const visited = discoveredLandmarks.includes(lm.id);
          const active = activeLandmarkId === lm.id;
          return (
            <button
              key={lm.id}
              type="button"
              title={`Glide to ${lm.title}`}
              aria-label={`Glide to ${lm.title}`}
              onClick={() => onWarpLandmark(lm.id)}
              style={{
                left: `${pt.rx}px`,
                top: `${pt.ry}px`,
                backgroundColor: lm.color,
              }}
              className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300 hover:scale-150 ${
                active
                  ? "scale-125 ring-2 ring-white"
                  : drifted
                    ? "opacity-35 hover:opacity-100"
                    : visited
                      ? "opacity-95"
                      : "opacity-65"
              }`}
            />
          );
        })}
      </div>

      <div
        className={`mt-1.5 flex w-full items-center justify-between px-1 font-mono text-[9px] ${
          isLight ? "text-[#63584f]" : "text-[#9f9083]"
        }`}
      >
        <span>
          DIST {telemetry.distanceFromOrigin.toFixed(0)}m · ALT{" "}
          {telemetry.altitude.toFixed(0)}m
        </span>
        <button
          type="button"
          onClick={onPing}
          title="Emit Resonance Wave & Guiding Thread (F)"
          aria-label="Emit Resonance Wave and Guiding Thread"
          className="font-semibold transition-opacity hover:opacity-100"
          style={{ color: pal.uiAccent }}
        >
          [F]
        </button>
      </div>
    </div>
  );
}

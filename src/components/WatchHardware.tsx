import React from "react";
import Svg, { Circle, Defs, G, LinearGradient, Rect, Stop } from "react-native-svg";
import type { PhysicalButton, WatchDevice } from "../wearable/devices";

/**
 * The physical watch seen straight on, like a product photo: strap, lugs,
 * case, polished bezel, the black glass border with its minute marks, and
 * the buttons on the right. The live screen is drawn by GarminWatchFace on
 * top of the hole in the middle.
 */

export interface WatchGeometry {
  width: number;
  height: number;
  cx: number;
  cy: number;
  screenR: number;
  glassR: number;
  bezelR: number;
  caseR: number;
  btnLen: number;
  btnThick: number;
  strapW: number;
}

export function watchGeometry(px: number): WatchGeometry {
  const screenR = px / 2;
  const glassR = screenR + Math.round(px * 0.04);
  const bezelR = glassR + Math.round(px * 0.042);
  const caseR = bezelR + Math.round(px * 0.012);
  const btnLen = Math.round(caseR * 0.05);
  const btnThick = Math.round(caseR * 0.2);
  const strapW = Math.round(caseR * 0.84);
  const strapOut = Math.round(caseR * 0.42);
  // Room on both sides so the watch stays centred; buttons are on the right.
  const width = 2 * (caseR + btnLen + 8);
  const height = 2 * (caseR + strapOut);
  return { width, height, cx: width / 2, cy: height / 2, screenR, glassR, bezelR, caseR, btnLen, btnThick, strapW };
}

/** Point on a circle, angle in degrees clockwise from 12 o'clock. */
export function polar(cx: number, cy: number, r: number, deg: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

const METAL: Record<WatchDevice["finish"]["bezel"], { stops: string[]; edge: string }> = {
  steel: { stops: ["#FAFBFC", "#B4B9BF", "#EEF0F2", "#8C9198", "#DDE0E4"], edge: "#6E737A" },
  slate: { stops: ["#7C8188", "#3E4248", "#6A6F76", "#2D3035", "#5C6168"], edge: "#24272B" },
};

/** The page colour the strap ends fade into. */
export const WATCH_PAGE_BG = "#07090C";

interface Props {
  device: WatchDevice;
  /** Button drawn pushed in, for press feedback. */
  pressed: PhysicalButton | null;
}

export default function WatchHardware({ device, pressed }: Props) {
  const g = watchGeometry(device.px);
  const { cx, cy, screenR, glassR, bezelR, caseR, btnLen, btnThick, strapW } = g;
  const metal = METAL[device.finish.bezel];
  const strap = device.finish.strap;
  const id = (name: string) => `${device.id}-${name}`;
  const lugW = strapW * 1.1;
  const lugReach = caseR * 1.08;
  const fadeH = (g.height / 2 - caseR) * 0.8;
  const glassRing = glassR - screenR;

  return (
    <Svg width={g.width} height={g.height} style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={id("strap")} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={shade(strap, -0.3)} />
          <Stop offset="0.14" stopColor={shade(strap, 0.4)} />
          <Stop offset="0.5" stopColor={strap} />
          <Stop offset="0.86" stopColor={shade(strap, 0.4)} />
          <Stop offset="1" stopColor={shade(strap, -0.3)} />
        </LinearGradient>
        <LinearGradient id={id("fadeTop")} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={WATCH_PAGE_BG} stopOpacity="1" />
          <Stop offset="1" stopColor={WATCH_PAGE_BG} stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id={id("fadeBottom")} x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={WATCH_PAGE_BG} stopOpacity="1" />
          <Stop offset="1" stopColor={WATCH_PAGE_BG} stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id={id("metal")} x1="0.15" y1="0" x2="0.85" y2="1">
          {metal.stops.map((c, i) => (
            <Stop key={i} offset={i / (metal.stops.length - 1)} stopColor={c} />
          ))}
        </LinearGradient>
        <LinearGradient id={id("lug")} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={shade(strap, -0.25)} />
          <Stop offset="0.5" stopColor={shade(strap, 0.3)} />
          <Stop offset="1" stopColor={shade(strap, -0.25)} />
        </LinearGradient>
        <LinearGradient id={id("button")} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={metal.stops[3]} />
          <Stop offset="0.5" stopColor={metal.stops[0]} />
          <Stop offset="1" stopColor={metal.stops[3]} />
        </LinearGradient>
      </Defs>

      {/* Strap, with moulded grooves near the case. */}
      <Rect x={cx - strapW / 2} y={0} width={strapW} height={g.height} fill={`url(#${id("strap")})`} />
      {[1, 2].map((i) =>
        [-1, 1].map((side) => (
          <Rect
            key={`${i}${side}`}
            x={cx - strapW * 0.4}
            y={cy + side * (lugReach + i * strapW * 0.075) - 1}
            width={strapW * 0.8}
            height={2}
            rx={1}
            fill={shade(strap, -0.08)}
          />
        ))
      )}
      <Rect x={0} y={0} width={g.width} height={fadeH} fill={`url(#${id("fadeTop")})`} />
      <Rect x={0} y={g.height - fadeH} width={g.width} height={fadeH} fill={`url(#${id("fadeBottom")})`} />

      {/* Lugs: the case reaching out to hold the strap (colour-matched, like the Venu). */}
      <Rect x={cx - lugW / 2} y={cy - lugReach} width={lugW} height={lugReach * 2} rx={strapW * 0.2} fill={`url(#${id("lug")})`} />

      {/* Buttons: polished pills on the right side of the case. */}
      {device.buttons.map((b) => {
        const inset = pressed === b.button ? btnLen * 0.7 : 0;
        const p = polar(cx, cy, caseR + btnLen / 2 - 3 - inset, b.angle);
        return (
          <G key={b.button} transform={`rotate(${b.angle} ${p.x} ${p.y})`}>
            <Rect
              x={p.x - btnThick / 2}
              y={p.y - btnLen / 2 - 3}
              width={btnThick}
              height={btnLen + 6}
              rx={(btnLen + 6) / 2}
              fill={`url(#${id("button")})`}
              stroke={metal.edge}
              strokeWidth={0.75}
            />
          </G>
        );
      })}

      {/* Case and polished bezel. */}
      <Circle cx={cx} cy={cy} r={caseR} fill={metal.stops[3]} />
      <Circle cx={cx} cy={cy} r={bezelR} fill={`url(#${id("metal")})`} />
      <Circle cx={cx} cy={cy} r={bezelR - 1} fill="none" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.5} />
      <Circle cx={cx} cy={cy} r={glassR + 1.5} fill="none" stroke={metal.edge} strokeOpacity={0.8} strokeWidth={1.5} />

      {/* Black glass border with minute marks. */}
      <Circle cx={cx} cy={cy} r={glassR} fill="#060708" />
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0;
        const r0 = glassR - glassRing * 0.2;
        const len = glassRing * (major ? 0.45 : 0.25);
        const p = polar(cx, cy, r0, i * 6);
        return (
          <Rect
            key={i}
            x={p.x - (major ? 1.25 : 0.5)}
            y={p.y}
            width={major ? 2.5 : 1}
            height={len}
            fill="#8E959E"
            opacity={major ? 0.85 : 0.4}
            transform={`rotate(${i * 6} ${p.x} ${p.y})`}
          />
        );
      })}
    </Svg>
  );
}

/** Lighten (amount > 0) or darken (amount < 0) a #RRGGBB colour. */
function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

import { MathUtils } from "three";

const { clamp, lerp } = MathUtils;

export interface RidePosition {
  up: number;
  lo: number;
  t: number;
}

export interface RideLeg {
  up: number;
  lo: number;
  a: number;
  b: number;
  old?: number;
  oldUp?: boolean;
}

export interface ScenePose {
  up: number;
  lo: number;
  y0: number;
  t: number;
  close: number;
  cabin: number;
  camY: number;
  tile: number;
  old: number;
  oldUp?: boolean;
  mix: number;
  says: number;
  at: number;
  away?: boolean;
  renames?: boolean;
}

export function rideEase(t: number, start: number, end: number) {
  const x = clamp((t - start) / (end - start), 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function createRideGeometry(floorCount: number, floorHeight: number) {
  const ease = rideEase;

  function between(position: number, reducedMotion: boolean): RidePosition {
    const up = Math.min(
      reducedMotion ? Math.round(position) : Math.floor(position),
      floorCount - 2,
    );
    const t = position - up;
    return { up, lo: up + 1, t: reducedMotion ? Math.round(t) : t };
  }

  function route(destination: number, position: RidePosition): RideLeg[] {
    const { up, lo, t } = position;
    const legs: RideLeg[] = [];
    if (destination === up || destination === lo)
      return [{ up, lo, a: t, b: destination === up ? 0 : 1 }];
    const down = destination > (t < 0.5 ? up : lo);
    // Finish arriving before changing the cabin's contents near an open floor.
    if (down && t > 0.8) {
      if (t < 1) legs.push({ up, lo, a: t, b: 1 });
      legs.push({
        up: lo,
        lo: destination,
        a: 0,
        b: 1,
        old: lo + 1 < floorCount && lo + 1 !== destination ? lo + 1 : -1,
      });
    } else if (!down && t < 0.2) {
      if (t > 0) legs.push({ up, lo, a: t, b: 0 });
      legs.push({ up: destination, lo: up, a: 1, b: 0 });
    } else if (down) {
      legs.push({ up, lo: destination, a: t, b: 1, old: lo });
    } else {
      legs.push({ up: destination, lo, a: t, b: 0, old: up, oldUp: true });
    }
    return legs;
  }

  function pose(up: number, lo: number, y0: number, t: number): ScenePose {
    const y1 = y0 - floorHeight;
    const close = ease(t, 0.03, 0.2) * (1 - ease(t, 0.83, 0.97));
    const cabin = lerp(y0, y1, ease(t, 0.13, 0.86));
    return {
      up,
      lo,
      y0,
      t,
      close,
      cabin,
      camY: lerp(y0, y1, ease(t, 0.17, 0.9)),
      tile: cabin < y0 - 3.5 ? lo : up,
      old: -1,
      mix: 1,
      says: lo,
      at: -1,
    };
  }

  function at(position: number, reducedMotion: boolean) {
    const { up, lo, t } = between(position, reducedMotion);
    return pose(up, lo, -up * floorHeight, t);
  }

  return {
    at,
    between,
    duration: (leg: RideLeg) => 2.5 * Math.abs(leg.b - leg.a) ** 0.6,
    ease,
    pose,
    route,
  };
}

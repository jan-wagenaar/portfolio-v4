import { MathUtils } from "three";
import { createRideGeometry } from "./rideGeometry";
import type { RideLeg, RidePosition } from "./rideGeometry";

interface Ride {
  legs: RideLeg[];
  k: number;
  s: number;
  wait: number;
  from: number;
  at: number;
  to: number;
  rate: number;
  now: RidePosition;
  back: number;
  mixing?: boolean;
  next?: [number, boolean];
}

interface Glide {
  from: number;
  to: number;
  off: number;
  t0: number;
  T: number;
}

interface FloorCopy {
  id: string;
  s: HTMLElement;
  el: HTMLElement;
}

interface NavigationOptions {
  root: HTMLElement;
  still: MediaQueryList;
  copies: readonly FloorCopy[];
  tileOut: (index: number) => number;
  contextLost: () => boolean;
  floorHeight: number;
}

const { clamp, lerp, smoothstep } = MathUtils;

export function createSceneNavigation({
  root, still, copies, tileOut, contextLost, floorHeight: H,
}: NavigationOptions) {
  const N = copies.length;
  const geometry = createRideGeometry(N, H);
  const { ease, pose, route, duration: time } = geometry;
  const between = (position: number) => geometry.between(position, still.matches);
  const byScroll = (position: number) => geometry.at(position, still.matches);
  let leg = 1000;
  /* ---------- scroll ---------- */
  // The page only listens: while someone scrolls, nothing here moves the scrollbar. `home` is the floor the lift stands on or
  // heads for, `zero` the scroll position that belongs to it, and `cur` what you see: home plus how far you scrolled since.
  // A ride plays on its own clock between any two floors; once the visitor lets go, the scrollbar glides after it.
  // `calm`: arrived without a ride, so nothing on the tile is still on its way.
  let calm = true,
    dirty = true,
    cur = 0,
    goal = 0,
    last = 0,
    moving = 0,
    ride: Ride | null = null,
    glide: Glide | null = null,
    riding = false;
  let home = 0,
    zero = 0,
    seen = 0,
    way = 0,
    wheelAt = 0,
    quiet = 0,
    checked = 0,
    against = 0,
    touching = false,
    dragging = false,
    ended = true,
    chosen = false;
  const timeline = CSS.supports("animation-timeline: scroll()"),
    hasEnd = "onscrollend" in window;
  const read = () => clamp(scrollY / leg, 0, N - 1),
    jumpTo = (top: number) => {
      scrollTo({ top, behavior: "instant" });
      seen = read();
    };
  const setHash = (i: number) => history.replaceState(null, "", `#${copies[i].id}`);
  // `chosen`: this floor was picked by click or key. Only a new scroll gesture may change that, not the tail of the previous one.
  const pick = (b: number) => {
    go(b);
    chosen = true;
  };

  const MIX = 0.32;
  // `back` is the floor to return to when the visitor changes their mind halfway.
  function go(b: number, smooth = true, back = -1) {
    const wait = ride ? ride.wait : 0.45 * tileOut(home);
    setHash(b);
    glide = null;
    home = b;
    against = way = 0;
    chosen = false;
    if (still.matches || !smooth) {
      ride = null;
      cur = goal = zero = b;
      jumpTo(b * leg);
      calm = dirty = true;
      return;
    }
    // One floor is still dissolving into another: let that finish first.
    if (ride?.mixing) {
      ride.next = [b, !!back];
      return;
    }
    const from = ride ? ride.at : cur,
      v = ride ? ride.now : between(cur);
    // `wait`: what lies outside the lantern comes in before it shuts.
    ride = {
      legs: route(b, v),
      k: 0,
      s: 0,
      wait,
      from,
      at: from,
      to: b,
      rate: ride ? ride.rate : 1,
      now: v,
      back,
    };
    cur = goal = b;
  }
  function advance(dt: number) {
    if (!ride) throw new Error("Cannot advance without an active ride.");
    const step = dt * ride.rate,
      held = Math.min(step, ride.wait);
    ride.wait -= held;
    ride.s += step - held;
    const L = ride.legs[ride.k],
      T = time(L),
      u = T ? Math.min(1, ride.s / T) : 1,
      t = lerp(L.a, L.b, 0.55 * u + 0.45 * u * u * (3 - 2 * u));
    let { up, lo, old = -1, oldUp } = L,
      mix = Math.min(1, ride.s / MIX);
    // Going up, the floor we left makes room for the one that really is below.
    const rest = u >= 1 ? ride.s - T : 0,
      tail = L.b === 0 && lo !== up + 1;
    if (tail && rest > 0) {
      old = lo;
      lo = up + 1;
      oldUp = false;
      mix = Math.min(1, rest / MIX);
    }
    const s = pose(up, lo, (L.b ? 1 - L.lo : -L.up) * H, t);
    if (old >= 0 && mix < 1)
      Object.assign(s, { old, oldUp, mix: smoothstep(mix, 0, 1) });
    ride.mixing = old >= 0 && mix < 1;
    s.away = ride.to !== s.tile;
    s.says = L.b ? lo : up + 1;
    s.renames = !!L.b && s.mix < 1;
    const c = (x: number) => ease(x, 0.13, 0.86),
      all =
        ride.legs.length > 1 && ride.k === 0
          ? 0
          : (c(t) - c(L.a)) / (c(L.b) - c(L.a) || 1);
    ride.at = s.at = lerp(ride.from, ride.to, clamp(all, 0, 1));
    ride.now = { up, lo, t };
    if (ride.next && !ride.mixing) go(...ride.next);
    else if (u >= 1 && (!tail || mix >= 1)) {
      if (++ride.k < ride.legs.length) ride.s = 0;
      else {
        ride = null;
        zero = read();
        dirty = true;
      }
    }
    return s;
  }

  // A quarter of the way to the next floor the lift takes over and finishes the ride. Before that it sinks back, so it never hangs
  // between floors. Whoever scrolls on during a ride simply goes further: the lift heads for the floor the scrollbar is at.
  const COMMIT = 0.25,
    GAP = 180;
  function settle(now: number) {
    const y = read(),
      moved = y - seen;
    seen = y;
    // Rest is counted in frames: after a stutter the wheel may still be turning without this page knowing yet.
    quiet += Math.min(34, now - checked);
    checked = now;
    if (moved && !glide) {
      way = Math.sign(moved);
      quiet = 0;
    }
    if (still.matches) {
      if (ride) {
        go(home, false);
        return;
      }
      zero = home = Math.round(y);
      return;
    }
    if (ride) zero = y;
    if (chosen && (touching || dragging)) chosen = false;
    if (glide || touching || dragging) return;
    const off = y - zero,
      past = y - home,
      edge = y <= 0 ? 0 : y >= N - 1 ? N - 1 : -1;
    if (ride) {
      if (
        !chosen &&
        !ride.next &&
        Math.sign(past) === way &&
        Math.abs(past) >= 0.5
      )
        return go(
          clamp(Math.round(y), 0, N - 1),
          true,
          clamp(Math.round(y) - way, 0, N - 1),
        );
    } else if (!chosen && Math.abs(off) >= COMMIT)
      return go(
        clamp(
          home + Math.sign(off) * Math.max(1, Math.round(Math.abs(off))),
          0,
          N - 1,
        ),
        true,
        home,
      );
    else if (!chosen && edge >= 0 && edge !== home && moved)
      return go(edge, true, home);
    // Hands off: bring the scrollbar to where the lift is or is going.
    if (Math.abs(past) * leg < 0.6) {
      if (!ride) {
        zero = home;
        if (ended) chosen = false;
      }
      return;
    }
    const sinks = Math.abs(off) * leg > 0.6;
    if (quiet > (ended ? (sinks ? 700 : 150) : 1500))
      glide = {
        from: scrollY,
        to: home * leg,
        off: ride ? 0 : off,
        t0: now,
        T: ride
          ? clamp(
              ((ride.legs
                .slice(ride.k)
                .reduce((a, L) => a + time(L), ride.wait) -
                ride.s) *
                1000) /
                ride.rate,
              600,
              4000,
            )
          : Math.min(2200, 700 + 1200 * Math.abs(past)),
      };
  }
  function follow(now: number) {
    if (!glide) throw new Error("Cannot follow without an active glide.");
    const u = clamp((now - glide.t0) / glide.T, 0, 1),
      e = u * u * (3 - 2 * u);
    jumpTo(lerp(glide.from, glide.to, e));
    zero = read() - glide.off * (1 - e);
    if (u >= 1) {
      glide = null;
      ended = true;
      zero = ride ? zero : home;
    }
  }
  // Another push the same way hurries the lift along, a push the other way sends it back.
  function nudge(dir: number, fresh: boolean, amount: number) {
    if (!ride) return;
    if (dir === Math.sign(ride.to - ride.at)) {
      against = 0;
      if (fresh) ride.rate = 2.1;
    } else if (ride.back >= 0 && !ride.next && (against += amount) > 40)
      go(ride.back, true, ride.to);
  }
  addEventListener(
    "scroll",
    () => {
      if (hasEnd && !glide) ended = false;
    },
    { passive: true },
  );
  addEventListener("scrollend", () => {
    ended = true;
    dragging = false;
  });
  addEventListener(
    "wheel",
    (e) => {
      const now = performance.now(),
        fresh = now - wheelAt > GAP;
      wheelAt = now;
      quiet = 0;
      if (!e.deltaY || e.ctrlKey) return;
      if (fresh) chosen = false;
      glide = null;
      nudge(
        Math.sign(e.deltaY),
        fresh,
        Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1),
      );
    },
    { passive: true },
  );
  let touchY = 0;
  addEventListener(
    "touchstart",
    (e) => {
      touching = true;
      glide = null;
      touchY = e.touches[0].clientY;
      against = 0;
    },
    { passive: true },
  );
  addEventListener(
    "touchmove",
    (e) => {
      const dy = touchY - e.touches[0].clientY;
      if (Math.abs(dy) < 24) return;
      touchY = e.touches[0].clientY;
      nudge(Math.sign(dy), true, 41);
    },
    { passive: true },
  );
  // Dragging the scrollbar: let go first, then the lift moves.
  addEventListener(
    "pointerdown",
    (e) => {
      glide = null;
      chosen = false;
      dragging = e.pointerType === "mouse" && e.clientX >= root.clientWidth;
    },
    { passive: true },
  );
  for (const e of ["pointerup", "pointermove"] as const)
    addEventListener(
      e,
      (ev) => {
        if (dragging && !ev.buttons) dragging = false;
      },
      { passive: true },
    );
  const KEYS: Record<string, number> = {
    ArrowDown: 1,
    PageDown: 1,
    " ": 1,
    ArrowUp: -1,
    PageUp: -1,
    Home: -N,
    End: N,
  };
  addEventListener("keydown", (e) => {
    const step = KEYS[e.key] * (e.key === " " && e.shiftKey ? -1 : 1);
    if (
      !root.classList.contains("live") ||
      !step ||
      still.matches ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !(e.target instanceof Element) ||
      e.target.closest(
        'a,button,summary,input,textarea,select,[contenteditable="true"]',
      )
    )
      return;
    e.preventDefault();
    if (e.repeat && ride) return;
    const at = ride ? ride.to : home,
      to = clamp(at + step, 0, N - 1);
    if (to !== at) pick(to);
  });
  for (const e of ["touchend", "touchcancel"] as const)
    addEventListener(
      e,
      (ev) => {
        touching = ev.touches.length > 0;
      },
      { passive: true },
    );
  addEventListener("click", (e) => {
    if (
      !root.classList.contains("live") ||
      contextLost() ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      !(e.target instanceof Element)
    )
      return;
    const a = e.target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a || a.target || a.hasAttribute("download")) return;
    const i = copies.findIndex((c) => c.id === a.hash.slice(1));
    if (i < 0) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, "", a.hash);
    pick(i);
    copies[i].el.querySelector<HTMLElement>("h1,h2")?.focus({ preventScroll: true });
  });
  addEventListener("popstate", () => {
    if (!root.classList.contains("live")) return;
    const i = copies.findIndex((c) => `#${c.id}` === location.hash);
    go(Math.max(i, 0), false);
  });
  still.addEventListener("change", () => {
    if (still.matches && root.classList.contains("live")) go(home, false);
  });
  document.addEventListener("focusin", (e) => {
    if (!root.classList.contains("live")) return;
    const i = copies.findIndex((c) => e.target instanceof Node && c.s.contains(e.target));
    if (i >= 0 && i !== home && !ride) go(i, false);
  });

  function step(now: number, power: number) {
    settle(now);
    const idle = moving <= 0 && !dirty && power >= 1 && !ride;
    if (idle && now - last < 30) return null;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (glide) follow(now);
    goal = still.matches
      ? read()
      : ride
        ? ride.to
        : clamp(home + read() - zero, 0, N - 1);
    const d = goal - cur;
    if (ride) moving = 12;
    else {
      cur =
        still.matches || Math.abs(d) < 0.00015
          ? goal
          : cur + d * (1 - Math.exp(-dt * 10));
      moving = Math.abs(d) > 0.0002 || glide ? 12 : moving - 1;
    }
    dirty = false;
    const shot = ride ? advance(dt) : byScroll(cur);
    const apart = !!ride || Math.abs(zero - home) * leg > 1;
    if (apart !== riding) {
      riding = apart;
      root.classList.toggle("riding", riding);
      if (timeline && !riding) root.classList.remove("top", "bottom");
    }
    return { dt, shot };
  }

  return {
    get position() { return cur; },
    get destination() { return home; },
    get rideTarget() { return ride?.to ?? null; },
    get calm() { return calm; },
    setLeg(value: number) { leg = value; dirty = true; },
    wake() { dirty = true; moving = Math.max(moving, 3); },
    keepMoving() { moving = Math.max(moving, 3); },
    markActive() { calm = false; },
    start(now: number) { last = now; },
    resize() {
      glide = null;
      jumpTo(home * leg);
      zero = ride ? zero : home;
    },
    initialize() {
      const first = copies.findIndex((c) => `#${c.id}` === location.hash);
      if (first > 0) go(first, false);
      else home = zero = Math.round(read());
    },
    initialPose() { return byScroll(cur); },
    setHash,
    step,
  };
}

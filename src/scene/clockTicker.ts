import type { Object3D } from "three";

type ClockHands = readonly [Object3D, Object3D, Object3D];

export function createClockTicker(hands: readonly ClockHands[], reducedMotion: MediaQueryList) {
  const inAmsterdam = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Amsterdam",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  let offset = 0;
  let offsetAt = -1;

  return function tick() {
    const ms = Date.now();
    const min = Math.floor(ms / 6e4);
    if (min !== offsetAt) {
      offsetAt = min;
      const parts = Object.fromEntries(
        inAmsterdam.formatToParts(ms).map((part) => [part.type, +part.value]),
      );
      offset =
        parts.hour * 3600 +
        parts.minute * 60 +
        parts.second -
        (Math.floor(ms / 1000) % 86400);
    }
    const now = (((ms / 1000) % 86400) + offset + 86400) % 86400;
    const sec = Math.floor(now);
    const q = Math.min(1, (now - sec) / 0.16);
    const second = sec - 1 + q + 0.5 * Math.sin(q * Math.PI) * (1 - q);
    for (const [hour, minute, seconds] of hands) {
      hour.rotation.x = (-sec / 43200) * Math.PI * 2;
      minute.rotation.x = (-sec / 3600) * Math.PI * 2;
      seconds.rotation.x = (-second / 60) * Math.PI * 2;
      seconds.visible = !reducedMotion.matches;
    }
  };
}

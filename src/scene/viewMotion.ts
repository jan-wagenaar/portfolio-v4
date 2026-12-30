export function createViewMotion() {
  let how = 0;
  let howVelocity = 0;
  const pan = { r: 0, u: 0, vr: 0, vu: 0 };

  return function update(
    target: { how: number; r: number; u: number },
    dt: number,
    reducedMotion: boolean,
  ) {
    if (reducedMotion) {
      how = target.how;
      howVelocity = 0;
      pan.r = target.r;
      pan.u = target.u;
      return { how, r: pan.r, u: pan.u, moving: false };
    }
    howVelocity += ((target.how - how) * 42 - howVelocity * 13) * dt;
    how += howVelocity * dt;
    for (const [position, velocity] of [["r", "vr"], ["u", "vu"]] as const) {
      pan[velocity] += ((target[position] - pan[position]) * 42 - pan[velocity] * 13) * dt;
      pan[position] += pan[velocity] * dt;
      if (Math.abs(target[position] - pan[position]) < 0.002 && Math.abs(pan[velocity]) < 0.01) {
        pan[position] = target[position];
        pan[velocity] = 0;
      }
    }
    return { how, r: pan.r, u: pan.u, moving: !!(pan.vr || pan.vu) };
  };
}

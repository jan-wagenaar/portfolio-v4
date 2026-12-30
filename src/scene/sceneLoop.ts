export function startSceneLoop(
  frame: (time: number) => boolean,
  fail: (message: string, error: unknown) => void,
  stopped: () => boolean,
) {
  function tick(time: number) {
    if (stopped()) return;
    try {
      if (document.hidden || frame(time)) requestAnimationFrame(tick);
    } catch (error) {
      fail("Office scene failed; showing the stills.", error);
    }
  }
  requestAnimationFrame(tick);
}

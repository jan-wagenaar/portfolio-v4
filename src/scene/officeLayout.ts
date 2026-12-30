export function officeLayout() {
  const root = document.documentElement;
  const width = root.clientWidth;
  const height = innerHeight;
  const narrow = width / height < 1.12 || (width < 760 && height > 520);
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const view = narrow
    ? clamp(
        (height / width) * 5,
        height < 720 ? 11.9 + Math.max(0, 664 - height) / 70 : 7.6,
        height < 720 ? 14 : 11,
      )
    : width / height < 1.5
      ? 10.2
      : 8.6;
  const px = height / view;
  const layout = {
    narrow,
    view,
    px,
    cR: narrow ? 2.92 : 2.97 - (0.235 * view * width) / height,
    cU: narrow ? view / 2 - 2.79 - 84 / px : -0.72,
    leg: Math.round(height * (narrow ? 1.7 : 1.9)),
  };
  root.classList.toggle("narrow", narrow);
  for (const [name, value] of Object.entries({
    "--px": `${px}px`,
    "--cr": layout.cR,
    "--cu": layout.cU,
    "--leg": `${layout.leg}px`,
    "--vh": `${height}px`,
  }))
    root.style.setProperty(name, String(value));
  return layout;
}

export type StrokePoint = {
  x: number;
  y: number;
  pressure?: number;
};

export type BrushOptions = {
  color: string;
  size: number;
};

export type BrushDab = {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const round = (value: number) => Math.round(value * 1000) / 1000;

export function dabForPoint(point: StrokePoint, brush: BrushOptions): BrushDab {
  const pressure = clamp(point.pressure ?? 0.8, 0.15, 1);
  return {
    x: round(point.x),
    y: round(point.y),
    radius: round((brush.size * pressure) / 2),
    color: brush.color,
    alpha: round(0.5 + pressure * 0.3),
  };
}

export function sampleStrokeDabs(
  from: StrokePoint,
  to: StrokePoint,
  brush: BrushOptions,
): BrushDab[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  const spacing = Math.max(1.5, brush.size * 0.42);
  const steps = Math.max(1, Math.ceil(distance / spacing));
  const dabs: BrushDab[] = [];

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const pressure =
      (from.pressure ?? 0.8) + ((to.pressure ?? 0.8) - (from.pressure ?? 0.8)) * t;
    dabs.push(
      dabForPoint(
        {
          x: from.x + dx * t,
          y: from.y + dy * t,
          pressure,
        },
        brush,
      ),
    );
  }

  return dabs;
}

// Tricycle colors by franchise town (docs/TOWN_RULES.md). Each municipality paints its
// tricycles one color, so passengers can tell which town a tricycle is franchised in.
// The list matches TRICYCLE_COLORS in api/features_service.php.

const SWATCHES: Record<string, string> = {
  yellow: '#F2C230',
  orange: '#E8782A',
  red: '#C8352E',
  maroon: '#7A2333',
  pink: '#E27BA6',
  violet: '#7A55B5',
  blue: '#2F6FC0',
  green: '#2F8A4E',
  white: '#FFFFFF',
  silver: '#B8BEC6',
  black: '#222222',
};

export function tricycleColorName(color: string | null | undefined): string | null {
  if (!color) return null;
  return color.charAt(0).toUpperCase() + color.slice(1);
}

export function tricycleSwatch(color: string | null | undefined): string | null {
  return color ? SWATCHES[color] ?? null : null;
}

/** A round swatch of the town's tricycle color; a dashed ring while the color isn't set. */
export function TricycleColorDot({ color, size = 12 }: { color: string | null | undefined; size?: number }) {
  const swatch = tricycleSwatch(color);
  return (
    <span
      aria-hidden="true"
      className={`tricycle-dot${swatch ? '' : ' tricycle-dot--unset'}`}
      style={{ width: size, height: size, background: swatch ?? 'transparent' }}
    />
  );
}

/** "Blue tricycle · Madrid": what a passenger looks for when the driver arrives. */
export function TricycleColorChip({ color, town, className = '' }: { color: string | null | undefined; town: string | null | undefined; className?: string }) {
  if (!town) return null;
  const name = tricycleColorName(color);
  return (
    <span className={`tricycle-chip ${className}`}>
      <TricycleColorDot color={color} />
      {name ? `${name} tricycle · ${town}` : `${town} tricycle`}
    </span>
  );
}

// Build-time switches allow individual primitives to keep their V2 treatment.
const legacy = new Set(
  process.env.EXPO_PUBLIC_UI_V2_COMPONENTS?.split(',').map((name) =>
    name.trim(),
  ),
);
export function classicComponent(name: string) {
  return legacy.has(name);
}

# Design tokens

Ocean State colors are defined once in `src/app/globals.css` and exposed to Tailwind through `@theme inline`. Components should use the token classes (`bg-background`, `text-foreground`, `border-border`, `text-primary`, and so on) rather than hex values or Tailwind palette shades.

## Where to change the palette

1. Edit the light values in `:root`.
2. Edit the dark values in `.dark`.
3. Leave component class names alone.

A flat palette is a token edit: set `--glow` close to the background and the shell gradients and glows flatten with it.

## Tokens

| Token | Role |
| --- | --- |
| `background` | Page background |
| `foreground` | Primary text |
| `card` / `surface` | Cards and raised panels |
| `muted` / `muted-foreground` | Quiet fills and secondary text |
| `border` | Hairlines and rings |
| `primary` | Links, icons, and key actions |
| `accent` | Secondary brand teal |
| `secondary` | Soft page wash |
| `emphasis` / `emphasis-foreground` | Dark filled controls in light theme |
| `selected` / `selected-foreground` | Active shore and nav chips |
| `glow` | Cyan highlight and shell glow |
| `ocean` / `tide` | Live ocean and tide card washes |
| `chip` / `chip-foreground` | Category pills |
| `live` | Live observation state |
| `forecast` | Forecast state |
| `warning` | Caution |
| `alert` / `alert-foreground` / `alert-wash` | Marine advisories |
| `danger` | Errors and unavailable status |
| `success` | Healthy status |
| `destructive` | Destructive actions |
| `wind-light` … `wind-wild` | Five-step wind speed scale |
| `wind-*-wash` | Forecast cell wash for each wind step |
| `rain` / `rain-wash` | Rain row color |
| `swell-wash` / `gust-wash` | Swell and gust row washes |
| `day-band-1` … `day-band-4` | Alternating forecast day columns |
| `shadow` | Elevation color used by card shadows |

Existing shadcn names (`background`, `foreground`, `primary`, `muted`, `border`, `accent`, `destructive`) were reused.

## Literals that cannot be CSS

`src/lib/brand-colors.ts` holds the few hex values required by viewport `themeColor`, the web manifest, generated icons, and the pre-CSS background in `layout.tsx`. Keep those in that file.

## Check

`npm test` includes `tests/design-tokens.test.ts`, which fails if a component or stylesheet outside `globals.css` and `brand-colors.ts` introduces a new hex or `rgb()` color.

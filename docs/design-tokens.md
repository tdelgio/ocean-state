# Design tokens

Ocean State colors are defined once in `src/app/globals.css` and exposed to Tailwind through `@theme inline`. Components should use the token classes (`bg-background`, `text-foreground`, `border-border`, `text-primary`, and so on) rather than hex values or Tailwind palette shades.

## Drop in a new palette

Edit the five inputs at the top of `:root` in `src/app/globals.css`:

```css
--palette-ink: #2B2F33;
--palette-primary: #176087;
--palette-accent: #176087;
--palette-light: #F3F4F5;
--palette-neutral: #565D64;
```

Light and dark brand and neutral tokens are derived from those five inputs. Dark mode also has two lift colors, because mixing the light-theme blues cannot produce the current dark primary and filled controls:

```css
--palette-primary-dark: #5AAED6;
--palette-fill-dark: #2A8CBE;
```

Change the two dark lifts only when the dark blues need to move independently. Leave warning, danger, success, wind, rain, and alert colors distinct so those meanings stay stable. Card and inner-panel shadows are the `--elevation-card` and `--elevation-inner` tokens.

The first paint, viewport `themeColor`, and manifest still use `src/lib/brand-colors.ts`. Update those literals to the new background colors when you swap a palette.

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
| `wave-small` … `wave-huge` | Five-step wave height scale for Live readings |
| `wind-*-wash` | Forecast cell wash for each wind step |
| `rain` / `rain-wash` | Rain status color |
| `rain-forecast` | Muted lilac rain text in the forecast outlook table |
| `swell-wash` / `gust-wash` | Swell and gust row washes |
| `day-band-1` … `day-band-4` | Alternating forecast day columns |
| `panel` | Inner data-group surface inside a card |
| `shadow` | Elevation color used by card shadows |
| `elevation-card` / `elevation-inner` | Faint outer-card and inner-panel shadows |

Existing shadcn names (`background`, `foreground`, `primary`, `muted`, `border`, `accent`, `destructive`) were reused.

## Wave height bands

Live wave heights use buoy/swell feet, cool when small and warmer as the height grows:

| Band | Height | Light | Dark |
| --- | --- | --- | --- |
| `wave-small` | under 3 ft | `#0F6E86` | `#67D8EE` |
| `wave-moderate` | 3 ft to under 6 ft | `#0F766E` | `#5EEAD4` |
| `wave-solid` | 6 ft to under 10 ft | `#B45309` | `#F0B35A` |
| `wave-large` | 10 ft to under 15 ft | `#C2410C` | `#FB9270` |
| `wave-huge` | 15 ft and up | `#B42318` | `#F28B82` |

A range such as `4-6 ft` uses the larger number. The forecast outlook swell row uses this scale. Tide heights do not.

## Literals that cannot be CSS

`src/lib/brand-colors.ts` holds the few hex values required by viewport `themeColor`, the web manifest, generated icons, and the pre-CSS background in `layout.tsx`. Keep those in that file.

## Check

`npm test` includes `tests/design-tokens.test.ts`, which fails if a component or stylesheet outside `globals.css` and `brand-colors.ts` introduces a new hex or `rgb()` color.

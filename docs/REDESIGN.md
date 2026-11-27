# Material 3 Expressive redesign

Tracks the 1.1.0 redesign. One row per screen; a screen is done when it
matches the mockup, every route it links to works, and `npm run verify`
passes.

Source of truth is the mockup's own Foundations page: seed `#006C49`,
Roboto, and shapes that carry meaning.

## Decisions

| | |
| --- | --- |
| Navigation | Four tabs, unchanged. Profile stays a stack route reached from the avatar — the mockup's fifth item is not adopted. |
| Schemes | Screens built against a typed interface with seed content. Backend module and data source land separately. |
| Branch | `release/v1.1.0`, PR #24. Nothing merges until 1.0.1 ships. |

## Phases

1. **Tokens** — colour, type, shape, motion. Done.
2. **Components** — shared pieces every screen uses. Done.
3. **Screens** — the table below.
4. **Motion** — spring tokens applied to transitions and press states.

## Screens

| # | Mockup | Route | Status |
| --- | --- | --- | --- |
| 01 | Home | `(tabs)/dashboard/index` | conditions + nutrients done; app bar, field chips, scheme card left |
| 02 | AI Scanner | `(tabs)/scan/index` | to do |
| 03 | Diagnosis | `(tabs)/scan/result` | to do |
| 04 | Sahayak | `sahayak` | to do |
| 05 | My Farms | `(tabs)/farm/index` | to do |
| 06 | Live Mandi | `(tabs)/community/index` · mandi segment | to do |
| 07 | Add a crop | `crops/index` | done |
| 08 | Add a crop · India map | `crops/index` · map mode | done |
| 09 | Soil health | `soil-report` | to do |
| 10 | Weather record | `weather-report` | to do |
| 11 | Crop burning | `fires/index` | to do |
| 12 | Crop health | `crop-health/index` | to do |
| 13 | Government schemes | `schemes/index` — new | to do |
| 14 | Scheme detail | `schemes/[id]` — new | to do |
| 15 | Profile | `profile/index` | to do |

## Not in the mockup

Redesigned only so far as the tokens carry them; no layout work planned:
auth (4), onboarding (4), `alerts`, `root-zone`, `legal` (3), `profile/edit`,
`profile/security`, `profile/blocked`, `farm/fields`, `farm/map`.

## Components

| Component | Used by |
| --- | --- |
| `features/shapes` — 7 Expressive shapes | nutrients, badges, FABs |
| `ui/WavyProgress` | conditions card, soil health |
| `ui/ButtonGroup` — connected buttons | Live Mandi, My Farms, Add a crop |
| `insight/ConditionsCard` | Home |
| `insight/NutrientCard` | Home, soil health |
| `navigation/FloatingTabBar` | every tab |

## Known carry-overs

- `react-native-worklets` is pinned to `0.7.0`, above Expo SDK 54's `0.5.1`.
  Reanimated 4.1.7 supports `0.5 - 0.8`, but Expo did not test this pairing —
  confirm with an EAS build before shipping.
- The repo is not yet reformatted by Biome. One command, its own commit.

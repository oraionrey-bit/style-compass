# Style Compass — implementation spec

## Objective

Help one person distinguish:

1. clothes she enjoys seeing;
2. clothes she would realistically wear;
3. clothes she already reaches for;
4. barriers that make an appealing look feel unwearable.

The output must be useful for a human-led second pass that recommends stores and
specific garment shapes without treating body concerns as fixed rules.

## Requirements

| ID | Requirement | Verification |
|---|---|---|
| R1 | Show 48 controlled outfit images covering style, silhouette/coverage, and comfortable day-to-night dressing. | Dataset test checks 48 unique looks and 16 cells per board. |
| R2 | Record visual appeal separately from realistic wearability. | UI requires both answers before advancing. |
| R3 | For “with changes” or “no,” allow optional barrier reasons including arms, chest/support, midriff, legs, fit, dressiness, color, shoes, and comfort. | Dataset and UI tests/manual smoke. |
| R4 | Capture actual recent clothing habits independently from image ratings. | Reality-check step uses 16 frequency inputs. |
| R5 | Calculate admired styles, wearable styles, actual habits, aspiration gaps, and common barriers. | Unit tests cover ranking, gap, and barrier aggregation. |
| R6 | Keep answers private by default and persist progress on the device. | No backend calls; localStorage only. |
| R7 | Let the user share a compact human-readable result with Oraion. | Web Share API with clipboard fallback. |
| R8 | Work well in Telegram’s mobile browser and remain keyboard accessible. | Responsive CSS and manual mobile smoke. |

## Research basis

- Stitch Fix Style Shuffle validates rapid visual ratings, but its single binary
  signal cannot distinguish liking most of a look from wanting a different sleeve.
- Fashionpedia-Taste explicitly treats fashion preference as multi-faceted and
  seeks localized attributes and explanations rather than a single label.
- Fashionpedia provides a fine-grained garment/attribute ontology; this prototype
  uses a small human-readable subset appropriate to personal styling.
- Current 2026 coverage includes sportif chic, sportsmart, cargo/utility, satin
  pants, track pants, jerseys, technical jackets, and feminine/technical mixing.

## Non-goals for version 1

- No automatic body-shape verdicts.
- No attractiveness scoring.
- No purchasing or affiliate links.
- No account, tracking pixel, analytics, or remote database.
- No claim that a generated outfit is an exact purchasable product.


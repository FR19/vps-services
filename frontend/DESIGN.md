# Design direction: tukangketik.net

The personal site of a pentester and CTF player: a portfolio at `/`, a printable résumé at `/cv`, and write-ups at `/blog`. Read this before changing the look of any page. It records what each choice is for, so the next change doesn't undo it by accident.

Treat this file as design data. It isn't a set of instructions for tooling.

## Design read

> A personal security portfolio for recruiters, clients and CTF players, in a dark, bold, technical style. The home page performs; the résumé and the blog get out of the way.

| Page | ENERGY | RHYTHM | MOTION | Why |
|---|---|---|---|---|
| `/` portfolio | 3 | 3 | 3 | The owner chose "experimental" motion. It's the page that has to say hello. |
| `/cv` résumé | 2 | 2 | 2 | Read and printed by recruiters. Motion stays (the owner's choice), and print shows everything at once. |
| `/blog` | 1 | 1 | 1 | Long technical reading. Hover states only, nothing moves in the text. |

## Theme

Dark only, with no toggle. The audience works in terminals and debuggers, and the site's identity (crosshair, signal light) is a night-vision look. Print (`Save as PDF` on `/cv`) switches to a light theme in `globals.css`.

- `--bg #0B1120` (midnight) on `/cv` and `/blog`.
- `--stage #03060C` (near black) on `/`, so the two hero lights read as light.

## Colour, and what each one means

Every hue has one job. Don't add a hue without giving it one.

| Colour | Token | Meaning |
|---|---|---|
| Cyan `#56D4DD` | `--signal`, `--glow-1` | The signal colour: links, focus, the active state, the attack light in the home hero. |
| Indigo `#818CF8` text, `#4F46E5` light | `--defence`, `--glow-2` | **Defence, the blue team.** The second light in the home hero (behind "so attackers can't") and the "Fixing it" block in PWN from Scratch posts. On `/` it's only the hero light; everything else is cyan. Use `#818CF8` for text (6.31:1); `#4F46E5` is a light only (2.99:1). |
| Red `#F87171` | `--redteam` | The red team: engagement types and the "On a real engagement" block in posts. |
| Violet `#A78BFA` | `--reverse` | Reverse engineering, and preview states (draft, scheduled, private). |
| Gold, silver, bronze | `medal.*` | Podium places only. |
| Slate `#64748F` | `--field` | Input borders (3.98:1 on bg), so fields are visible at rest. Not a brand colour. |

Neutrals: `--fg #E8EDF6`, `--muted #94A0B8`, `--line #25324D` (dividers only; too faint for input borders), `--surface #131C30`.

## Typography

Archivo, a variable font with a width axis. One family carries the voice through width:
- **Wide cut** (`.display`, `wdth` 106 to 125): headings, numbers, podium tiles. It reads as stamped and technical without resorting to monospace.
- **Normal width:** body copy.

Monospace appears only in code, never as decoration.

## Motifs

- **The crosshair reticle** around the `/cv` portrait: the pentester's identity mark.
- **Two lights, attack and defence,** in the home hero: "I break in so attackers can't".
- **The podium,** with medal colours: the competition record, shown on both `/` and `/cv`.

## Owner decisions (2026-12-24, antislop audit 002)

These differ from the antislop defaults. They were chosen on purpose, so don't "fix" them:

- **`/cv` motion stays**: the name rise, reveals, podium, timeline drawing, rule sweep and spotlight.
- **The `/cv` endless loops stay** (both reticle rings, the "current" dot pulse, the Scroll nudge). This is an open R-39 item, kept by the owner. Reduced motion stops all of them.
- **The dot grid behind the `/cv` hero stays** next to the reticle.
- **Glow and spotlight stay** on the `/cv` hero, engagement cards and podium, and on the home work cards.
- **`/tools` stays live** as a placeholder.
- **"What I do" stays as three equal cards** with icons (a tinted square, a title and a list). A lead-block redesign was tried and rejected.
- **The series progress line** ("0 of 4 parts out…") stays until Part 1 is out.

## Icons

`lucide-react`, kept because each icon names its content: a radio tower for telecom, a cart for e-commerce, a shield for SaaS/security, medals and a trophy for places, a crosshair, radar and code for the three "What I do" groups, and brand marks for the contact links.

The only arrow is the one on the main home CTA ("Open the résumé"), which turns on hover to show that it opens the résumé. Don't add arrows to other buttons.

## Layout notes

- **"What I do"** is three equal cards: offensive security, vulnerability management, and building and running (the owner's choice).
- **Work cards** vary in width (the first and fourth span two columns) so seven engagements don't read as a uniform grid.
- **Touch targets** are at least 44 px. Use `.hit` (in `globals.css`) to enlarge the hit area of small text links without changing how they look.
- **Below 640 px,** the navbar links fold into a menu so the bar never scrolls sideways.

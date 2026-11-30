# Responsive Breakpoint Contract

The site uses a small set of canonical breakpoints. New rules should use these
names unless a component genuinely needs a different content-driven width.

## Canonical widths

| Width | Role | Owner |
| --- | --- | --- |
| `max-width: 767px` | Phone layout, mobile drawer, bottom tab bar, stacked cards | `src/styles/theme.css`, `src/styles/comments.css` |
| `min-width: 768px` and `max-width: 1023px` | Tablet layout, two-column article, drawer on coarse pointers | `src/styles/theme.css` |
| `min-width: 1024px` | Desktop nav, article + sidebar, 68ch prose measure | `src/styles/theme.css` |
| `min-width: 1024px` and `max-width: 1024px` with `(hover: none) and (pointer: coarse)` | 1024px touch tablets use the drawer, not hover dropdowns | `src/styles/theme.css` |
| `max-width: 640px` | Phone-only cookie card and compact panels | `src/styles/theme.css`, `src/styles/comments.css` |

## Interaction queries

- Use `(hover: hover) and (pointer: fine)` for pointer-only hover affordances.
- Use `(hover: none)` or `(pointer: coarse)` for touch equivalents.
- Never leave a submenu or action reachable only through hover on a coarse pointer.
- Keep `(prefers-reduced-motion: reduce)` paired with every non-essential motion.

## Tool-local widths

The 18 tool stylesheets own component-local widths such as 420, 430, 480, 600,
800, 820, 860 and 900px. Those are content-driven grids inside individual tools,
not global layout breakpoints; they stay local to their stylesheet and must not
be copied into the theme.

The theme-level breakpoint set is intentionally 767 / 1023 / 1024. The 1024
coarse-pointer rule exists because 1024px landscape tablets otherwise receive
the desktop hover nav and cannot open its submenus.

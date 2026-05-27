# SweetsBot Design Direction

## Vibe
Dark, minimal dashboard. Professional but with a sweet/food-friendly warmth.
Inspired by Postaside-style clean scheduling tools — dark background, white cards, bold typography.

## Colors
- Background: `#0f0f0f` (near black)
- Surface: `#1a1a1a` (card bg)
- Surface-2: `#242424` (input bg, borders)
- Accent: `#f97316` (orange — warm, appetite-inducing)
- Accent-2: `#fb923c` (lighter orange for hover)
- Text primary: `#f5f5f5`
- Text muted: `#737373`
- Success: `#22c55e`
- Warning: `#eab308`
- Danger: `#ef4444`
- Border: `#2a2a2a`

## Typography
- Font: Poppins (headings bold, body regular)
- Display: 2xl–4xl bold
- Body: sm–base, 1.6 line height
- Mono: JetBrains Mono for API keys / status codes

## Layout
- Sidebar nav (left, fixed, 220px)
- Main content area with top header
- Cards with subtle border and hover glow
- Generous padding (p-6/p-8)
- Tag badges for status (pending/scheduled/posted/error)

## Components
- Status badges: pill shape, color-coded
- Stat cards: icon + number + label
- Product cards: image thumbnail + brand badge + title + date
- Post preview card: tweet-like bubble with image thumbnail
- Toggle switches for automation ON/OFF
- Timeline/queue list

## Motion
- Fade-in on page load
- Subtle scale on card hover
- Smooth sidebar active indicator slide

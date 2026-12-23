---
name: Kopi Senja MejaQR
colors:
  surface: '#fff8f5'
  surface-dim: '#efd5c6'
  surface-bright: '#fff8f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fff1ea'
  surface-container: '#ffeade'
  surface-container-high: '#fee3d4'
  surface-container-highest: '#f8ddcf'
  on-surface: '#261910'
  on-surface-variant: '#57423b'
  inverse-surface: '#3d2d23'
  inverse-on-surface: '#ffede4'
  outline: '#8b7269'
  outline-variant: '#dec0b7'
  surface-tint: '#a43d13'
  primary: '#933207'
  on-primary: '#ffffff'
  primary-container: '#b4491f'
  on-primary-container: '#ffe7e0'
  inverse-primary: '#ffb59c'
  secondary: '#6b5c4e'
  on-secondary: '#ffffff'
  secondary-container: '#f4dfcd'
  on-secondary-container: '#716254'
  tertiary: '#5b5145'
  on-tertiary: '#ffffff'
  tertiary-container: '#74695c'
  on-tertiary-container: '#f9eada'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbcf'
  primary-fixed-dim: '#ffb59c'
  on-primary-fixed: '#380c00'
  on-primary-fixed-variant: '#822800'
  secondary-fixed: '#f4dfcd'
  secondary-fixed-dim: '#d7c3b2'
  on-secondary-fixed: '#24190f'
  on-secondary-fixed-variant: '#524438'
  tertiary-fixed: '#efe0d0'
  tertiary-fixed-dim: '#d3c4b5'
  on-tertiary-fixed: '#221a11'
  on-tertiary-fixed-variant: '#4f453a'
  background: '#fff8f5'
  on-background: '#261910'
  surface-variant: '#f8ddcf'
typography:
  display-table:
    fontFamily: Newsreader
    fontSize: 30px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Newsreader
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Newsreader
    fontSize: 19px
    fontWeight: '600'
    lineHeight: 24px
  headline-sm:
    fontFamily: Newsreader
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 22px
  body-lg:
    fontFamily: DM Sans
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-md:
    fontFamily: DM Sans
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  body-sm:
    fontFamily: DM Sans
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  price-lg:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 20px
    letterSpacing: 0.01em
  price-md:
    fontFamily: DM Sans
    fontSize: 14px
    fontWeight: '700'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-caps:
    fontFamily: DM Sans
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.08em
  label-button:
    fontFamily: DM Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 18px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.25rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style
The design system reflects an artisanal Indonesian café experience translated into an intimate, tactile digital paper menu. Designed specifically for on-table mobile browsing via QR code (Table "Meja 07"), the interface channels the quiet grace of traditional editorial print, independent roastery broadsheets, and warm Jakarta/Bandung coffee culture.

### Emotional Target
- **Tenang & Hangat (Calm & Warm):** Unrushed, grounding, organic. Evoking early morning brews and late afternoon rain (*senja*).
- **Artisanal & Teliti (Crafted & Deliberate):** Every item feels selected with intention, mirroring specialty single-origin beans and handcrafted pastries.
- **Clear & Tactile:** Replaces glossy digital sheen with paper-like authenticity and effortless ordering clarity.

### Aesthetic Direction
- **Tactile Editorial Print:** Grounded in cream paper tones, delicate 1px ruled dividers, and refined serif typography.
- **Zero Digital Artifacts:** Strictly no blurred glassmorphism, saturated neon gradients, heavy dropshadows, or generic system emojis.
- **Restrained Accents:** Burnt sienna is deployed sparingly and purposefully to pull the eye to critical transactional actions and active navigational states.

## Colors
The palette is rooted in the tones of natural parchment, dark roasted beans, and terracotta ceramic ware.

- **Canvas Background (`#F6F0E6`):** Warm unbleached paper backdrop.
- **Surface / Card Background (`#FFFBF4`):** Elevated tactile paper sheet providing soft contrast against the canvas.
- **Primary Text (`#2B1D14`):** Deep espresso ink, grounding all headings, item titles, and primary descriptions.
- **Secondary Text (`#7A6A5C`):** Muted roasted grey for metadata, volume descriptions, notes, and inactive labels.
- **Accent (`#B4491F`):** Burnt sienna. Reserved exclusively for primary CTAs (e.g., "Pesan Sekarang", "Tambah"), active category filters, price tags, and table identification badges.
- **Dividers & Structural Borders (`#E5DACB`):** Crisp 1px line separating menu rows and bounding cards.
- **Sold Out / Disabled (`#A89B8D`):** Desaturated warm stone for inactive or "Habis" (sold out) status indicators.

## Typography
The typographic system pairs an expressive vintage editorial serif for titles with a functional, modern geometric sans-serif for reading and transactional clarity.

- **Editorial Serif (Headings & Menu Names):** Used for café branding, category headings, and menu item titles. Delivers warmth, artisanal heritage, and print credibility.
- **Functional Sans (Body, Navigation & Pricing):** Used for menu item flavor profiles, dietary notes, modifier controls, and pricing.
- **Price Formatting Rule:** Prices must render in tabular lining figures (`font-variant-numeric: tabular-nums`) with clear standard Indonesian currency formatting (e.g., `Rp 28.000`), colored in burnt sienna (`#B4491F`) or espresso (`#2B1D14`).

## Layout & Spacing
The layout is optimized primarily for a mobile screen viewport (390px × 844px), running on an exact 8px base rhythm.

### Grid & Margins
- **Screen Margins:** Fixed `20px` (`1.25rem`) horizontal margins ensure content breathes comfortably on handheld screens.
- **Gutter:** `16px` (`1rem`) gap between multi-column option tiles or modifier toggles.
- **Vertical Rhythm:** 
  - Standard spacing between menu list items: `16px` (`1rem`).
  - Section-to-section spacing: `32px` (`2rem`).
  - Interior padding of cards: `16px` (`1rem`).

### Form Factor Behavior
- **Mobile First:** Single column primary menu stream. Sticky table identifier header at top (`Meja 07`) and sticky order tray bar anchored at the bottom viewport boundary.
- **Tablet / Expanded:** If opened on an iPad or desktop, the menu constrains to a centered 480px maximum mobile sheet container, preserving the intimate one-handed paper menu proportion.

## Elevation & Depth
In alignment with the printed paper aesthetic, this system completely rejects standard elevated shadow stacks and ambient blur glows.

- **Flat & Structural Depth:** Depth is established through subtle 1px `#E5DACB` hairline borders and the contrast between `#F6F0E6` (canvas) and `#FFFBF4` (card surfaces).
- **Physical Sheet Metaphor:** Interactive bottom drawer sheets (e.g., item customization modal) rise using a 1px solid top border `#E5DACB` over `#FFFBF4`, flanked by a gentle scrim overlay (`rgba(43, 29, 20, 0.35)`).
- **No Drop Shadows:** Standard cards, chips, and lists must maintain `box-shadow: none`. The only allowable elevation is on the floating bottom checkout bar, which uses an ultra-subtle tinted wash (`box-shadow: 0 -4px 16px rgba(43, 29, 20, 0.04)`).

## Shapes
Geometry in this system balances soft architectural corners with functional pill controls.

- **Menu Cards & Bottom Sheets:** `12px` border radius (`rounded-lg`), creating an approachable card contour reminiscent of rounded menu stationery.
- **Navigation Chips & Floating Badges:** Fully rounded pill silhouettes (`9999px`) for category filters, status indicators ("Tersedia", "Habis"), and table identifier tags.
- **Primary Buttons:** `10px` or `12px` border radius for solid, grounded tactile feel.
- **Images:** Food and beverage photos feature an interior `8px` corner radius nested inside `12px` cards with a hairline `1px solid #E5DACB` rim.

## Components

### Table Header & Navigation
- **Table Indicator:** Prominent uppercase tag `MEJA 07` set in `label-caps` on `#FFFBF4` with a 1px `#E5DACB` border, paired with the café wordmark `Kopi Senja`.
- **Category Filter Bar:** Horizontally scrolling pill rail.
  - *Active:* Background `#B4491F`, text `#FFFBF4`, no border.
  - *Inactive:* Background `#FFFBF4`, text `#7A6A5C`, border `1px solid #E5DACB`.

### Menu Item Card
- **Container:** Background `#FFFBF4`, border `1px solid #E5DACB`, radius `12px`, padding `16px`.
- **Layout:** Horizontal layout. Left side contains the item name (serif, `#2B1D14`), description (sans, `#7A6A5C`), and price (`#B4491F`, tabular bold). Right side contains an optional `80x80px` image with rounded `8px` corners.
- **Sold Out State ("Habis"):** Opacity reduced to `0.6`. Image rendered in greyscale. Contains an inset stone pill tag with text `Habis` in `#A89B8D`. Price remains `#7A6A5C`.

### Buttons & Actions
- **Primary Action (e.g., "Tambah ke Pesanan", "Panggil Pelayan"):**
  - Background: `#B4491F`
  - Text: `#FFFBF4`, semibold `14px`
  - Radius: `10px`
  - Height: `44px` (touch-target friendly)
- **Secondary Action:**
  - Background: `transparent`
  - Border: `1px solid #E5DACB`
  - Text: `#2B1D14`
- **Quantity Stepper:** Minimal inline button set (`-` / `+`) using 1.5px stroke vector icons and tabular digit count in `#2B1D14`.

### Form & Option Selectors (Customization Modal)
- **Radio / Checkbox Rows:** Separated by 1px `#E5DACB` rules. Custom circular selection indicators with a 1.5px stroke border in `#7A6A5C`; when active, fills with `#B4491F` enclosing a cream dot.
- **Special Request Input:** Warm white surface `#FFFBF4`, border `1px solid #E5DACB`, placeholder text in `#A89B8D`, focused ring `1px solid #B4491F`.

### Iconography
- Line weight: strictly `1.5px` uniform stroke.
- Tint: `#2B1D14` for primary actions, `#7A6A5C` for secondary status.
- Zero decorative illustrative emojis. Only functional, clean glyphs (e.g., search loupe, dietary leaves, spice indicators, close cross).
---
inclusion: always
---

# Design System — AGS AI Chat

> สร้างโดย AI (pre-approved โดยผู้ใช้ Add-on T6) · ปรับค่าได้ทีหลังโดยแก้ที่นี่ + sync `src/styles/globals.css`

## Design Decisions

### แบรนด์ / บุคลิก

- **Product**: AGS AI Developer Assistant — เครื่องมือสำหรับนักพัฒนา ไม่ใช่ consumer app
- **บุคลิก**: Professional, Clean, Focused — เน้นความสะอาด อ่านง่าย ไม่รบกวน ให้ developer ทำงานได้ลื่นที่สุด
- **Tone**: Neutral-warm, เข้าจัดกับ dark code editor aesthetic แต่ยัง **light mode เป็น default** ตาม policy

### Color Palette

| Token | ค่า | ความหมาย |
|---|---|---|
| `--color-primary` | `#2563EB` (blue-600) | action หลัก — ปุ่ม, link, focus ring |
| `--color-primary-hover` | `#1D4ED8` (blue-700) | hover state |
| `--color-primary-light` | `#EFF6FF` (blue-50) | soft background สำหรับ highlight |
| `--color-accent` | `#7C3AED` (violet-600) | AI/assistant element — badge, avatar ring |
| `--color-accent-light` | `#F5F3FF` (violet-50) | assistant bubble bg |
| `--color-surface` | `#FFFFFF` | card / panel bg |
| `--color-surface-alt` | `#F8FAFC` (slate-50) | page bg / alternating row |
| `--color-surface-hover` | `#F1F5F9` (slate-100) | hover bg |
| `--color-border` | `#E2E8F0` (slate-200) | default border |
| `--color-border-strong` | `#CBD5E1` (slate-300) | active / focused border |
| `--color-text` | `#0F172A` (slate-900) | primary text |
| `--color-text-secondary` | `#475569` (slate-600) | secondary / meta |
| `--color-text-muted` | `#94A3B8` (slate-400) | placeholder / disabled |
| `--color-success` | `#16A34A` (green-600) | success state |
| `--color-danger` | `#DC2626` (red-600) | error / destructive |
| `--color-warning` | `#D97706` (amber-600) | warning |
| `--color-info` | `#2563EB` (blue-600) | informational (= primary) |

**Contrast check**: `--color-text` (#0F172A) บน `--color-surface` (#FFFFFF) = ratio 15.4:1 (WCAG AAA) · `--color-text-secondary` (#475569) บน white = 7.0:1 (WCAG AA)

เหตุผล: blue primary เป็นกลาง เหมาะกับ developer tool, violet accent แยก AI element ให้เห็นได้ชัดโดยไม่ต้องพึ่ง emoji หรือสีเดียวกับ primary

### Background System (3 ระดับ)

1. **Page base**: `--color-surface-alt` (#F8FAFC) — พื้นหลังทั้งหน้า
2. **Card / panel**: `--color-surface` (#FFFFFF) — card, sidebar, modal ลอยอยู่บน page base ด้วย shadow
3. **Emphasis / section tint**: `--color-primary-light` (#EFF6FF) หรือ `--color-accent-light` (#F5F3FF) — highlight บาง ๆ เพื่อจัดกลุ่ม ไม่ใช้เต็มพื้นที่

### Typography

| Token | ค่า | หมายเหตุ |
|---|---|---|
| `--font-sans` | `"Inter", system-ui, sans-serif` | Inter = OFL, รองรับ Latin + ภาษาอื่นผ่าน fallback |
| `--font-mono` | `"JetBrains Mono", "Fira Code", monospace` | JetBrains Mono = OFL, สำหรับ code block |
| `--fs-xs` | `0.75rem` (12px) | caption, badge |
| `--fs-sm` | `0.875rem` (14px) | secondary text, table cell |
| `--fs-base` | `1rem` (16px) | body |
| `--fs-lg` | `1.125rem` (18px) | card title |
| `--fs-xl` | `1.25rem` (20px) | section heading |
| `--fs-2xl` | `1.5rem` (24px) | page title |
| `--fw-normal` | `400` | body |
| `--fw-medium` | `500` | label, nav item |
| `--fw-semibold` | `600` | heading, button |
| `--fw-bold` | `700` | emphasis |

เหตุผล: Inter เป็นมาตรฐาน developer tool (GitHub, Vercel, Linear), JetBrains Mono มี ligature ที่นักพัฒนาคุ้นเคย · ทั้งคู่ OFL ปลอดลิขสิทธิ์

### Icon Set

- ใช้ **SVG inline** ด้วย `currentColor` — ไม่พึ่งไลบรารีที่ต้อง install
- แหล่ง: Heroicons (MIT) หรือวาดเอง minimal stroke
- ขนาดมาตรฐาน: 16px (inline), 20px (nav/action), 24px (header)
- **ห้ามใช้ emoji ทุกกรณี** ตาม policy

### Button / Card

**Button**:
- Primary: `bg: --color-primary`, `text: white`, `radius: --radius-md`, `h: 40px`, hover → `--color-primary-hover`
- Secondary: `bg: --color-surface`, `border: --color-border`, `text: --color-text`, hover → `--color-surface-hover`
- Ghost: `bg: transparent`, `text: --color-primary`, hover → `--color-primary-light`
- Danger: `bg: --color-danger`, `text: white`
- ทุก variant: `focus-visible` ring 2px offset 2px `--color-primary` · disabled = opacity 0.5 + cursor not-allowed · tap target ≥ 44px

**Card**:
- `bg: --color-surface` / `border: --color-border` / `radius: --radius-lg` / `shadow: --shadow-sm`
- hover: `shadow: --shadow-md` + `border: --color-border-strong` (transition 150ms)

### Spacing / Radius / Shadow / Motion

| Token | ค่า |
|---|---|
| `--space-1` | `0.25rem` (4px) |
| `--space-2` | `0.5rem` (8px) |
| `--space-3` | `0.75rem` (12px) |
| `--space-4` | `1rem` (16px) |
| `--space-5` | `1.25rem` (20px) |
| `--space-6` | `1.5rem` (24px) |
| `--space-8` | `2rem` (32px) |
| `--space-10` | `2.5rem` (40px) |
| `--space-12` | `3rem` (48px) |
| `--radius-sm` | `0.25rem` (4px) |
| `--radius-md` | `0.5rem` (8px) |
| `--radius-lg` | `0.75rem` (12px) |
| `--radius-xl` | `1rem` (16px) |
| `--radius-full` | `9999px` |
| `--shadow-sm` | `0 1px 2px 0 rgb(0 0 0 / 0.05)` |
| `--shadow-md` | `0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)` |
| `--shadow-lg` | `0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)` |
| `--ease-default` | `cubic-bezier(0.4, 0, 0.2, 1)` |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` |
| `--ease-out` | `cubic-bezier(0, 0, 0.2, 1)` |
| `--dur-fast` | `150ms` |
| `--dur-normal` | `200ms` |
| `--dur-slow` | `300ms` |

### Layout

| Token | ค่า |
|---|---|
| `--container-max` | `1280px` |
| `--sidebar-w` | `280px` |
| `--header-h` | `56px` |
| `--content-px` | `1.5rem` (desktop) / `1rem` (mobile) |

### Logo & Icon Sizing

| บริบท | ขนาด |
|---|---|
| Header (product logo/text) | h: 28px |
| Sidebar (nav icon) | 20px |
| Badge (model/status) | 16px |
| Favicon | 32×32 |

### Responsive Breakpoints

| Breakpoint | px | พฤติกรรม |
|---|---|---|
| `sm` | 640 | mobile landscape → content padding ลด |
| `md` | 768 | tablet → sidebar = overlay/drawer |
| `lg` | 1024 | desktop → sidebar fixed |
| `xl` | 1280 | wide → container max |

- **Mobile-first**: base style = mobile, ขยายด้วย `@media (min-width: ...)` 
- Sidebar: `< lg` → ซ่อน + hamburger เปิดเป็น drawer
- Chat composer: fixed bottom บน mobile, inline bottom บน desktop

### Page Blueprints

**Chat page** (`/(chat)/page.tsx`):
```
┌──────────────────────────────────────────┐
│ Header [56px]  logo | model-selector | user │
├────────┬─────────────────────────────────┤
│Sidebar │ Message thread                  │
│[280px] │ (scroll, auto-bottom)           │
│ - list │                                 │
│ - new  │─────────────────────────────────│
│        │ Composer [textarea + attach]    │
└────────┴─────────────────────────────────┘
```

**Admin page** (`/(admin)/admin/*`):
```
┌──────────────────────────────────────────┐
│ Header [56px]                            │
├────────┬─────────────────────────────────┤
│Sidebar │ Content area                    │
│[280px] │ ┌─────────────────────────────┐ │
│ - nav  │ │ Page title + actions        │ │
│        │ │ Table / Form / Cards        │ │
│        │ └─────────────────────────────┘ │
└────────┴─────────────────────────────────┘
```

**Login page** (`/login`):
```
┌──────────────────────────────────────────┐
│        Centered card (max-w-sm)          │
│  logo + "Sign in with GitHub" button     │
│  + policy link                           │
└──────────────────────────────────────────┘
```

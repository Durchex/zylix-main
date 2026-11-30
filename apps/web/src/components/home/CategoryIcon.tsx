import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Line icons for the storefront's product categories.
 *
 * Categories are admin-managed and have no icon field, so the tile used to
 * fall back to one generic monitor for every category. Here the icon is picked
 * from the category slug (and, failing that, keywords in its name), so a fridge
 * looks like a fridge and a fan looks like a fan. Anything unrecognised gets a
 * neutral "box" rather than a misleading appliance.
 *
 * All icons draw on a 24x24 grid with a 1.6 stroke, so they sit together evenly.
 */
const ICONS: Record<string, ReactNode> = {
  television: (
    <>
      <rect x="2.5" y="4" width="19" height="12.5" rx="1.8" />
      <path d="M8 20.5h8M12 16.5v4" />
    </>
  ),
  fridge: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2" />
      <path d="M6 10h12M9 5.5v2.2M9 12.5v3.5" />
    </>
  ),
  "air-conditioner": (
    <>
      <rect x="2.5" y="4.5" width="19" height="8" rx="2" />
      <path d="M6 9.5h12M7 16c0 1.3-1 1.7-1 3M12 16c0 1.3-1 1.7-1 3M17 16c0 1.3-1 1.7-1 3" />
    </>
  ),
  washer: (
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2" />
      <circle cx="12" cy="13.5" r="4.6" />
      <path d="M7.5 6h2M16 6h.01" />
    </>
  ),
  microwave: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
      <rect x="5.5" y="8.5" width="9" height="7" rx="1" />
      <path d="M18 9h.01M18 12h.01M18 15h.01" />
    </>
  ),
  speaker: (
    <>
      <rect x="5.5" y="2.5" width="13" height="19" rx="2.2" />
      <circle cx="12" cy="9" r="2.2" />
      <circle cx="12" cy="15.5" r="3.4" />
    </>
  ),
  "gas-cooker": (
    <>
      <rect x="3" y="3.5" width="18" height="17.5" rx="2" />
      <path d="M3 9h18" />
      <circle cx="8" cy="6.2" r=".9" />
      <circle cx="16" cy="6.2" r=".9" />
      <rect x="6.5" y="12" width="11" height="6" rx="1" />
    </>
  ),
  generator: (
    <>
      <rect x="3" y="6.5" width="18" height="11" rx="1.8" />
      <path d="M6 6.5V4.5h12v2M5.5 17.5v2M18.5 17.5v2M13 9.5l-2.2 3.2H14l-2.2 3" />
    </>
  ),
  solar: (
    <>
      <path d="M5 11h14l2 7H3z" />
      <path d="M9.7 11l-.9 7M14.3 11l.9 7M4 14.5h16M12 2.5v2.2M5 4.5l1.5 1.5M19 4.5L17.5 6" />
    </>
  ),
  fan: (
    <>
      <circle cx="12" cy="10" r="1.4" />
      <path d="M12 8.6C10.5 5 12 3 14 3.5c1.7.5 1.2 3.6-2 5.1zM13.4 10.4c3.6.1 5.2 1.8 4.4 3.7-.7 1.6-3.6.6-4.9-2.6zM11 11.2c-2.6 2.6-5 2.4-5.6.4-.5-1.7 2.3-2.9 5.4-1.6zM12 11.4V19M8 21h8" />
    </>
  ),
  "air-fryer": (
    <>
      <path d="M5.5 6.5a2 2 0 012-2h9a2 2 0 012 2V17a3 3 0 01-3 3h-7a3 3 0 01-3-3z" />
      <path d="M5.5 10.5h13M9 14.5h6M9 7.5h.01M12 7.5h.01" />
    </>
  ),
  blender: (
    <>
      <path d="M7.5 2.5h9l-1.2 11h-6.6z" />
      <path d="M8.7 13.5h6.6v2.5H8.7zM7 16h10v5.5H7zM12 18.7h.01" />
    </>
  ),
  "water-dispenser": (
    <>
      <rect x="7" y="2.5" width="10" height="5.5" rx="1.5" />
      <rect x="6.5" y="8" width="11" height="13.5" rx="1.5" />
      <path d="M10 11.5h4M12 14v3.5M10.5 17.5h3" />
    </>
  ),
  "water-heater": (
    <>
      <rect x="4.5" y="3" width="15" height="15" rx="4" />
      <circle cx="12" cy="10.5" r="3" />
      <path d="M9 21.5v-3.5M15 21.5v-3.5" />
    </>
  ),
  vacuum: (
    <>
      <path d="M6.5 3.5H9l6.5 10.5" />
      <circle cx="9.5" cy="17" r="4" />
      <circle cx="9.5" cy="17" r="1.2" />
      <path d="M13.5 17H20M18.5 14.5V19.5" />
    </>
  ),
  "air-purifier": (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="3" />
      <circle cx="12" cy="8" r="2.2" />
      <path d="M9 13.5h6M9 16h6M9 18.5h6" />
    </>
  ),
  ups: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2.5" />
      <path d="M12.8 7l-3 5h4l-2.6 5M8 5.5h.01M11 5.5h.01" />
    </>
  ),
  "tv-stand": (
    <>
      <rect x="3" y="9" width="18" height="7" rx="1.2" />
      <path d="M12 9v7M6 16l-1 4.5M18 16l1 4.5M8 6.5h8" />
    </>
  ),
  accessories: (
    <>
      <path d="M3 5.5h8v8H3zM13 10.5h8v8h-8z" />
      <path d="M11 9.5l2 1M7 13.5v5M5 18.5h4" />
    </>
  ),
  box: (
    <>
      <path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z" />
      <path d="M3.5 7.5L12 12l8.5-4.5M12 12v9" />
    </>
  ),
};

// slug (or slug fragment) -> icon key. First match wins, so order is
// most-specific first.
const RULES: Array<[RegExp, keyof typeof ICONS]> = [
  [/air-?purifier|purifier/, "air-purifier"],
  [/air-?fryer|fryer/, "air-fryer"],
  [/air-?condition|^ac$|split/, "air-conditioner"],
  [/ac-and-tv|accessor|bracket/, "accessories"],
  [/tv-?stand/, "tv-stand"],
  [/television|^tv$|smart-tv/, "television"],
  [/refriger|freezer|fridge/, "fridge"],
  [/washing|laundry|washer|dryer/, "washer"],
  [/microwave|toaster|oven/, "microwave"],
  [/sound|speaker|audio|home-?theat/, "speaker"],
  [/gas-?cooker|cooker|hob/, "gas-cooker"],
  [/generator/, "generator"],
  [/solar|inverter/, "solar"],
  [/fan/, "fan"],
  [/blender|jug|kettle|mixer/, "blender"],
  [/water-?dispenser|dispenser/, "water-dispenser"],
  [/water-?heater|heater/, "water-heater"],
  [/vacuum/, "vacuum"],
  [/ups|power-?protection|extension|surge/, "ups"],
];

export function categoryIconKey(slug: string, name = ""): keyof typeof ICONS {
  const haystack = `${slug} ${name}`.toLowerCase();
  for (const [pattern, key] of RULES) {
    if (pattern.test(haystack)) return key;
  }
  return "box";
}

export function CategoryIcon({
  slug,
  name,
  className,
}: {
  slug: string;
  name?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("h-7 w-7", className)}
    >
      {ICONS[categoryIconKey(slug, name)]}
    </svg>
  );
}

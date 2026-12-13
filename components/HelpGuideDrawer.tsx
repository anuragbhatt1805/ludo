"use client";

import { useEffect, useState, type ReactNode } from "react";

export interface GuideSubItem {
  title: string;
  description: string;
  badge?: string;
}

export interface GuideSection {
  id: string;
  title: string;
  subtitle: string;
  items: GuideSubItem[];
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "flow",
    title: "Game Flow",
    subtitle: "How each turn progresses from roll to move",
    items: [
      {
        title: "1. Opening Roll",
        badge: "Start",
        description:
          "At match start, every player rolls automatically; the highest roller takes the first turn (clockwise).",
      },
      {
        title: "2. Rolling Phase",
        badge: "Roll",
        description:
          "Roll the die. Rolling a 6 lets you roll again immediately until you roll a 1–5. All rolled numbers stay queued.",
      },
      {
        title: "3. Moving Phase",
        badge: "Move",
        description:
          "Spend your queued numbers in any order across any legal tokens. When only one legal move exists, it auto-plays for you.",
      },
      {
        title: "4. 30-Second Timer",
        badge: "Timer",
        description:
          "Each roll and move has 30 seconds. Timeouts forfeit unused numbers; 5 timeouts in a row remove the player as Left.",
      },
    ],
  },
  {
    id: "ghar-safe",
    title: "Leaving Ghar & Safe Squares",
    subtitle: "Deploying tokens and protected positions",
    items: [
      {
        title: "Deploy with a 6",
        badge: "Ghar → Start",
        description:
          "Tokens start inside Ghar. Only a 6 brings a single token onto your coloured Start Square (↓).",
      },
      {
        title: "Safe Squares (No Captures)",
        badge: "Safe",
        description:
          "Every house's Start Square (↓) and the Star square (☆) 8 steps ahead are safe—no token can be captured there.",
      },
      {
        title: "Private Safe / Goal Column",
        badge: "Own Colour",
        description:
          "After completing the outer track, tokens turn up their own coloured 5-square column. Opponents can never enter it.",
      },
    ],
  },
  {
    id: "pairs",
    title: "Stacks & Pairs",
    subtitle: "Custom even-number pair movement",
    items: [
      {
        title: "Pair Move (Even Numbers Only)",
        badge: "2 / 4 / 6",
        description:
          "With 2 or more tokens stacked on the same board square and an even number (2, 4, or 6), choose Pair to move two tokens half distance (2→1, 4→2, 6→3), or Single for full distance.",
      },
      {
        title: "Odd Numbers",
        badge: "1 / 3 / 5",
        description:
          "Odd rolls always move a single token the full number of squares.",
      },
      {
        title: "3 or 4 Stacked",
        description:
          "Only one pair (2 tokens) or one single token moves per number used. Pairs can enter your Safe Column and reach Goal together.",
      },
    ],
  },
  {
    id: "capture",
    title: "Capturing & Protection",
    subtitle: "How single tokens and pairs interact",
    items: [
      {
        title: "Single vs. Lone Opponent",
        badge: "Capture",
        description:
          "Landing exactly on a non-safe square with 1 lone opponent sends that opponent token back along the track to its Ghar.",
      },
      {
        title: "Pair Immunity",
        badge: "Shielded",
        description:
          "A single token cannot capture an opponent pair—even if two singles arrive one after another.",
      },
      {
        title: "Pair vs. Pair",
        badge: "Pair Hit",
        description:
          "Only a moving pair can capture an opponent pair (1 or 2 tokens). Stacks of 3 or 4 cannot be captured by a pair.",
      },
      {
        title: "Mixed Square (Pair + Lone)",
        description:
          "If a square holds a pair and a lone token of another colour, a third player landing there captures only the lone token.",
      },
    ],
  },
  {
    id: "bonus-sixes",
    title: "Bonus Rolls & Three Sixes",
    subtitle: "Extra rolls and streak penalties",
    items: [
      {
        title: "Instant Bonus Roll",
        badge: "+1 Roll",
        description:
          "Capturing an opponent or landing in the Goal grants an immediate bonus roll added to any unused numbers.",
      },
      {
        title: "Three 6s at Turn Start",
        badge: "Forfeit",
        description:
          "Rolling three 6s in a row at the start of a turn cancels the sequence and passes the turn.",
      },
      {
        title: "Three 6s After a Bonus Roll",
        badge: "Keep Earlier",
        description:
          "Earlier moves and captures stay, and previously kept numbers remain usable (without new bonus rolls) before the turn ends.",
      },
    ],
  },
  {
    id: "goal-controls",
    title: "Goal, Winning & Controls",
    subtitle: "Finishing the match and reading board markers",
    items: [
      {
        title: "Exact Roll to Goal",
        badge: "Win",
        description:
          "An exact number (or exact half-number for a pair) is required to enter Goal. First player with all 4 tokens in Goal wins 1st place.",
      },
      {
        title: "Yellow Ring & Pointer (▼)",
        badge: "Marker",
        description:
          "Only tokens that can legally move with the currently selected number show the yellow ring and ▼ pointer.",
      },
      {
        title: "Zoom & Keyboard",
        badge: "1x–2x",
        description:
          "Use 1x / 1.5x / 2x above the board to zoom cleanly on phones or 6–8 house boards, or use the keyboard move buttons below the die.",
      },
    ],
  },
];

function SectionIcon({ id }: { id: string }): ReactNode {
  switch (id) {
    case "flow":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#ffffff" />
          <circle cx="8.5" cy="8.5" r="1.6" fill="#0f172a" />
          <circle cx="15.5" cy="8.5" r="1.6" fill="#0f172a" />
          <circle cx="12" cy="12" r="1.6" fill="#0f172a" />
          <circle cx="8.5" cy="15.5" r="1.6" fill="#0f172a" />
          <circle cx="15.5" cy="15.5" r="1.6" fill="#0f172a" />
        </svg>
      );
    case "ghar-safe":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
          <polygon
            points="12,2 14.9,8.3 21.8,9.1 16.7,13.8 18.1,20.6 12,17.2 5.9,20.6 7.3,13.8 2.2,9.1 9.1,8.3"
            fill="#facc15"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </svg>
      );
    case "pairs":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
          <circle cx="9" cy="12" r="5.5" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="15.5" cy="12" r="5.5" fill="#0ea5e9" stroke="#ffffff" strokeWidth="1.6" />
        </svg>
      );
    case "capture":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
          <path
            d="M12 2L4 5.5v6c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9v-6L12 2z"
            fill="#ef233c"
            stroke="#ffffff"
            strokeWidth="1.4"
          />
          <path d="M9 12l2 2 4-4" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "bonus-sixes":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
          <path
            d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"
            fill="#f97316"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
          <polygon
            points="4,17 7,7 12,12 17,7 20,17"
            fill="#facc15"
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="4" y="18" width="16" height="2.5" rx="1" fill="#ffffff" />
        </svg>
      );
  }
}

interface HelpGuideDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function HelpGuideDrawer({ open, onClose }: HelpGuideDrawerProps) {
  const [expandedId, setExpandedId] = useState<string>("flow");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Ludo Rules and Game Guide"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close rules guide"
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
      />

      {/* Right slider panel */}
      <aside className="relative z-10 flex h-full w-full max-w-[100vw] flex-col border-l border-white/20 bg-[#0f172a] pb-[env(safe-area-inset-bottom)] text-white shadow-2xl sm:max-w-md">
        <header className="flex items-center justify-between border-b border-white/15 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="h-6 w-6 text-amber-300" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
              <path
                d="M9.5 9.2a2.7 2.7 0 0 1 5.1 1c0 1.8-2.6 2.1-2.6 3.8M12 17.5h.01"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <div>
              <h2 className="text-lg font-bold leading-tight">Rules &amp; Game Guide</h2>
              <p className="text-xs text-white/70">Custom Ludo flow, pairs &amp; captures</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-sm font-semibold hover:bg-white/20"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {GUIDE_SECTIONS.map((section) => {
            const isOpen = expandedId === section.id;
            return (
              <section
                key={section.id}
                className="overflow-hidden rounded-xl border border-white/15 bg-black/25"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? "" : section.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-white/5"
                >
                  <div className="flex items-center gap-3">
                    <SectionIcon id={section.id} />
                    <div>
                      <h3 className="text-sm font-bold">{section.title}</h3>
                      <p className="text-xs text-white/65">{section.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-white/70">
                    {isOpen ? "▲" : "▼"}
                  </span>
                </button>

                {isOpen && (
                  <ul className="space-y-2 border-t border-white/10 bg-black/20 px-4 py-3">
                    {section.items.map((item) => (
                      <li
                        key={item.title}
                        className="rounded-lg border border-white/10 bg-white/5 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-200">
                            {item.title}
                          </span>
                          {item.badge && (
                            <span className="rounded bg-[#4f46e5] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-white/85">
                          {item.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
}

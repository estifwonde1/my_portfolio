"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { portfolioData } from "@/data/portfolio";
import type { LandmarkId } from "@/data/world";

export interface InteractiveTerminalProps {
  theme?: "dark" | "light";
  onWarpLandmark?: (id: LandmarkId) => void;
  onOverview?: () => void;
  onOpenJournal?: () => void;
  worldStats?: {
    landmarksFound: number;
    totalLandmarks: number;
    shardsFound: number;
    totalShards: number;
  };
}

type OutputLine = {
  id: string;
  text: string;
  tone?: "default" | "emerald" | "cyan" | "amber" | "violet" | "muted" | "error";
};

type TerminalEntry = {
  id: string;
  command?: string;
  lines: OutputLine[];
};

const QUICK_COMMANDS = [
  "whoami",
  "ls projects/",
  "cat stack.json",
  "curl /health",
  "experience",
  "help",
];

const BASE_COMMANDS = [
  "help",
  "whoami",
  "ls",
  "ls projects/",
  "cat stack.json",
  "curl /health",
  "experience",
  "contact",
  "clear",
];

const WORLD_COMMANDS = [
  "scan",
  "journal",
  "overview",
  "warp core",
  "warp forge",
  "warp constellation",
  "warp chronicle",
  "warp obelisk",
  "warp beacon",
];

const READER_COMMANDS = [
  "cd about",
  "cd projects",
  "cd stack",
  "cd experience",
  "cd contact",
];

const darkToneMap: Record<NonNullable<OutputLine["tone"]>, string> = {
  default: "text-[#e5d8ca]",
  emerald: "text-[#67b7a4]",
  cyan: "text-[#8eb9e0]",
  amber: "text-[#e4b269]",
  violet: "text-[#e8856c]",
  muted: "text-[#9a8b7e]",
  error: "text-[#f06e52]",
};

const lightToneMap: Record<NonNullable<OutputLine["tone"]>, string> = {
  default: "text-[#29231f]",
  emerald: "text-[#1d6e5c]",
  cyan: "text-[#2048d5]",
  amber: "text-[#9a5c14]",
  violet: "text-[#b84023]",
  muted: "text-[#6c6157]",
  error: "text-[#c93823]",
};

function makeInitialEntries(): TerminalEntry[] {
  const { name, role, location } = portfolioData.identity;
  return [
    {
      id: "boot-1",
      command: "whoami --verbose",
      lines: [
        { id: "b1", text: `${name} :: ${role}`, tone: "emerald" },
        {
          id: "b2",
          text: `focus     => ${portfolioData.about.pillars.map((p) => p.title).join(", ")}`,
          tone: "cyan",
        },
        {
          id: "b3",
          text: `location  => ${location} | status: ${portfolioData.identity.availability}`,
          tone: "default",
        },
        {
          id: "b4",
          text: "hint      => type 'help' or click a command chip below",
          tone: "muted",
        },
      ],
    },
  ];
}

export function InteractiveTerminal({
  theme = "dark",
  onWarpLandmark,
  onOverview,
  onOpenJournal,
  worldStats,
}: InteractiveTerminalProps = {}) {
  const [activeTab, setActiveTab] = useState<"shell" | "api">("shell");
  const [entries, setEntries] = useState<TerminalEntry[]>(makeInitialEntries);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<string[]>(["whoami --verbose"]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const counterRef = useRef(10);

  const isLight = theme === "light";
  const toneClassMap = isLight ? lightToneMap : darkToneMap;
  const knownCommands = useMemo(
    () => [
      ...BASE_COMMANDS,
      ...(onWarpLandmark ? WORLD_COMMANDS : READER_COMMANDS),
    ],
    [onWarpLandmark]
  );
  const quickCommands = useMemo(
    () =>
      worldStats
        ? ["whoami", "scan", "ls projects/", "cat stack.json", "warp forge", "help"]
        : QUICK_COMMANDS,
    [worldStats]
  );

  const nextId = () => {
    counterRef.current += 1;
    return `line-${counterRef.current}`;
  };

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [entries]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const stackObject = useMemo(() => {
    const obj: Record<string, string[]> = {};
    for (const cat of portfolioData.stack) {
      obj[cat.id] = cat.items.map((item) => item.name);
    }
    return obj;
  }, []);

  const apiPayload = useMemo(
    () =>
      JSON.stringify(
        {
          engineer: portfolioData.identity.name,
          role: portfolioData.identity.role,
          specialties: portfolioData.about.pillars.map((p) => p.title),
          primary_stack: stackObject,
          featured_systems: portfolioData.projects.map((p) => p.name),
          status: portfolioData.identity.availability,
          contact: portfolioData.identity.email,
        },
        null,
        2
      ),
    [stackObject]
  );

  const executeCommand = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    const normalized = trimmed.toLowerCase();

    if (normalized === "clear") {
      setEntries([]);
      setHistory((prev) => [trimmed, ...prev]);
      setHistoryIndex(-1);
      setInput("");
      return;
    }

    let lines: OutputLine[] = [];

    if (normalized === "help") {
      lines = [
        { id: nextId(), text: "Available commands:", tone: "emerald" },
        { id: nextId(), text: "  whoami            Profile summary & core focus", tone: "default" },
        { id: nextId(), text: "  ls projects/      List featured backend & AI systems", tone: "default" },
        { id: nextId(), text: "  cat stack.json    Dump primary languages & tooling", tone: "default" },
        { id: nextId(), text: "  curl /health      Inspect cluster telemetry metrics", tone: "default" },
        { id: nextId(), text: "  experience        Print recent engineering git log", tone: "default" },
        { id: nextId(), text: "  contact           Show email & social endpoints", tone: "default" },
        ...(onWarpLandmark
          ? [
              {
                id: nextId(),
                text: "  warp <zone>       Fly to core | forge | constellation | chronicle | obelisk | beacon",
                tone: "violet" as const,
              },
              {
                id: nextId(),
                text: "  scan              Show discovered sanctuaries & memory echoes",
                tone: "cyan" as const,
              },
              ...(onOpenJournal
                ? [
                    {
                      id: nextId(),
                      text: "  journal           Open Field Journal & Echoes Codex",
                      tone: "cyan" as const,
                    },
                  ]
                : []),
              {
                id: nextId(),
                text: "  overview          Pull camera back to full cluster view",
                tone: "cyan" as const,
              },
            ]
          : [
              {
                id: nextId(),
                text: "  cd <section>      Jump to about | projects | stack | experience | contact",
                tone: "cyan" as const,
              },
            ]),
        { id: nextId(), text: "  clear             Clear terminal output", tone: "muted" },
      ];
    } else if (normalized.startsWith("whoami")) {
      const { name, role, location, availabilityLabel } = portfolioData.identity;
      lines = [
        { id: nextId(), text: `name     : ${name}`, tone: "emerald" },
        { id: nextId(), text: `role     : ${role}`, tone: "cyan" },
        {
          id: nextId(),
          text: `pillars  : ${portfolioData.about.pillars.map((p) => p.title).join(" · ")}`,
          tone: "violet",
        },
        { id: nextId(), text: `location : ${location}`, tone: "default" },
        { id: nextId(), text: `status   : ${availabilityLabel}`, tone: "amber" },
      ];
    } else if (
      normalized === "ls" ||
      normalized === "ls projects" ||
      normalized === "ls projects/"
    ) {
      lines = [
        {
          id: nextId(),
          text: `drwxr-xr-x  systems/ (${portfolioData.projects.length} featured repositories)`,
          tone: "muted",
        },
        ...portfolioData.projects.map((p) => ({
          id: nextId(),
          text: `  [${p.status.padEnd(11)}] ${p.slug.padEnd(14)} — ${p.tagline}`,
          tone: (p.categories.includes("ai")
            ? "violet"
            : "cyan") as OutputLine["tone"],
        })),
        {
          id: nextId(),
          text: onWarpLandmark
            ? "Tip: run `warp forge` to inspect architecture sculptures."
            : "Tip: run `cd projects` to inspect architecture diagrams.",
          tone: "muted",
        },
      ];
    } else if (normalized === "cat stack.json" || normalized === "stack") {
      const tones: OutputLine["tone"][] = ["cyan", "violet", "emerald", "amber"];
      const cats = portfolioData.stack;
      lines = [
        { id: nextId(), text: "{", tone: "muted" },
        ...cats.map((cat, idx) => ({
          id: nextId(),
          text: `  "${cat.id}": ${JSON.stringify(cat.items.map((i) => i.name))}${idx < cats.length - 1 ? "," : ""}`,
          tone: tones[idx % tones.length],
        })),
        { id: nextId(), text: "}", tone: "muted" },
      ];
    } else if (normalized === "curl /health" || normalized === "health") {
      const metricsObj: Record<string, string> = {};
      for (const m of portfolioData.heroMetrics) {
        metricsObj[m.label.toLowerCase()] = m.value;
      }
      lines = [
        {
          id: nextId(),
          text: "HTTP/2 200 OK  content-type: application/json",
          tone: "emerald",
        },
        {
          id: nextId(),
          text: JSON.stringify(
            {
              service: `${portfolioData.identity.handle}-portfolio-core`,
              status: "healthy",
              metrics: metricsObj,
              availability: portfolioData.identity.availability,
            },
            null,
            2
          ),
          tone: "default",
        },
      ];
    } else if (normalized === "experience" || normalized === "git log") {
      lines = portfolioData.experience.map((exp) => ({
        id: nextId(),
        text: `* ${exp.commitHash} (${exp.period}) ${exp.role} @ ${exp.company}`,
        tone: "default" as const,
      }));
      lines.push({
        id: nextId(),
        text: onWarpLandmark
          ? "Run `warp chronicle` for full engineering strata."
          : "Run `cd experience` for full impact metrics.",
        tone: "muted",
      });
    } else if (normalized === "contact") {
      lines = [
        {
          id: nextId(),
          text: `email    => ${portfolioData.identity.email}`,
          tone: "emerald",
        },
        ...portfolioData.identity.socials.map((s) => ({
          id: nextId(),
          text: `${s.label.toLowerCase().padEnd(8)} => ${s.handle}`,
          tone: "cyan" as const,
        })),
      ];
    } else if (normalized === "scan" && worldStats) {
      lines = [
        { id: nextId(), text: "CLUSTER DISCOVERY SCAN:", tone: "emerald" },
        {
          id: nextId(),
          text: `  sanctuaries : ${worldStats.landmarksFound} / ${worldStats.totalLandmarks} awakened`,
          tone: "cyan",
        },
        {
          id: nextId(),
          text: `  echoes      : ${worldStats.shardsFound} / ${worldStats.totalShards} latent fragments recovered`,
          tone: "violet",
        },
        {
          id: nextId(),
          text: "  hint        : try wandering past the outer ridges — even behind arrival.",
          tone: "muted",
        },
      ];
    } else if (normalized === "journal" && onOpenJournal) {
      onOpenJournal();
      lines = [
        {
          id: nextId(),
          text: "Opening Field Journal & Echoes Codex...",
          tone: "emerald",
        },
      ];
    } else if (normalized === "overview" && onOverview) {
      onOverview();
      lines = [
        {
          id: nextId(),
          text: "Camera pulling back to panoramic cluster view...",
          tone: "emerald",
        },
      ];
    } else if (normalized.startsWith("warp ") && onWarpLandmark) {
      const target = normalized.replace("warp ", "").trim();
      const warpMap: Record<string, LandmarkId> = {
        core: "core",
        about: "core",
        forge: "forge",
        projects: "forge",
        systems: "forge",
        constellation: "constellation",
        stack: "constellation",
        chronicle: "chronicle",
        experience: "chronicle",
        logs: "chronicle",
        obelisk: "obelisk",
        terminal: "obelisk",
        beacon: "beacon",
        contact: "beacon",
      };
      const dest = warpMap[target];
      if (dest) {
        onWarpLandmark(dest);
        lines = [
          {
            id: nextId(),
            text: `Engaging thrusters -> warping to [${dest}]...`,
            tone: "emerald",
          },
        ];
      } else {
        lines = [
          {
            id: nextId(),
            text: `warp: unknown zone '${target}'. Try: core, forge, constellation, chronicle, obelisk, beacon`,
            tone: "error",
          },
        ];
      }
    } else if (normalized.startsWith("cd ")) {
      const target = normalized.replace("cd ", "").replace(/^\/+/, "");
      const validMap: Record<string, string> = {
        about: "about",
        projects: "projects",
        systems: "projects",
        stack: "stack",
        experience: "experience",
        logs: "experience",
        contact: "contact",
      };
      const warpFallback: Record<string, LandmarkId> = {
        about: "core",
        projects: "forge",
        systems: "forge",
        stack: "constellation",
        experience: "chronicle",
        logs: "chronicle",
        contact: "beacon",
      };
      const sectionId = validMap[target];
      if (onWarpLandmark && warpFallback[target]) {
        onWarpLandmark(warpFallback[target]);
        lines = [
          {
            id: nextId(),
            text: `Warping to ${warpFallback[target]}...`,
            tone: "emerald",
          },
        ];
      } else if (sectionId) {
        scrollToSection(sectionId);
        lines = [
          {
            id: nextId(),
            text: `Navigating to #${sectionId}...`,
            tone: "emerald",
          },
        ];
      } else {
        lines = [
          {
            id: nextId(),
            text: `cd: no such section '${target}'. Try: about, projects, stack, experience, contact`,
            tone: "error",
          },
        ];
      }
    } else {
      lines = [
        {
          id: nextId(),
          text: `zsh: command not found: ${trimmed}. Type 'help' to see available commands.`,
          tone: "error",
        },
      ];
    }

    setEntries((prev) => [
      ...prev,
      { id: nextId(), command: trimmed, lines },
    ]);
    setHistory((prev) => [trimmed, ...prev]);
    setHistoryIndex(-1);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      setEntries([]);
      setHistoryIndex(-1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      executeCommand(input);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(historyIndex + 1, history.length - 1);
      setHistoryIndex(nextIdx);
      setInput(history[nextIdx]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput("");
      } else {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const lower = input.toLowerCase();
      const matches = knownCommands.filter((cmd) => cmd.startsWith(lower));
      if (matches.length === 0) return;
      const exactIdx = matches.indexOf(lower);
      const nextMatch =
        exactIdx >= 0 ? matches[(exactIdx + 1) % matches.length] : matches[0];
      setInput(nextMatch);
    }
  };

  const shellBorder = isLight
    ? "border-[#161314]/15 bg-[#efe8dc]"
    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] terminal-shadow";
  const topBarBg = isLight
    ? "border-[#161314]/12 bg-[#e5dccd]"
    : "border-[var(--border-subtle)] bg-[#130e11]";
  const switcherBg = isLight
    ? "border-[#161314]/15 bg-[#f7f2ea]"
    : "border-[var(--border-subtle)] bg-[#0f0b0d]";
  const chipClass = isLight
    ? "border-[#161314]/15 bg-[#f7f2ea] text-[#352f29] hover:border-[#2048d5] hover:text-[#2048d5]"
    : "border-[#f4ede2]/14 bg-[#1c1519] text-[#d5c6b8] hover:border-[#e85a3c]/60 hover:text-[#f6c98e]";

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border ${shellBorder}`}
    >
      {/* Terminal window top chrome */}
      <div
        className={`flex items-center justify-between border-b px-4 py-2.5 ${topBarBg}`}
      >
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#e85a3c]/85" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#e4b269]/85" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#67b7a4]/85" />
          <span
            className={`ml-2 font-mono text-[11px] ${
              isLight ? "text-[#5c5249]" : "text-[#9a8b7e]"
            }`}
          >
            zsh — {portfolioData.identity.handle}@
            {portfolioData.identity.hostname}
          </span>
        </div>

        {/* Shell / JSON API switcher */}
        <div
          className={`flex items-center gap-1 rounded-md border p-0.5 font-mono text-[11px] ${switcherBg}`}
        >
          <button
            type="button"
            onClick={() => setActiveTab("shell")}
            className={`rounded px-2 py-0.5 transition-colors ${
              activeTab === "shell"
                ? isLight
                  ? "bg-[#2048d5]/15 text-[#2048d5]"
                  : "bg-[#e85a3c]/20 text-[#f6c98e]"
                : isLight
                  ? "text-[#6c6157] hover:text-[#161314]"
                  : "text-[#9a8b7e] hover:text-[#f4ede2]"
            }`}
          >
            shell
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("api")}
            className={`rounded px-2 py-0.5 transition-colors ${
              activeTab === "api"
                ? isLight
                  ? "bg-[#2048d5]/15 text-[#2048d5]"
                  : "bg-[#67b7a4]/20 text-[#7bd1bd]"
                : isLight
                  ? "text-[#6c6157] hover:text-[#161314]"
                  : "text-[#9a8b7e] hover:text-[#f4ede2]"
            }`}
          >
            GET /profile
          </button>
        </div>
      </div>

      {activeTab === "shell" ? (
        <>
          {/* Scrollable terminal log */}
          <div
            ref={outputRef}
            onClick={() => inputRef.current?.focus()}
            className="h-[310px] cursor-text overflow-y-auto p-4 font-mono text-xs leading-relaxed sm:h-[340px]"
          >
            {entries.map((entry) => (
              <div key={entry.id} className="mb-3 last:mb-1">
                {entry.command && (
                  <div className="flex items-center gap-2">
                    <span className={toneClassMap.emerald}>➜</span>
                    <span className={toneClassMap.amber}>~</span>
                    <span
                      className={isLight ? "text-[#161314]" : "text-[#f4ede2]"}
                    >
                      {entry.command}
                    </span>
                  </div>
                )}
                <div className="mt-1 space-y-0.5 pl-4">
                  {entry.lines.map((line) => (
                    <div
                      key={line.id}
                      className={`whitespace-pre-wrap break-words ${
                        toneClassMap[line.tone ?? "default"]
                      }`}
                    >
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {/* Active input line */}
            <div className="mt-2 flex items-center gap-2">
              <span className={toneClassMap.emerald}>➜</span>
              <span className={toneClassMap.amber}>~</span>
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="type a command (e.g. help, ls projects/)"
                aria-label="Terminal command input"
                spellCheck={false}
                autoComplete="off"
                className={`w-full bg-transparent font-mono text-xs focus:outline-none ${
                  isLight
                    ? "text-[#161314] placeholder:text-[#7c7167]"
                    : "text-[#f4ede2] placeholder:text-[#7d6e63]"
                }`}
              />
            </div>
          </div>

          {/* Quick-run command bar */}
          <div
            className={`flex flex-wrap items-center gap-1.5 border-t px-3 py-2.5 ${topBarBg}`}
          >
            <span
              className={`mr-1 font-mono text-[10px] uppercase tracking-wider ${
                isLight ? "text-[#6c6157]" : "text-[#9a8b7e]"
              }`}
            >
              quick_run:
            </span>
            {quickCommands.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => executeCommand(cmd)}
                className={`rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${chipClass}`}
              >
                {cmd}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="h-[360px] overflow-y-auto p-4 font-mono text-xs leading-relaxed sm:h-[390px]">
          <div
            className={`mb-3 flex items-center justify-between border-b pb-2 text-[11px] ${
              isLight ? "border-[#161314]/12" : "border-[var(--border-subtle)]"
            }`}
          >
            <div>
              <span className={toneClassMap.emerald}>GET</span>{" "}
              <span className={toneClassMap.default}>/api/v1/profile</span>
            </div>
            <span
              className={`rounded px-2 py-0.5 ${
                isLight
                  ? "bg-[#1d6e5c]/12 text-[#1d6e5c]"
                  : "bg-[#67b7a4]/15 text-[#7bd1bd]"
              }`}
            >
              200 OK · 14ms
            </span>
          </div>
          <pre
            className={`whitespace-pre-wrap break-words ${toneClassMap.default}`}
          >
            {apiPayload}
          </pre>
        </div>
      )}
    </div>
  );
}

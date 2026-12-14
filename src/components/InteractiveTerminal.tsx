"use client";

import { useEffect, useRef, useState } from "react";
import { portfolioData } from "@/data/portfolio";
import type { LandmarkId } from "@/data/world";

export interface InteractiveTerminalProps {
  onWarpLandmark?: (id: LandmarkId) => void;
  onOverview?: () => void;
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

const KNOWN_COMMANDS = [
  "help",
  "whoami",
  "ls",
  "ls projects/",
  "cat stack.json",
  "curl /health",
  "experience",
  "contact",
  "scan",
  "overview",
  "warp core",
  "warp forge",
  "warp constellation",
  "warp chronicle",
  "warp obelisk",
  "warp beacon",
  "cd about",
  "cd projects",
  "cd stack",
  "cd experience",
  "cd contact",
  "clear",
];

const toneClassMap: Record<NonNullable<OutputLine["tone"]>, string> = {
  default: "text-slate-300",
  emerald: "text-emerald-400",
  cyan: "text-sky-400",
  amber: "text-amber-300",
  violet: "text-violet-400",
  muted: "text-slate-500",
  error: "text-rose-400",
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
          text: `focus     => backend systems, distributed APIs, AI/LLM engineering`,
          tone: "cyan",
        },
        {
          id: "b3",
          text: `location  => ${location} | status: ${portfolioData.identity.availability}`,
          tone: "default",
        },
        {
          id: "b4",
          text: `hint      => type 'help' or click a command chip below`,
          tone: "muted",
        },
      ],
    },
  ];
}

export function InteractiveTerminal({
  onWarpLandmark,
  onOverview,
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
        { id: nextId(), text: "  curl /health      Inspect simulated cluster telemetry", tone: "default" },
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
                text: "  scan              Show discovered chapters & hidden memory shards",
                tone: "cyan" as const,
              },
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
        { id: nextId(), text: `strength : High-throughput APIs, Postgres/Redis, RAG & Agentic AI`, tone: "violet" },
        { id: nextId(), text: `location : ${location}`, tone: "default" },
        { id: nextId(), text: `status   : ${availabilityLabel}`, tone: "amber" },
      ];
    } else if (normalized === "ls" || normalized === "ls projects" || normalized === "ls projects/") {
      lines = [
        { id: nextId(), text: "drwxr-xr-x  systems/ (4 featured repositories)", tone: "muted" },
        ...portfolioData.projects.map((p) => ({
          id: nextId(),
          text: `  [${p.status.padEnd(11)}] ${p.slug.padEnd(14)} — ${p.tagline}`,
          tone: (p.categories.includes("ai") ? "violet" : "cyan") as OutputLine["tone"],
        })),
        { id: nextId(), text: "Tip: run `cd projects` to inspect architecture diagrams.", tone: "muted" },
      ];
    } else if (normalized === "cat stack.json" || normalized === "stack") {
      lines = [
        { id: nextId(), text: "{", tone: "muted" },
        { id: nextId(), text: '  "languages": ["Python", "TypeScript", "Go", "SQL"],', tone: "cyan" },
        { id: nextId(), text: '  "ai_engineering": ["RAG", "pgvector", "Tool Calling", "Evals", "vLLM"],', tone: "violet" },
        { id: nextId(), text: '  "backend": ["FastAPI", "Node.js", "PostgreSQL", "Redis", "Kafka", "gRPC"],', tone: "emerald" },
        { id: nextId(), text: '  "frontend_infra": ["Next.js", "React", "Docker", "Kubernetes", "OpenTelemetry"]', tone: "amber" },
        { id: nextId(), text: "}", tone: "muted" },
      ];
    } else if (normalized === "curl /health" || normalized === "health") {
      lines = [
        { id: nextId(), text: "HTTP/2 200 OK  content-type: application/json", tone: "emerald" },
        { id: nextId(), text: '{', tone: "muted" },
        { id: nextId(), text: '  "service": "estifanos-portfolio-core",', tone: "default" },
        { id: nextId(), text: '  "status": "healthy",', tone: "emerald" },
        { id: nextId(), text: '  "api_p99_ms": 38.4,', tone: "amber" },
        { id: nextId(), text: '  "llm_router": { "cache_hit_ratio": 0.44, "ttft_p95_ms": 340 },', tone: "violet" },
        { id: nextId(), text: '  "open_to_work": true', tone: "cyan" },
        { id: nextId(), text: '}', tone: "muted" },
      ];
    } else if (normalized === "experience" || normalized === "git log") {
      lines = portfolioData.experience.map((exp) => ({
        id: nextId(),
        text: `* ${exp.commitHash} (${exp.period}) ${exp.role} @ ${exp.company}`,
        tone: "default" as const,
      }));
      lines.push({
        id: nextId(),
        text: "Run `cd experience` for full impact metrics.",
        tone: "muted",
      });
    } else if (normalized === "contact") {
      lines = [
        { id: nextId(), text: `email    => ${portfolioData.identity.email}`, tone: "emerald" },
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
          text: `  landmarks : ${worldStats.landmarksFound} / ${worldStats.totalLandmarks} awakened`,
          tone: "cyan",
        },
        {
          id: nextId(),
          text: `  shards    : ${worldStats.shardsFound} / ${worldStats.totalShards} memory fragments recovered`,
          tone: "violet",
        },
        {
          id: nextId(),
          text: "  hint      : try wandering past the outer rings — even behind where you spawned.",
          tone: "muted",
        },
      ];
    } else if (normalized === "overview" && onOverview) {
      onOverview();
      lines = [
        { id: nextId(), text: "Camera pulling back to panoramic cluster view...", tone: "emerald" },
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
          { id: nextId(), text: `Engaging thrusters -> warping to [${dest}]...`, tone: "emerald" },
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
          { id: nextId(), text: `Warping to ${warpFallback[target]}...`, tone: "emerald" },
        ];
      } else if (sectionId) {
        scrollToSection(sectionId);
        lines = [
          { id: nextId(), text: `Navigating to #${sectionId}...`, tone: "emerald" },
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
      const match = KNOWN_COMMANDS.find((cmd) =>
        cmd.startsWith(input.toLowerCase())
      );
      if (match) setInput(match);
    }
  };

  const apiPayload = JSON.stringify(
    {
      engineer: portfolioData.identity.name,
      role: portfolioData.identity.role,
      specialties: [
        "Distributed Backends & APIs",
        "AI / LLM Engineering (RAG, Agents, Evals)",
        "Full-Stack TypeScript & Next.js",
      ],
      primary_stack: {
        backend: ["Python", "Go", "Node.js", "PostgreSQL", "Redis", "Kafka"],
        ai: ["Hybrid RAG", "pgvector", "Tool Calling", "LLM Evals", "vLLM"],
        frontend: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
      },
      status: portfolioData.identity.availability,
      contact: portfolioData.identity.email,
    },
    null,
    2
  );

  return (
    <div className="terminal-shadow flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      {/* Terminal window top chrome */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[#0a0e14] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-2 font-mono text-[11px] text-slate-500">
            zsh — {portfolioData.identity.handle}@{portfolioData.identity.hostname}
          </span>
        </div>

        {/* Shell / JSON API switcher */}
        <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[#070a0f] p-0.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setActiveTab("shell")}
            className={`rounded px-2 py-0.5 transition-colors ${
              activeTab === "shell"
                ? "bg-emerald-500/20 text-emerald-300"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            shell
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("api")}
            className={`rounded px-2 py-0.5 transition-colors ${
              activeTab === "api"
                ? "bg-sky-500/20 text-sky-300"
                : "text-slate-500 hover:text-slate-300"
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
                    <span className="text-emerald-400">➜</span>
                    <span className="text-sky-400">~</span>
                    <span className="text-slate-100">{entry.command}</span>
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
              <span className="text-emerald-400">➜</span>
              <span className="text-sky-400">~</span>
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
                className="w-full bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Quick-run command bar */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] bg-[#0a0e14]/90 px-3 py-2.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-slate-500">
              quick_run:
            </span>
            {QUICK_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => executeCommand(cmd)}
                className="rounded border border-slate-700/70 bg-slate-900/80 px-2 py-0.5 font-mono text-[11px] text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-300"
              >
                {cmd}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="h-[360px] overflow-y-auto p-4 font-mono text-xs leading-relaxed sm:h-[390px]">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 text-[11px]">
            <div>
              <span className="text-emerald-400">GET</span>{" "}
              <span className="text-slate-300">/api/v1/profile</span>
            </div>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
              200 OK · 14ms
            </span>
          </div>
          <pre className="whitespace-pre-wrap break-words text-sky-200/90">
            {apiPayload}
          </pre>
        </div>
      )}
    </div>
  );
}

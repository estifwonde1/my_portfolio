/**
 * ============================================================================
 * CENTRAL PORTFOLIO CONFIGURATION (PLACEHOLDER DATA)
 * ============================================================================
 * Edit this file to customize every section of your portfolio, including
 * the interactive terminal outputs, projects, tech stack, experience, and
 * contact details.
 */

export type ProjectCategory = "all" | "ai" | "backend" | "fullstack";

export interface ProjectItem {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categories: Exclude<ProjectCategory, "all">[];
  status: "PRODUCTION" | "OPEN_SOURCE" | "ACTIVE_DEV";
  metrics: { label: string; value: string }[];
  stack: string[];
  architectureFlow: string[];
  highlights: string[];
  repoUrl: string;
  demoUrl?: string;
}

export interface ExperienceItem {
  commitHash: string;
  role: string;
  company: string;
  location: string;
  period: string;
  summary: string;
  impact: string[];
  stack: string[];
}

export interface StackCategory {
  id: string;
  label: string;
  command: string;
  description: string;
  items: { name: string; tag?: string }[];
}

export const portfolioData = {
  identity: {
    name: "Estifanos",
    handle: "estifanos",
    hostname: "prod-cluster",
    role: "Full-Stack Engineer · Backend & AI Systems",
    headline:
      "I architect resilient backends, distributed APIs, and production AI systems.",
    subheadline:
      "Full-stack engineer with a deep bias toward backend architecture, high-throughput data pipelines, and applied LLM engineering — shipping reliable software from database indexes to streaming React interfaces.",
    location: "Remote / Worldwide",
    timezone: "UTC+3",
    availability: "OPEN_TO_OPPORTUNITIES",
    availabilityLabel: "Available for Senior / Staff Backend & AI Roles",
    email: "hello@estifanos.dev",
    resumeUrl: "#contact",
    socials: [
      { label: "GitHub", handle: "github.com/estifanos", url: "https://github.com" },
      { label: "LinkedIn", handle: "linkedin.com/in/estifanos", url: "https://linkedin.com" },
      { label: "X / Twitter", handle: "@estifanos_dev", url: "https://x.com" },
    ],
  },

  heroMetrics: [
    { label: "API_P99_LATENCY", value: "< 42ms", accent: "emerald" as const },
    { label: "DAILY_EVENTS", value: "12M+", accent: "cyan" as const },
    { label: "AI_PIPELINES", value: "RAG & Agents", accent: "violet" as const },
    { label: "UPTIME_SLA", value: "99.98%", accent: "amber" as const },
  ],

  about: {
    intro:
      "I live where systems engineering meets applied AI. While I comfortably build full-stack web products in TypeScript and Next.js, my strongest leverage is behind the scenes: designing fault-tolerant APIs, tuning Postgres at scale, orchestrating asynchronous workers, and turning fragile LLM prototypes into deterministic, evaluated production systems.",
    philosophy: [
      "Measure latency, token cost, and failure modes before adding complexity.",
      "Prefer boring, battle-tested databases (Postgres + Redis) until workload physics demand otherwise.",
      "Treat prompts, retrieval quality, and tool-calling agents like real distributed software — versioned, traced, and tested in CI.",
    ],
    pillars: [
      {
        code: "01",
        title: "Backend & Distributed Systems",
        description:
          "Event-driven architectures, idempotent job queues, relational schema & index optimization, high-throughput REST/gRPC APIs, and caching layers.",
        tags: ["PostgreSQL", "Redis", "Kafka", "Go", "Node.js"],
      },
      {
        code: "02",
        title: "AI & LLM Engineering",
        description:
          "Hybrid vector + lexical RAG pipelines, autonomous tool-calling agent loops, structured output validation, semantic caching, and automated eval harnesses.",
        tags: ["Python", "FastAPI", "pgvector", "Tool Calling", "Evals"],
      },
      {
        code: "03",
        title: "Full-Stack Product Execution",
        description:
          "End-to-end delivery from infrastructure and streaming SSE endpoints to fast, keyboard-friendly TypeScript & Next.js interfaces with real observability.",
        tags: ["TypeScript", "Next.js", "React", "SSE / WS", "OpenTelemetry"],
      },
    ],
  },

  projects: [
    {
      id: "cortexmesh",
      slug: "cortex-mesh",
      name: "CortexMesh",
      tagline: "Multi-agent RAG & tool-execution runtime with automated evals",
      description:
        "Production orchestration engine for domain-specific AI workflows. Combines hybrid BM25 + pgvector retrieval, semantic response caching in Redis, deterministic JSON tool schemas, and real-time SSE token streaming.",
      categories: ["ai", "backend"],
      status: "PRODUCTION",
      metrics: [
        { label: "TTFT (p95)", value: "340ms" },
        { label: "Token Cost", value: "-42%" },
        { label: "Eval Pass Rate", value: "96.4%" },
      ],
      stack: ["Python", "FastAPI", "PostgreSQL", "pgvector", "Redis", "TypeScript", "OpenTelemetry"],
      architectureFlow: [
        "Client (SSE)",
        "FastAPI Gateway",
        "Semantic Cache (Redis)",
        "Hybrid Retriever (BM25 + pgvector)",
        "Agent Loop + Tool Sandbox",
        "Eval & Trace Sink",
      ],
      highlights: [
        "Built reciprocal rank fusion (RRF) across Postgres full-text search and dense embeddings, lifting retrieval recall@5 by 23%.",
        "Implemented Redis semantic caching with cosine similarity thresholds to cut repetitive LLM inference costs by 42%.",
        "Added CI-gated golden dataset evaluations scoring groundedness, tool-call accuracy, and latency regressions.",
      ],
      repoUrl: "https://github.com",
      demoUrl: "https://example.com",
    },
    {
      id: "pulsequeue",
      slug: "pulse-queue",
      name: "PulseQueue",
      tagline: "High-throughput distributed job broker & event ingestion pipeline",
      description:
        "Fault-tolerant asynchronous task and webhook ingestion engine designed for bursty workloads. Features idempotent delivery keys, exponential backoff with jitter, dead-letter inspection, and adaptive worker concurrency.",
      categories: ["backend"],
      status: "OPEN_SOURCE",
      metrics: [
        { label: "Throughput", value: "110k msg/s" },
        { label: "Dispatch p99", value: "18ms" },
        { label: "Zero-Loss", value: "At-least-once" },
      ],
      stack: ["Go", "Kafka", "PostgreSQL", "Redis", "Docker", "Prometheus", "Grafana"],
      architectureFlow: [
        "Ingest Edge (Go)",
        "Schema Validator",
        "Kafka Partitioned Topic",
        "Worker Pool (Idempotent)",
        "Dead-Letter Queue + Replay UI",
      ],
      highlights: [
        "Engineered lock-free batching and PostgreSQL COPY ingestion to sustain 110k events/sec on modest commodity nodes.",
        "Designed transactional outbox + deduplication keys so webhook retries never produce duplicate downstream mutations.",
        "Instrumented end-to-end OpenTelemetry spans and Prometheus saturation alerts for automated queue autoscaling.",
      ],
      repoUrl: "https://github.com",
    },
    {
      id: "syntheval",
      slug: "synth-eval",
      name: "SynthEval",
      tagline: "Full-stack LLM regression testing & prompt observability platform",
      description:
        "Developer platform for benchmarking prompt revisions, model upgrades, and RAG chunking strategies side-by-side. Streams live run results, tracks latency/cost budgets, and blocks degrading PRs via GitHub Actions.",
      categories: ["ai", "fullstack"],
      status: "ACTIVE_DEV",
      metrics: [
        { label: "Models Benchmarked", value: "14+" },
        { label: "Eval Throughput", value: "500 cases/min" },
        { label: "CI Integration", value: "GitHub Action" },
      ],
      stack: ["Next.js", "TypeScript", "FastAPI", "PostgreSQL", "Celery", "Tailwind CSS"],
      architectureFlow: [
        "Next.js Dashboard",
        "REST + SSE API",
        "Async Eval Workers",
        "LLM-as-a-Judge + Deterministic Assertions",
        "Diff Report & PR Comment",
      ],
      highlights: [
        "Built parallelized async runner with rate-limit-aware token buckets across OpenAI, Anthropic, and Gemini providers.",
        "Created interactive side-by-side trace diffs in Next.js showing retrieved chunks, tool calls, and token breakdowns.",
        "Combined deterministic regex/JSON-schema checks with calibrated LLM rubric scoring for reliable CI gating.",
      ],
      repoUrl: "https://github.com",
      demoUrl: "https://example.com",
    },
    {
      id: "vaultedge",
      slug: "vault-edge",
      name: "VaultEdge Gateway",
      tagline: "Multi-tenant API gateway, rate limiter, and metered billing proxy",
      description:
        "Low-latency API management layer for SaaS and AI endpoints. Enforces per-tenant token and request quotas atomically in Redis, handles zero-downtime key rotation, and streams usage rollups to ClickHouse/Postgres.",
      categories: ["backend", "fullstack"],
      status: "PRODUCTION",
      metrics: [
        { label: "Proxy Overhead", value: "< 4ms" },
        { label: "Rate Limit", value: "Atomic Lua" },
        { label: "Tenants", value: "2,500+" },
      ],
      stack: ["TypeScript", "Node.js", "Go", "Redis", "PostgreSQL", "Next.js", "Terraform"],
      architectureFlow: [
        "Incoming Request",
        "Auth & Key Verification",
        "Redis Lua Token Bucket",
        "Upstream Service / LLM",
        "Async Usage Metering Pipeline",
      ],
      highlights: [
        "Wrote atomic Redis Lua sliding-window + token-bucket scripts eliminating race conditions under concurrent API spikes.",
        "Added token-aware rate limiting tailored for LLM streaming endpoints (pre-flight estimate + post-stream reconciliation).",
        "Shipped a self-serve developer portal in Next.js for scoped API key management, webhook logs, and usage alerts.",
      ],
      repoUrl: "https://github.com",
    },
  ] as ProjectItem[],

  stack: [
    {
      id: "languages",
      label: "Languages",
      command: "cat languages.toml",
      description: "Primary languages for backend services, AI pipelines, and full-stack apps.",
      items: [
        { name: "Python", tag: "AI / Backend" },
        { name: "TypeScript", tag: "Full-Stack" },
        { name: "Go", tag: "Systems / APIs" },
        { name: "SQL", tag: "Postgres" },
        { name: "Bash", tag: "Automation" },
      ],
    },
    {
      id: "ai",
      label: "AI & LLM Engineering",
      command: "cat ai-systems.toml",
      description: "Production retrieval, agent orchestration, inference optimization, and evals.",
      items: [
        { name: "RAG & Hybrid Search", tag: "BM25 + Dense" },
        { name: "Agentic Tool Calling", tag: "Structured I/O" },
        { name: "pgvector / Qdrant", tag: "Vector DB" },
        { name: "LLM Evals & Tracing", tag: "CI Gated" },
        { name: "OpenAI / Gemini / Claude APIs" },
        { name: "vLLM & Embeddings", tag: "Inference" },
      ],
    },
    {
      id: "backend",
      label: "Backend & Data",
      command: "cat backend.toml",
      description: "High-reliability APIs, storage engines, caching, and async messaging.",
      items: [
        { name: "FastAPI", tag: "Async Python" },
        { name: "Node.js / NestJS", tag: "REST & WS" },
        { name: "PostgreSQL", tag: "Tuning & Indexing" },
        { name: "Redis", tag: "Cache / Lua / Queues" },
        { name: "Kafka / RabbitMQ", tag: "Event Driven" },
        { name: "gRPC & GraphQL" },
      ],
    },
    {
      id: "infra",
      label: "Infra, Cloud & Full-Stack",
      command: "cat infra-web.toml",
      description: "Containerized deployments, observability, and responsive frontend delivery.",
      items: [
        { name: "Docker & Kubernetes" },
        { name: "AWS / GCP" },
        { name: "OpenTelemetry & Grafana", tag: "Observability" },
        { name: "Next.js & React", tag: "App Router" },
        { name: "Tailwind CSS" },
        { name: "CI/CD & Terraform" },
      ],
    },
  ] as StackCategory[],

  experience: [
    {
      commitHash: "a8f4c21",
      role: "Senior Full-Stack & AI Backend Engineer",
      company: "NovaScale AI (Placeholder)",
      location: "Remote",
      period: "2024 — Present",
      summary:
        "Leading backend architecture and applied AI engineering for a B2B knowledge automation platform serving enterprise engineering teams.",
      impact: [
        "Architected a hybrid RAG and multi-step agent pipeline handling 800k+ daily queries with p95 time-to-first-token under 380ms.",
        "Cut monthly LLM infrastructure spend by 41% via semantic caching, model routing (small vs. frontier models), and prompt compression.",
        "Redesigned PostgreSQL indexing and connection pooling (PgBouncer), reducing peak API p99 latency from 410ms to 42ms.",
        "Built the real-time Next.js streaming workspace and internal eval dashboard used across engineering and product teams.",
      ],
      stack: ["Python", "FastAPI", "TypeScript", "Next.js", "PostgreSQL", "pgvector", "Redis", "AWS"],
    },
    {
      commitHash: "6d19e0b",
      role: "Backend & Distributed Systems Engineer",
      company: "StreamLedger Systems (Placeholder)",
      location: "Remote",
      period: "2022 — 2024",
      summary:
        "Owned core event ingestion APIs, billing ledger microservices, and asynchronous worker infrastructure.",
      impact: [
        "Built an idempotent Kafka + Go ingestion pipeline processing 12M+ daily financial telemetry events with zero data loss.",
        "Implemented distributed rate limiting and multi-tenant API key management backed by Redis Lua scripts.",
        "Introduced OpenTelemetry distributed tracing and automated load testing, raising service uptime to 99.98%.",
      ],
      stack: ["Go", "Node.js", "Kafka", "PostgreSQL", "Redis", "Docker", "Kubernetes", "OpenTelemetry"],
    },
    {
      commitHash: "3b07a94",
      role: "Full-Stack Software Engineer",
      company: "CloudCraft Labs (Placeholder)",
      location: "Hybrid",
      period: "2020 — 2022",
      summary:
        "Shipped customer-facing SaaS workflows, internal developer tools, and REST/GraphQL backend services.",
      impact: [
        "Built full-stack TypeScript/React applications backed by Node.js and PostgreSQL serving 50k+ monthly active users.",
        "Migrated legacy monolith reporting jobs to background queues, slashing dashboard load times by 68%.",
        "Mentored junior engineers on SQL query planning, API contract design, and automated integration testing.",
      ],
      stack: ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "GraphQL", "Docker"],
    },
  ] as ExperienceItem[],
};

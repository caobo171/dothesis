"use client";

import { useState } from "react";
import useSWR from "swr";
import { AlertTriangle, Clock, Coins, Download, Loader2 } from "lucide-react";

import { AttachmentPreview } from "./AttachmentPreview";
import { FileTypeIcon, fileKindOf } from "./FileTypeIcon";
// The per-module slice renderers live in ModuleSlices now — the reconstructed-
// modules card renders the SAME components, so a backfilled M3 looks exactly
// like a live M3 (mermaid model included) instead of a second, worse view.
import { EmptyHint, M1Body, M2Body, M3Body, M4Body, M5Body } from "./ModuleSlices";
import { RoadmapPanel, StepBar, StepList, useRoadmap, type Sub, MODULE_KEY } from "./RoadmapPanel";
import { useArtifactDownload } from "./hooks/useArtifactDownload";
import { useT } from "@/app/lib/i18n/LocaleProvider";
import type { MessageKey } from "@/app/lib/i18n/messages/en";
import {
  exportViewUrl,
  triggerExportDownload,
  triggerUploadDownload,
  swrFetcher as fetcher,
} from "@/app/lib/api";
import { Skeleton } from "@/app/components/ui/skeleton";


// ---- types (kept stable so callers don't change) ---------------------

export type ContextStore = {
  m1_topic: Record<string, any> | null;
  m2_literature: Record<string, any> | null;
  m3_design: Record<string, any> | null;
  m4_analysis: Record<string, any> | null;
  m5_writing: Record<string, any> | null;
};

export type UploadItem = {
  id: string;
  filename: string;
  size_bytes: number;
  mime_type: string;
  page_count: number | null;
  uploaded_at: string;
};

export type ModuleStatusMap = Partial<Record<"M1" | "M2" | "M3" | "M4" | "M5", string>>;

// Workflow position only. `needs_review` was a fourth value here; it outranked
// `done`, replaced the module's progress bar with an amber warning, and the
// roadmap sent the student back to clear it before anything could move on.
// Staleness is now a separate, passive fact — see `stale` below.
type SectionStatus = "done" | "in_progress" | "locked";


/**
 * Right rail — live context_store viewer. Mirrors the design's
 * `ContextPanel` from babel-05-ec044a3a.jsx:
 *
 *   - Header strip: "Workspace" + `context_store.json` chip + "{ }"
 *     raw JSON button
 *   - Stack of `CtxSection` cards, one per module: a color dot per
 *     status, label, optional ⚠ marker, and a "▸" toggle button
 *   - Inside each card: small caps field labels with the actual values
 *     pulled from the slice (research_title, research_questions,
 *     research_gaps, hypotheses, methodology, etc.)
 *   - Footer strip: snapshot timestamp + "View history" link
 *
 * The workflow rail (M1–M5 progress) used to live in this same panel —
 * it moved to WorkflowSidebar on the LEFT. This pane is now read-only
 * data inspection: what the agent has committed to your project state.
 */
export function ContextPanel({
  projectId,
  contextStore,
  uploads,
  currentModule,
  moduleStatus,
  staleModules,
  threadCredits,
  onSendMessage,
  roadmapRefreshKey,
  runLive = false,
  loading = false,
}: {
  projectId?: string;
  /**
   * Project row hasn't landed yet. Without this the panel is given a null
   * store and every card says "Topic not set yet" — the same empty-state
   * flash the chat pane used to do, next to a thread that is still a
   * skeleton. Chrome (the "Workspace" header) stays; the cards pulse.
   */
  loading?: boolean;
  contextStore: ContextStore;
  uploads: UploadItem[];
  currentModule?: string;
  moduleStatus?: ModuleStatusMap;
  /** Modules whose content predates a later upstream edit. Advisory: it adds a
   *  note inside the card and changes nothing else. */
  staleModules?: string[];
  /** Total credits spent in the current thread — shown in the header. */
  threadCredits?: number;
  /** F2: when the host can post into chat, the roadmap Next-card CTAs use this
   *  to one-click act. Optional — the panel is read-only without it. */
  onSendMessage?: (text: string) => void;
  /** F2: bump to force the roadmap to re-fetch (e.g. after a turn completes). */
  roadmapRefreshKey?: number;
  /**
   * An Auto Thesis run is in flight, so this panel has to follow it.
   *
   * The run writes the entire context_store from a subprocess over twenty
   * minutes and nothing here would hear about it: the roadmap loaded once on
   * mount. So the rail told a student to "Confirm M3 is done" while the run was
   * doing M3, and never showed the blocker M4 raised afterwards.
   */
  runLive?: boolean;
}) {
  const t = useT();
  const [showRaw, setShowRaw] = useState(false);
  // Fetched once here, then split two ways: the Next card stays in
  // RoadmapPanel, and each module's sub-steps ride on that module's own card
  // instead of a second list above them.
  const roadmap = useRoadmap(projectId, roadmapRefreshKey, runLive ? 15000 : 0);
  const substepsOf = (id: string): Sub[] =>
    roadmap?.modules?.find(m => m.id === id)?.substeps ?? [];

  const sectionStatus = (id: keyof ModuleStatusMap, data: Record<string, any> | null): SectionStatus => {
    const raw = moduleStatus?.[id];
    // Tolerate a `needs_review` still sitting in an unmigrated row or an
    // in-flight response: it always meant "was done, then invalidated", so it
    // reads as done and the staleness shows up through staleModules instead.
    if (raw === "needs_review" || raw === "done" || data?.confirmed_at) return "done";
    if (raw === "in_progress" || id === currentModule) return "in_progress";
    return "locked";
  };
  const isStale = (id: keyof ModuleStatusMap) =>
    (staleModules ?? []).includes(id) || moduleStatus?.[id] === "needs_review";

  return (
    <aside
      // Fluid width — the parent (ChatShellLayout) sets the width via a
      // drag handle now. min-w-0 lets long titles/labels wrap inside the
      // narrower lower bound (~280px).
      className="w-full min-w-0 border-l border-ink-200 bg-white h-full flex flex-col overflow-hidden"
      data-testid="context-panel"
      aria-busy={loading || undefined}
    >
      {/* Header */}
      <div className="flex h-[60px] min-h-[60px] items-center gap-2 border-b border-ink-200 px-[18px] py-0">
        {/* "Workspace", not "Context store": the panel is the container for two
            file groups now labelled Context (inputs) and Outputs, so reusing
            "Context" for the whole panel would clash with the Context card
            inside it. The context_store.json chip below keeps the underlying
            name visible for anyone who knows it. */}
        <span className="text-[14px] font-bold shrink-0 whitespace-nowrap">{t("context.workspace")}</span>
        <span className="inline-flex items-center min-w-0 px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 text-[11px] font-semibold font-mono truncate">
          context_store.json
        </span>
        <span className="flex-1 min-w-[6px]" />
        {typeof threadCredits === "number" && threadCredits > 0 && (
          <span
            title={t("context.threadCredits")}
            className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap text-[11px] font-semibold text-amber-600"
          >
            <Coins className="w-3 h-3" aria-hidden />
            {threadCredits.toLocaleString()}
          </span>
        )}
        <button
          type="button"
          onClick={() => setShowRaw(s => !s)}
          aria-label={t("context.rawJson.toggle")}
          title={t("context.rawJson")}
          className="w-7 h-7 shrink-0 rounded-md text-ink-500 hover:bg-ink-100 hover:text-ink-900 inline-flex items-center justify-center text-[13px] font-mono transition-colors"
        >
          {"{}"}
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
        {loading ? (
          <ContextPanelSkeleton />
        ) : showRaw ? (
          <pre className="text-[11.5px] font-mono text-ink-700 bg-ink-50 rounded-lg p-3 leading-snug overflow-x-auto">
            {JSON.stringify(contextStore, null, 2)}
          </pre>
        ) : (
          <>
            {/* F2: the derived coaching roadmap + Next card leads the student
                from real state. Mounted above the per-module cards. */}
            {projectId && (
              <RoadmapPanel data={roadmap} onSendMessage={onSendMessage} />
            )}
            <CtxSection
              label={t(MODULE_KEY.M1)}
              moduleId="M1"
              status={sectionStatus("M1", contextStore.m1_topic)}
              stale={isStale("M1")}
              substeps={substepsOf("M1")}
            >
              <M1Body data={contextStore.m1_topic} />
            </CtxSection>

            <CtxSection
              label={t(MODULE_KEY.M2)}
              moduleId="M2"
              status={sectionStatus("M2", contextStore.m2_literature)}
              stale={isStale("M2")}
              substeps={substepsOf("M2")}
            >
              <M2Body data={contextStore.m2_literature} />
            </CtxSection>

            <CtxSection
              label={t(MODULE_KEY.M3)}
              moduleId="M3"
              status={sectionStatus("M3", contextStore.m3_design)}
              stale={isStale("M3")}
              substeps={substepsOf("M3")}
            >
              <M3Body data={contextStore.m3_design} />
            </CtxSection>

            <CtxSection
              label={t(MODULE_KEY.M4)}
              moduleId="M4"
              status={sectionStatus("M4", contextStore.m4_analysis)}
              stale={isStale("M4")}
              substeps={substepsOf("M4")}
            >
              <M4Body data={contextStore.m4_analysis} />
            </CtxSection>

            {/* One writing step, not two — the discussion of findings is
                written INSIDE the closing chapter rather than as a chapter
                of its own (agent/roadmap.py ROADMAP["M5"]). */}
            <CtxSection
              label={t(MODULE_KEY.M5)}
              moduleId="M5"
              status={sectionStatus("M5", contextStore.m5_writing)}
              stale={isStale("M5")}
              substeps={substepsOf("M5")}
            >
              <M5Body data={contextStore.m5_writing} />
            </CtxSection>

            {projectId && <ExportsSection projectId={projectId} />}

            {uploads.length > 0 && (
              <CtxSection label={t("chatA.context.inputs", { count: uploads.length })} status="in_progress">
                <UploadsList uploads={uploads} />
              </CtxSection>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-ink-200 bg-ink-50 flex items-center gap-2 text-[11.5px] text-ink-500">
        <Clock className="w-3 h-3" />
        <span>{t("context.live")}</span>
        <span className="flex-1" />
        <button
          type="button"
          className="text-primary-600 font-semibold text-[12px] hover:underline"
        >
          {t("context.viewHistory")}
        </button>
      </div>
    </aside>
  );
}


// Same card stack the loaded panel uses (NEXT + five modules + Exports),
// so the rail doesn't jump when the project lands. Pulse bars, not the
// empty-module sentences — those are a claim about state we don't have yet.
function ContextPanelSkeleton() {
  const t = useT();
  return (
    <div
      className="flex flex-col gap-3"
      data-testid="context-panel-skeleton"
      aria-label={t("chatA.context.loading")}
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="border border-ink-200 rounded-xl bg-white px-3.5 py-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-ink-200 animate-pulse shrink-0" />
            <Skeleton className="h-3 w-36" />
          </div>
          <Skeleton className="h-2.5 w-full mt-3" />
          <Skeleton className="h-2.5 w-2/3 mt-2" />
        </div>
      ))}
    </div>
  );
}


// ---- per-module section card ---------------------------------------

function CtxSection({
  label,
  status,
  stale = false,
  moduleId,
  substeps = [],
  children,
}: {
  label: string;
  status: SectionStatus;
  /** Content predates a later upstream edit. Renders a note inside the card;
   *  deliberately does NOT touch the status dot or the step bar. */
  stale?: boolean;
  /** This module's roadmap sub-steps. Shown as a bar in the header (with the
   *  step names on hover) and in full when the card is expanded — replacing
   *  the separate strikethrough checklist that listed every module a second
   *  time above these cards. */
  substeps?: Sub[];
  /** Stable machine-readable hook for E2E assertions ("M1".."M5"). The
   *  status dot is a Tailwind class — style-coupled and unassertable — so
   *  tests read data-status instead (2026-07-08 e2e-testing spec). Only the
   *  five module cards pass this; the Exports/Uploads cards omit it so they
   *  get no testid and their data-status is inert. */
  moduleId?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const [collapsed, setCollapsed] = useState(false);
  const dot = STATUS_DOT[status];
  return (
    <div
      className="border border-ink-200 rounded-xl bg-white"
      data-testid={moduleId ? `ctx-${moduleId}` : undefined}
      data-status={status}
    >
      <button
        type="button"
        onClick={() => setCollapsed(c => !c)}
        className="w-full px-3.5 pt-3 pb-2 flex items-center gap-2 text-left hover:bg-ink-50/60 transition-colors rounded-t-xl"
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
        <span className="text-[12.5px] font-bold text-ink-800">{label}</span>
        <span className="flex-1" />
        <StepBar substeps={substeps} />
        <span className="text-ink-400 text-[11px]">{collapsed ? "▸" : "▾"}</span>
      </button>
      {!collapsed && (
        <div className="px-3.5 pb-3.5">
          {stale && (
            // A note, not a gate. The module keeps its status and its progress
            // bar; this only tells the student that something it was built on
            // changed afterwards, so they can decide whether to revisit it.
            // Nothing here blocks export or re-orders what comes next.
            <div className="mb-2 text-[11px] text-ink-500 flex items-start gap-1.5">
              <AlertTriangle className="w-3 h-3 mt-[2px] shrink-0" />
              <span>{t("chatA.context.stale")}</span>
            </div>
          )}
          <StepList substeps={substeps} />
          {children}
        </div>
      )}
    </div>
  );
}

const STATUS_DOT: Record<SectionStatus, string> = {
  done:         "bg-emerald-600",
  in_progress:  "bg-primary-600",
  locked:       "bg-ink-300",
};


// --- Exports (module-agnostic) ---

type ExportRow = {
  id: string;
  scope: string;   // "full" | "M1".."M4"
  kind: string;    // "docx" | "pdf"
  filename: string;
  size_bytes: number;
  created_at: string | null;
  download_url: string;
};

const _DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Catalogue keys, not labels. An unknown scope still falls through to the raw
// backend string, which is why these maps stay partial.
const _SCOPE_KEY = {
  full: "export.scope.full", M1: "export.scope.M1", M2: "export.scope.M2",
  M3: "export.scope.M3", M4: "export.scope.M4", M5: "export.scope.M5",
} as const;

// FIVE chapters, not six: `conclusion` IS Chương 5 now (the discussion of
// findings is written inside it), so it takes the "Chương 5" tag that used to
// belong to the retired `discussion` key — matching orchestrator.tools
// .m5_writing.M5_CHAPTER_TITLES_VI.
const _CHAPTER_SCOPE_KEY = {
  intro: "export.scope.chapter.intro", lit_review: "export.scope.chapter.lit_review",
  methodology: "export.scope.chapter.methodology", results: "export.scope.chapter.results",
  conclusion: "export.scope.chapter.conclusion",
} as const;

/** `scope` is a backend protocol string ("full", "M1,M2", "chapter:intro|…").
 *
 *  `t` is passed in rather than pulled from useT() because this is a plain
 *  function, called from render and asserted directly in tests — the labels
 *  used to be hardcoded Vietnamese, which an English session read as the name
 *  of its own thesis.
 */
export function formatExportScope(scope: string, t: (key: MessageKey) => string): string {
  const value = (scope || "").trim();
  if (!value) return t("export.scope.document");
  if (value === "full") return t("export.scope.full");
  if (value.toLowerCase().startsWith("chapter:")) {
    const names = value.slice(8).split("|").map(name => name.trim().toLowerCase()).filter(Boolean);
    if (names.join("|") === "intro|lit_review|methodology") return t("export.scope.chapters1to3");
    return names.map(name => {
      const key = _CHAPTER_SCOPE_KEY[name as keyof typeof _CHAPTER_SCOPE_KEY];
      return key ? t(key) : name;
    }).join(" + ");
  }
  return value.split(",").map(part => part.trim()).filter(Boolean)
    .map(module => {
      const key = _SCOPE_KEY[module as keyof typeof _SCOPE_KEY];
      return key ? t(key) : module;
    }).join(" + ");
}

function ExportsSection({ projectId }: { projectId: string }) {
  const t = useT();
  // Fetch the project's exports list (newest first). Revalidates on focus so a
  // freshly-agent-generated export shows up without a manual reload.
  const { data } = useSWR<ExportRow[]>(`/projects/${projectId}/exports/list`, fetcher);
  const rows = data ?? [];
  return (
    <CtxSection
      label={`${t("context.section.outputs")}${rows.length ? ` (${rows.length})` : ""}`}
      status="in_progress"
    >
      {rows.length === 0 ? (
        <EmptyHint text={t("context.outputs.empty")} />
      ) : (
        <div className="space-y-1.5">
          {rows.map(r => <ExportRowItem key={r.id} row={r} />)}
        </div>
      )}
    </CtxSection>
  );
}

// Outputs row — the same two-action shape as UploadRow below, for the same
// reason: the row OPENS the file and a separate button downloads it.
//
// These rows are the thesis the student is about to hand in, and the only way
// to see whether an export was any good used to be "save it, find it, open
// Word". Reviewing it is the common action; saving it is the one you do once at
// the end. Same AttachmentPreview as the Context rows, so there is one docx/pdf
// renderer. The preview reads /exports/{filename}/raw (same-origin, inline);
// downloading still goes through the 302-to-S3 route, which is what gives the
// saved file its meaningful name.
export function ExportRowItem({ row }: { row: ExportRow }) {
  const size =
    row.size_bytes >= 1024 * 1024
      ? `${(row.size_bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${(row.size_bytes / 1024).toFixed(0)} KB`;
  const t = useT();
  const [preview, setPreview] = useState(false);
  // Was `void triggerExportDownload(...)`: the token mint showed nothing while
  // in flight and swallowed its own failure. The spinner takes the file icon's
  // slot so the row keeps its width.
  const { busy, error, start } = useArtifactDownload();
  const label = `${row.kind.toUpperCase()} · ${formatExportScope(row.scope, t)}`;
  return (
    <>
    <div className="w-full flex items-stretch rounded-lg border border-ink-200 bg-white transition-colors hover:border-primary-300 hover:bg-primary-50">
      <button
        type="button"
        onClick={() => setPreview(true)}
        aria-label={t("preview.open", { name: label })}
        title={t("preview.open", { name: label })}
        className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1.5 text-left rounded-l-lg"
      >
        <FileTypeIcon kind={row.kind} className="w-[18px] h-[22px] shrink-0" />
        <span className="font-serif text-[12px] font-extrabold text-ink-900 shrink-0">
          {row.kind.toUpperCase()}
        </span>
        <span className="text-[11.5px] font-semibold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded truncate min-w-0">
          {formatExportScope(row.scope, t)}
        </span>
        <span className="text-ink-400 text-[11.5px] ml-auto shrink-0">{size}</span>
      </button>
      <button
        type="button"
        aria-busy={busy}
        onClick={() => void start(() => triggerExportDownload(row.download_url))}
        aria-label={t("preview.download", { name: label })}
        title={t("preview.download", { name: label })}
        className={`shrink-0 px-2.5 flex items-center rounded-r-lg transition-colors ${
          busy ? "text-primary-600 cursor-progress" : "text-ink-400 hover:text-primary-600"
        }`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
        ) : (
          <Download className="w-3.5 h-3.5" aria-hidden />
        )}
      </button>
    </div>
    {error && (
      <div className="text-[11px] text-[#8E6B2A] px-2.5 pt-1" role="alert">{error}</div>
    )}
    {preview && (
      <AttachmentPreview
        // No upload_id: an export is not an upload. The title leads with the
        // scope label, which is what the student recognises — and because that
        // puts the real filename in brackets, the name no longer ENDS in
        // ".docx", so the mime is what has to carry the kind detection.
        meta={{
          upload_id: "",
          filename: `${formatExportScope(row.scope, t)} (${row.filename})`,
          size_bytes: row.size_bytes,
          mime_type: row.kind === "pdf" ? "application/pdf" : _DOCX_MIME,
        }}
        load={async () => (await exportViewUrl(row.download_url)) ?? ""}
        onDownload={() => start(() => triggerExportDownload(row.download_url))}
        // We generated this file; there is no extraction of it to show.
        hasTextTab={false}
        onClose={() => setPreview(false)}
      />
    )}
    </>
  );
}

// Uploads row — same shape as ExportRowItem, with two differences.
//
// 1. The row OPENS the file, in the same AttachmentPreview modal the chat chips
//    use. These rows name files the student can no longer see anywhere else, so
//    a click should answer "what's in it?" — downloading and opening Word is
//    the fallback, not the only move. Reusing the chat component means one
//    docx/pdf renderer and one extracted-text tab, not a second, worse viewer.
// 2. Download moved to its own button on the right. It used to be the row's
//    only action, with that Download glyph as decoration inside the button;
//    now that the row previews, the glyph has to be separately clickable (and
//    a button can't nest inside a button).
//
// The icon kind comes from fileKindOf(), which reads the extension: the old
// `mime.includes("pdf") ? "pdf" : "file"` put every .docx on the generic grey
// sheet even though FileTypeIcon has drawn a Word badge all along.
const UPLOADS_PREVIEW = 5;

function UploadsList({ uploads }: { uploads: UploadItem[] }) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const hidden = uploads.length - UPLOADS_PREVIEW;
  const visible = expanded ? uploads : uploads.slice(0, UPLOADS_PREVIEW);

  return (
    <div className="space-y-1.5">
      {visible.map(u => <UploadRow key={u.id} upload={u} />)}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(e => !e)}
          className="text-[11.5px] text-primary-600 font-medium pt-1 hover:underline"
        >
          {expanded
            ? t("context.uploads.showLess")
            : t("context.uploads.more", { count: hidden })}
        </button>
      )}
    </div>
  );
}

function UploadRow({ upload }: { upload: UploadItem }) {
  const t = useT();
  const [preview, setPreview] = useState(false);
  const { busy, error, start } = useArtifactDownload();
  return (
    <>
    <div className="w-full flex items-stretch rounded-lg border border-ink-200 bg-white transition-colors hover:border-primary-300 hover:bg-primary-50">
      <button
        type="button"
        onClick={() => setPreview(true)}
        // Labelled, not left to the filename inside it: the row now holds two
        // buttons over the same file, and "paper.pdf" / "Download paper.pdf"
        // doesn't say which one opens it.
        aria-label={t("preview.open", { name: upload.filename })}
        title={t("preview.open", { name: upload.filename })}
        className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1.5 text-left rounded-l-lg"
      >
        <FileTypeIcon
          kind={fileKindOf(upload.filename, upload.mime_type)}
          className="w-[18px] h-[22px] shrink-0"
        />
        <span className="text-[12.5px] text-ink-800 truncate min-w-0">
          {upload.filename}
        </span>
        {upload.page_count != null && (
          <span className="text-[11px] text-ink-400 tabular-nums shrink-0">
            {t("chatA.context.pages", { count: upload.page_count })}
          </span>
        )}
      </button>
      <button
        type="button"
        aria-busy={busy}
        onClick={() => void start(() => triggerUploadDownload(upload.id))}
        aria-label={t("preview.download", { name: upload.filename })}
        title={t("preview.download", { name: upload.filename })}
        className={`shrink-0 px-2.5 flex items-center rounded-r-lg transition-colors ${
          busy ? "text-primary-600 cursor-progress" : "text-ink-400 hover:text-primary-600"
        }`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
        ) : (
          <Download className="w-3.5 h-3.5" aria-hidden />
        )}
      </button>
    </div>
    {error && (
      <div className="text-[11px] text-[#8E6B2A] px-2.5 pt-1" role="alert">{error}</div>
    )}
    {preview && (
      <AttachmentPreview
        // UploadItem is the same file AttachmentChipMeta describes, under the
        // list endpoint's field names — `id` is the upload_id the modal fetches.
        meta={{
          upload_id: upload.id,
          filename: upload.filename,
          size_bytes: upload.size_bytes,
          mime_type: upload.mime_type,
        }}
        onClose={() => setPreview(false)}
      />
    )}
    </>
  );
}

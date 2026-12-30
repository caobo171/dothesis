"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "./icons";
import { apiFetch, ApiError } from "../lib/api";
import { ConfirmDialog } from "./common/ConfirmDialog";
import { useT } from "../lib/i18n/LocaleProvider";

const PHASE_KEYS = {
  research: "app.phase.research",
  structure: "app.phase.structure",
  compose: "app.phase.compose",
  qa: "app.phase.qa",
  compile: "app.phase.compile",
  export: "app.phase.export",
};

const phaseName = (t, phase) => (PHASE_KEYS[phase] ? t(PHASE_KEYS[phase]) : phase);

export const PaperShell = ({ paper, jobId, latestJob, tab, setTab, onJobChanged, children }) => {
  const t = useT();
  const tabs = [
    { id: "run", label: t("app.paper.tabRun") },
    { id: "editor", label: t("app.paper.tabDraft") },
    { id: "citations", label: t("app.paper.tabCitations") },
    { id: "export", label: t("app.paper.tabExport") },
  ];

  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState(null);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [resumeError, setResumeError] = useState(null);

  const performStop = async () => {
    if (!jobId) return;
    setStopping(true);
    setStopError(null);
    try {
      await apiFetch(`/jobs/${jobId}/cancel`, { method: "POST" });
      onJobChanged?.();
      setStopConfirmOpen(false);
    } catch (e) {
      setStopError(e instanceof ApiError ? e.message : t("app.paper.stopFailed"));
    } finally {
      setStopping(false);
    }
  };

  const resume = async () => {
    setResuming(true);
    setResumeError(null);
    try {
      const resp = await apiFetch(`/papers/${paper.id}/resume`, { method: "POST" });
      onJobChanged?.();
      // Navigating to the run tab so the user sees progress streaming.
      setTab("run");
      if (resp?.resumed_from_phase) {
        // Small toast-style hint via console; visible state-change is the running banner itself.
        console.info(`Resumed from phase: ${resp.resumed_from_phase}`);
      }
    } catch (e) {
      const code = e?.body?.error?.code;
      if (code === "no_checkpoint") {
        setResumeError(t("app.paper.noCheckpointError"));
      } else if (code === "already_running") {
        setResumeError(t("app.paper.alreadyRunning"));
      } else {
        setResumeError(e instanceof ApiError ? e.message : t("app.paper.resumeFailed"));
      }
    } finally {
      setResuming(false);
    }
  };

  const canResume =
    (paper.status === "failed" || paper.status === "canceled") &&
    latestJob?.has_checkpoint === true;

  const statusLabel =
    {
      running: t("app.paper.statusGenerating"),
      done: t("app.paper.statusComplete"),
      failed: t("app.paper.statusFailed"),
      draft: t("app.paper.statusDraft"),
    }[paper.status] || paper.status || "";

  const statusColor =
    {
      running: "var(--blue-600)",
      done: "var(--ok-fg)",
      failed: "var(--stop-fg)",
    }[paper.status] || "var(--ink-400)";

  return (
    <div className="main">
      <div
        style={{
          background: "var(--paper)",
          borderBottom: "1px solid var(--ink-100)",
          padding: "16px 40px 0",
        }}
      >
        {/* Title row */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 36 }}>
          <Link
            href="/"
            style={{
              padding: "6px 8px",
              color: "var(--ink-500)",
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              fontSize: 13,
              fontWeight: 600,
              borderRadius: 8,
              textDecoration: "none",
            }}
          >
            <Icon name="arrow-left" size={14} />
          </Link>
          <div
            style={{
              flex: 1,
              minWidth: 0,
              fontFamily: "var(--font-serif)",
              fontSize: 17,
              fontWeight: 600,
              letterSpacing: "-0.005em",
              color: "var(--ink-900)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {paper.title}
          </div>
          {paper.status === "running" && jobId && (
            <>
              <CheckpointBadge latestJob={latestJob} />
              <button
                type="button"
                onClick={() => setStopConfirmOpen(true)}
                disabled={stopping}
                className="btn btn-ghost btn-sm"
                style={{ color: "var(--stop-fg)", fontWeight: 700 }}
              >
                <Icon name="stop" size={12} /> {stopping ? t("app.paper.stopping") : t("app.paper.stop")}
              </button>
            </>
          )}
          {canResume && (
            <button
              type="button"
              onClick={resume}
              disabled={resuming}
              className="btn btn-secondary btn-sm"
            >
              <Icon name="play" size={12} /> {resuming
                ? t("app.paper.resuming")
                : latestJob?.completed_phase
                  ? t("app.paper.resumeFrom", { phase: phaseName(t, latestJob.completed_phase) })
                  : t("app.paper.resume")}
            </button>
          )}
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12.5,
              fontWeight: 700,
              color: statusColor,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: 999,
                background: statusColor,
                animation:
                  paper.status === "running" ? "pulse 1.6s ease-in-out infinite" : "none",
              }}
            />
            {statusLabel}
          </span>
        </div>

        {(stopError || resumeError) && (
          <div
            style={{
              marginTop: 8,
              fontSize: 12,
              color: "var(--stop-fg)",
              fontWeight: 600,
            }}
          >
            {stopError || resumeError}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginTop: 14 }}>
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTab(tb.id)}
              style={{
                padding: "10px 14px 12px",
                border: "none",
                background: "transparent",
                fontWeight: 700,
                fontSize: 13.5,
                color: tab === tb.id ? "var(--ink-900)" : "var(--ink-500)",
                cursor: "pointer",
                position: "relative",
              }}
            >
              {tb.label}
              {tab === tb.id && (
                <span
                  style={{
                    position: "absolute",
                    left: 12,
                    right: 12,
                    bottom: -1,
                    height: 2,
                    background: "var(--blue-600)",
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </div>

      {children}

      <ConfirmDialog
        open={stopConfirmOpen}
        title={t("app.paper.stopTitle")}
        description={
          !latestJob?.has_checkpoint
            ? t("app.paper.stopDescNone")
            : latestJob.completed_phase
              ? t("app.paper.stopDescPhase", { phase: phaseName(t, latestJob.completed_phase) })
              : t("app.paper.stopDescPrevious")
        }
        confirmLabel={t("app.paper.stopConfirm")}
        cancelLabel={t("app.paper.keepGoing")}
        destructive
        busy={stopping}
        onConfirm={performStop}
        onCancel={() => setStopConfirmOpen(false)}
      />
    </div>
  );
};

function CheckpointBadge({ latestJob }) {
  const hasCheckpoint = latestJob?.has_checkpoint === true;
  const t = useT();
  const phase = latestJob?.completed_phase;
  const baseStyle = {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    fontSize: 11,
    fontWeight: 700,
    padding: "3px 8px",
    borderRadius: 999,
    flexShrink: 0,
  };
  if (hasCheckpoint) {
    return (
      <span
        title={phase ? t("app.paper.checkpointTitlePhase", { phase: phaseName(t, phase) }) : t("app.paper.checkpointTitle")}
        style={{ ...baseStyle, background: "var(--ok-bg)", color: "var(--ok-fg)" }}
      >
        <Icon name="check" size={10} stroke={3} />
        {phase ? t("app.paper.checkpointAt", { phase: phaseName(t, phase) }) : t("app.paper.checkpoint")}
      </span>
    );
  }
  return (
    <span
      title={t("app.paper.noCheckpointTitle")}
      style={{ ...baseStyle, background: "var(--ink-100)", color: "var(--ink-500)" }}
    >
      {t("app.paper.noCheckpoint")}
    </span>
  );
}

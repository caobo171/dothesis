"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, ChevronLeft, ChevronRight, ExternalLink, FileSearch, Loader2, Pause, Play, RotateCcw, X } from "lucide-react";

import { ApiError, apiFetch } from "@/app/lib/api";
import { tokenStore } from "@/app/lib/tokenStore";
import { useT } from "@/app/lib/i18n/LocaleProvider";
import type { TParams } from "@/app/lib/i18n/locale";
import type { MessageKey } from "@/app/lib/i18n/messages/en";
import type { ChapterName } from "./OutlineRail";

export type ClaimAcceptedChapter = {
  revision: string;
  chapterName: ChapterName;
  prose: string;
  documentFingerprint?: string;
};

export type ClaimSource = { id: string; title: string; authors?: string[]; year?: string | number; doi?: string; url?: string; verified?: boolean; provider?: string; venue?: string };
export type ClaimEvidence = { kind: "abstract" | "full_text"; text: string; source_url?: string; relation: "supports" | "partial" | "contradicts" | "irrelevant" };
export type ClaimSuggestion = {
  id: string; chapter: ChapterName; anchor: { from_offset: number; to_offset: number; old_text: string; document_fingerprint?: string };
  classification: string; rationale_vi: string; proposed_text: string | null; source: ClaimSource | null; evidence: ClaimEvidence | null;
  status: "pending" | "accepted" | "rejected" | "stale"; actionable: boolean;
};
export type ClaimReview = {
  review_id: string; status: "running" | "completed"; chunks_total: number; chunks_completed: number; suggestions: ClaimSuggestion[]; warnings: string[];
  coverage: { chars_total: number; chars_processed: number; claims_total: number; claims_assessed: number; claims_unresolved: number; claims_failed?: number };
  sources_verified_unique: number;
  credit_limit?: number;
  billing?: Billing;
  failure?: { kind: "invalid_model_response" | "timeout" | "unexpected"; message: string; retryable: boolean; chunk_index?: number };
};
type Billing = { credits_charged: number; credits_limit: number; prompt_tokens: number; completion_tokens: number; credit_balance: number; pending_calls?: number };
type ClaimProgress = {
  review_id: string; status: "running" | "completed";
  activities: Array<{ stage: string; query?: string; count?: number; at?: string }>;
  billing?: Billing;
};

const CLAIM_CACHE_LIMIT = 6;
const claimSessionCache = new Map<string, ClaimReview>();
const cacheKey = (projectId: string) => `${tokenStore.get() ?? "anonymous"}:${projectId}`;
const safeUrl = (value?: string) => value && /^https?:\/\//i.test(value) ? value : undefined;
const reviewCreditLimit = (review?: ClaimReview | null) => review?.credit_limit ?? review?.billing?.credits_limit;
const apiErrorDetail = (error: unknown) => error instanceof ApiError ? error.body?.error : undefined;
const retryableChunkError = (error: unknown) => {
  const detail = apiErrorDetail(error);
  return error instanceof ApiError && error.status === 503 && detail?.code === "claim_review_failed" && detail?.retryable === true;
};
const reviewErrorMessage = (error: unknown, t: T) => {
  const detail = apiErrorDetail(error);
  if (detail?.code === "claim_review_budget") return t("edx.cc.errBudget");
  if (detail?.code === "claim_review_pending") return t("edx.cc.errPending");
  if (detail?.code === "claim_review_failed" && typeof detail?.message === "string") return detail.message;
  return error instanceof Error ? error.message : t("edx.cc.errContinue");
};
type T = (key: MessageKey, params?: TParams) => string;

const labels: Record<string, MessageKey> = {
  citation_opportunity: "edx.cc.class.citation_opportunity",
  supported: "edx.cc.class.supported",
  partial_support: "edx.cc.class.partial_support",
  needs_source: "edx.cc.class.needs_source",
  unsupported: "edx.cc.class.unsupported",
  weakly_supported: "edx.cc.class.weakly_supported",
  misrepresented: "edx.cc.class.misrepresented",
  overstated: "edx.cc.class.overstated",
  contradicted: "edx.cc.class.contradicted",
  unverifiable: "edx.cc.class.unverifiable",
  assessment_failed: "edx.cc.class.assessment_failed",
};
const evidenceLabels: Record<ClaimEvidence["relation"], MessageKey> = {
  supports: "edx.cc.rel.supports",
  partial: "edx.cc.rel.partial",
  contradicts: "edx.cc.rel.contradicts",
  irrelevant: "edx.cc.rel.irrelevant",
};
const chapterLabels: Record<string, MessageKey> = {
  intro: "edx.cc.chapter.intro",
  lit_review: "edx.cc.chapter.lit_review",
  methodology: "edx.cc.chapter.methodology",
  results: "edx.cc.chapter.results",
  conclusion: "edx.cc.chapter.conclusion",
};

export function ClaimConfidencePanel({ projectId, onBack, onFlush, onAccepted, onSelectChapter, onReviewChange, reviewSnapshot, onOpenReview }: {
  projectId: string;
  onBack: () => void;
  onFlush: () => Promise<void>;
  onAccepted: (chapter: ClaimAcceptedChapter) => void;
  onSelectChapter?: (chapter: ChapterName) => void;
  onReviewChange?: (review: ClaimReview | null) => void;
  reviewSnapshot?: ClaimReview | null;
  onOpenReview?: () => void;
}) {
  const t = useT();
  // Async paths read through a ref: a language switch must not restart the
  // load effect, which resets the panel.
  const tRef = useRef(t);
  tRef.current = t;
  const [review, setReview] = useState<ClaimReview | null>(() => claimSessionCache.get(cacheKey(projectId)) ?? null);
  const onReviewChangeRef = useRef(onReviewChange);
  onReviewChangeRef.current = onReviewChange;
  const [loadingLatest, setLoadingLatest] = useState(true);
  const [running, setRunning] = useState(false);
  const [stopRequested, setStopRequested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ClaimProgress | null>(null);
  const [creditLimit, setCreditLimit] = useState(20);
  const [budgetUpdating, setBudgetUpdating] = useState(false);
  const [retryingChunk, setRetryingChunk] = useState<number | null>(null);
  const [pendingBilling, setPendingBilling] = useState(false);
  const projectRef = useRef(projectId);
  const requestRef = useRef(0);
  const stopRef = useRef(false);
  const operationRef = useRef(false);
  const operationVersionRef = useRef(0);
  const decisionRef = useRef(false);
  const budgetUpdateRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryResolveRef = useRef<(() => void) | null>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingResolveRef = useRef<(() => void) | null>(null);

  const cancelRetryWait = useCallback(() => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    retryResolveRef.current?.();
    retryResolveRef.current = null;
  }, []);

  const cancelPendingWait = useCallback(() => {
    if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = null;
    pendingResolveRef.current?.();
    pendingResolveRef.current = null;
  }, []);

  const saveReview = useCallback((next: ClaimReview, requestProject = projectId, key = cacheKey(projectId)) => {
    if (projectRef.current !== requestProject || cacheKey(requestProject) !== key) return false;
    claimSessionCache.delete(key); claimSessionCache.set(key, next);
    while (claimSessionCache.size > CLAIM_CACHE_LIMIT) {
      const oldest = claimSessionCache.keys().next().value;
      if (oldest === undefined) break;
      claimSessionCache.delete(oldest);
    }
    const nextCreditLimit = reviewCreditLimit(next);
    if (typeof nextCreditLimit === "number") setCreditLimit(nextCreditLimit);
    setReview(next);
    onReviewChangeRef.current?.(next);
    return true;
  }, [projectId]);

  useEffect(() => {
    if (!reviewSnapshot || reviewSnapshot === review) return;
    const externalDecisions = reviewSnapshot.suggestions.map(item => `${item.id}:${item.status}`).join("|");
    const localDecisions = review?.suggestions.map(item => `${item.id}:${item.status}`).join("|") ?? "";
    if (reviewSnapshot.review_id === review?.review_id && externalDecisions === localDecisions) return;
    claimSessionCache.set(cacheKey(projectId), reviewSnapshot);
    setReview(reviewSnapshot);
  }, [projectId, review, reviewSnapshot]);

  useEffect(() => {
    projectRef.current = projectId;
    requestRef.current += 1;
    stopRef.current = true;
    cancelRetryWait();
    cancelPendingWait();
    operationVersionRef.current += 1;
    operationRef.current = false;
    const cachedReview = claimSessionCache.get(cacheKey(projectId)) ?? null;
    setReview(cachedReview);
    setCreditLimit(reviewCreditLimit(cachedReview) ?? 20);
    setLoadingLatest(true); setRunning(false); setStopRequested(false); setError(null); setIndex(0); setProgress(null); setBudgetUpdating(false); setRetryingChunk(null); setPendingBilling(false);
    const request = ++requestRef.current;
    const key = cacheKey(projectId);
    void apiFetch(`/projects/${projectId}/m5/claims/latest`, { method: "POST" })
      .then((data: { review?: ClaimReview | null; progress?: ClaimProgress }) => {
        if (requestRef.current !== request || projectRef.current !== projectId || cacheKey(projectId) !== key) return;
        if (data?.review) {
          saveReview(data.review, projectId, key);
          if (data.review.failure?.message) setError(data.review.failure.message);
          // Latest includes a read-only persisted history, so reopened paused
          // and completed reviews remain informative without another request.
          if (data.progress) setProgress(data.progress);
        }
      })
      .catch((exc) => {
        if (requestRef.current === request && projectRef.current === projectId && cacheKey(projectId) === key) {
          setError(exc instanceof Error ? exc.message : tRef.current("edx.cc.errLatest"));
        }
      })
      .finally(() => {
        if (requestRef.current === request && projectRef.current === projectId && cacheKey(projectId) === key) setLoadingLatest(false);
      });
    return () => { requestRef.current += 1; stopRef.current = true; cancelRetryWait(); cancelPendingWait(); };
  }, [cancelPendingWait, cancelRetryWait, projectId, saveReview]);

  useEffect(() => {
    if (!running || pendingBilling || review?.status !== "running") return;
    const request = requestRef.current;
    const requestProject = projectId;
    const key = cacheKey(projectId);
    const reviewId = review.review_id;
    let disposed = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      if (disposed || inFlight) return;
      inFlight = true;
      try {
        const next = await apiFetch(`/projects/${requestProject}/m5/claims/${reviewId}/progress`, { method: "POST" }) as ClaimProgress;
        if (!disposed && requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) {
          setProgress(next);
          if (next.billing) setReview(current => current?.review_id === reviewId ? { ...current, billing: next.billing } : current);
        }
      } catch {
        // Progress is optional read-only context. The pending review request is
        // still authoritative, so a transient poll failure is not a review error.
      } finally {
        inFlight = false;
        if (!disposed) timer = setTimeout(poll, 1_000);
      }
    };
    timer = setTimeout(poll, 1_000);
    return () => { disposed = true; if (timer) clearTimeout(timer); };
  }, [pendingBilling, projectId, review?.review_id, review?.status, running]);

  const waitForPendingBilling = useCallback(async (reviewId: string, request: number, requestProject: string, key: string) => {
    const deadline = Date.now() + 120_000;
    setPendingBilling(true);
    while (!stopRef.current && Date.now() < deadline) {
      try {
        const next = await apiFetch(`/projects/${requestProject}/m5/claims/${reviewId}/progress`, { method: "POST" }) as ClaimProgress;
        if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key) return "cancelled" as const;
        setProgress(next);
        if (next.billing) setReview(active => active?.review_id === reviewId ? { ...active, billing: next.billing } : active);
        // Only the server's pending receipt count reaching zero may release this wait. A
        // missing field is deliberately not guessed as zero.
        if (next.billing?.pending_calls === 0) {
          setPendingBilling(false);
          return "ready" as const;
        }
      } catch {
        // This is a read-only status wait. Keep the same checkpoint until its
        // bounded deadline instead of issuing another model-backed /next call.
      }
      const active = requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key;
      if (!active || stopRef.current) {
        if (active) setPendingBilling(false);
        return "cancelled" as const;
      }
      await new Promise<void>(resolve => {
        pendingResolveRef.current = resolve;
        pendingTimerRef.current = setTimeout(() => {
          pendingTimerRef.current = null;
          pendingResolveRef.current = null;
          resolve();
        }, 3_000);
      });
      const stillActive = requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key;
      if (!stillActive || stopRef.current) {
        if (stillActive) setPendingBilling(false);
        return "cancelled" as const;
      }
    }
    if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) setPendingBilling(false);
    return "timed_out" as const;
  }, []);

  const runChunks = useCallback(async (initial: ClaimReview, request: number, requestProject: string, key: string) => {
    let current = initial;
    let retriesForChunk = 0;
    saveReview(current, requestProject, key);
    while (current.status === "running" && !stopRef.current) {
      try {
        const next = await apiFetch(`/projects/${requestProject}/m5/claims/${current.review_id}/next`, { method: "POST" }) as ClaimReview & { progress?: ClaimProgress };
        if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key || stopRef.current) return;
        current = next;
        if (!current) throw new Error(tRef.current("edx.cc.errNoProgress"));
        if (next.progress) setProgress(next.progress);
        saveReview(current, requestProject, key);
        // A completed checkpoint means a later chunk gets its own one retry.
        retriesForChunk = 0;
        setRetryingChunk(null);
      } catch (exc) {
        if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key) return;
        // A budget rejection can arrive after its final model call was charged.
        // Refreshing the read-only progress once shows the actual balance and activity.
        let pendingCalls: number | undefined;
        try {
          const finalProgress = await apiFetch(`/projects/${requestProject}/m5/claims/${current.review_id}/progress`, { method: "POST" }) as ClaimProgress;
          if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) {
            setProgress(finalProgress);
            pendingCalls = finalProgress.billing?.pending_calls;
            if (finalProgress.billing) setReview(active => active?.review_id === current.review_id ? { ...active, billing: finalProgress.billing } : active);
          }
        } catch {
          // The original failure remains the useful error if progress is unavailable.
        }
        if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key || stopRef.current) return;
        const detail = apiErrorDetail(exc);
        const pendingResponse = detail?.code === "claim_review_pending";
        const timedOutWithPendingReceipt = detail?.code === "claim_review_failed" && detail?.kind === "timeout" && (pendingCalls ?? 0) > 0;
        if ((pendingResponse || timedOutWithPendingReceipt) && !stopRef.current) {
          const settled = await waitForPendingBilling(current.review_id, request, requestProject, key);
          if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key || stopRef.current) return;
          if (settled === "ready") continue;
          setError(tRef.current("edx.cc.errPendingTimeout"));
          return;
        }
        if (retryableChunkError(exc) && retriesForChunk < 1 && !stopRef.current) {
          retriesForChunk += 1;
          setRetryingChunk(current.chunks_completed + 1);
          await new Promise<void>(resolve => {
            retryResolveRef.current = resolve;
            retryTimerRef.current = setTimeout(() => {
              retryTimerRef.current = null;
              retryResolveRef.current = null;
              resolve();
            }, 2_000);
          });
          if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key || stopRef.current) return;
          continue;
        }
        setRetryingChunk(null);
        setError(reviewErrorMessage(exc, tRef.current));
        return;
      }
    }
  }, [projectId, saveReview, waitForPendingBilling]);

  const start = useCallback(async () => {
    if (operationRef.current || budgetUpdateRef.current) return;
    operationRef.current = true;
    const operation = ++operationVersionRef.current;
    const request = ++requestRef.current;
    const requestProject = projectId;
    const key = cacheKey(projectId);
    stopRef.current = false; setStopRequested(false); setRunning(true); setError(null); setProgress(null); setRetryingChunk(null); setPendingBilling(false);
    try {
      // Nhận định is anchored to persisted bytes; never start from unsaved TipTap prose.
      await onFlush();
      if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key) return;
      const started = await apiFetch(`/projects/${requestProject}/m5/claims/start`, {
        method: "POST", body: { credit_limit: creditLimit },
      }) as ClaimReview;
      if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key) return;
      await runChunks(started, request, requestProject, key);
    } catch (exc) {
      if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) setError(exc instanceof Error ? exc.message : tRef.current("edx.cc.errStart"));
    } finally {
      if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) { setRunning(false); setPendingBilling(false); }
      if (operationVersionRef.current === operation) operationRef.current = false;
    }
  }, [creditLimit, onFlush, projectId, runChunks]);

  const resume = useCallback(() => {
    if (!review || review.status !== "running" || operationRef.current || budgetUpdateRef.current) return;
    operationRef.current = true;
    const operation = ++operationVersionRef.current;
    const request = ++requestRef.current; const requestProject = projectId; const key = cacheKey(projectId);
    stopRef.current = false; setStopRequested(false); setRunning(true); setError(null); setRetryingChunk(null); setPendingBilling(false);
    void runChunks(review, request, requestProject, key).finally(() => {
      if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) { setRunning(false); setPendingBilling(false); }
      if (operationVersionRef.current === operation) operationRef.current = false;
    });
  }, [projectId, review, runChunks]);
  const stop = () => { stopRef.current = true; cancelRetryWait(); cancelPendingWait(); setPendingBilling(false); setRetryingChunk(null); setStopRequested(true); };
  const updateBudget = useCallback(async () => {
    if (!review || review.status !== "running" || running || budgetUpdateRef.current) return;
    budgetUpdateRef.current = true;
    const request = ++requestRef.current;
    const requestProject = projectId;
    const key = cacheKey(projectId);
    setBudgetUpdating(true); setError(null);
    try {
      const updated = await apiFetch(`/projects/${requestProject}/m5/claims/${review.review_id}/budget`, {
        method: "POST", body: { credit_limit: creditLimit },
      }) as ClaimReview;
      if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) {
        saveReview(updated, requestProject, key);
      }
    } catch (exc) {
      if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) {
        setError(exc instanceof Error ? exc.message : tRef.current("edx.cc.errBudgetUpdate"));
      }
    } finally {
      if (requestRef.current === request) setBudgetUpdating(false);
      budgetUpdateRef.current = false;
    }
  }, [creditLimit, projectId, review, running, saveReview]);
  const suggestions = review?.suggestions ?? [];
  const suggestion = suggestions[Math.min(index, Math.max(suggestions.length - 1, 0))];
  const pendingSuggestions = suggestions.filter(item => item.status === "pending");

  const decide = async (item: ClaimSuggestion, action: "accept" | "reject") => {
    if (busyId || running || decisionRef.current) return;
    decisionRef.current = true;
    const request = ++requestRef.current;
    const requestProject = projectId;
    const key = cacheKey(projectId);
    const reviewId = review?.review_id;
    setBusyId(item.id); setError(null);
    try {
      // The server verifies this fingerprint too, but flushing first makes the
      // explicit stale response meaningful instead of racing the editor queue.
      await onFlush();
      if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key) return;
      const response: any = await apiFetch(
        `/projects/${requestProject}/m5/claims/${reviewId}/suggestions/${item.id}/${action}`,
        { method: "POST" },
      );
      if (requestRef.current !== request || projectRef.current !== requestProject || cacheKey(requestProject) !== key) return;
      const next = response?.review as ClaimReview | undefined;
      if (next) saveReview(next);
      if (action === "accept" && response?.chapter_name && typeof response?.chapter?.prose === "string") {
        onAccepted({ revision: `${item.id}:${Date.now()}`, chapterName: response.chapter_name,
          prose: response.chapter.prose, documentFingerprint: response.chapter.document_fingerprint });
      }
    } catch (exc) {
      if (requestRef.current === request && projectRef.current === requestProject && cacheKey(requestProject) === key) setError(exc instanceof Error ? exc.message : tRef.current(action === "accept" ? "edx.acceptFailed" : "edx.rejectFailed"));
    } finally { if (requestRef.current === request) setBusyId(null); decisionRef.current = false; }
  };

  return <div className="h-full overflow-y-auto bg-[#fbfbfa] p-3.5">
    <div className="rounded-2xl border border-ink-100 bg-white p-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.1em] text-primary-600 hover:underline"><ArrowLeft className="h-3 w-3" /> {t("edx.cc.back")}</button>
      <h3 className="mt-2 text-[17px] font-semibold tracking-[-.02em] text-ink-900">{t("edx.cc.title")}</h3>
      <p className="mt-2 text-[12px] leading-5 text-ink-600">{t("edx.cc.intro")}</p>
      {loadingLatest ? <p role="status" className="mt-3 text-xs text-ink-500"><Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />{t("edx.cc.loading")}</p> : !review ? <>
        <CreditLimitInput value={creditLimit} onChange={setCreditLimit} />
        <p className="mb-0 mt-1 text-[10.5px] leading-4 text-ink-500">{t("edx.cc.limitNote", { limit: creditLimit })}</p>
        <button type="button" onClick={() => void start()} disabled={running} className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-[11px] font-semibold text-white disabled:opacity-60"><Play className="h-3.5 w-3.5" />{t("edx.cc.start")}</button>
      </> : <>
        <Coverage review={review} running={running} error={error} />
        <BillingSummary billing={review.billing} />
        <ActivityHistory progress={progress} running={running} retryingChunk={retryingChunk} />
        <div className="mt-3 flex flex-wrap gap-2">
          {review.status === "running" && !running && <><CreditLimitInput value={creditLimit} onChange={setCreditLimit} disabled={budgetUpdating} className="mt-0" />
            <button type="button" onClick={() => void updateBudget()} disabled={budgetUpdating} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 text-[11px] font-semibold text-ink-700 disabled:opacity-60">{budgetUpdating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{t("edx.cc.updateLimit")}</button></>}
          {review.status === "running" && !running && <button type="button" onClick={resume} disabled={budgetUpdating} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-2.5 text-[11px] font-semibold text-white disabled:opacity-60"><Play className="h-3.5 w-3.5" />{t("edx.cc.resume")}</button>}
          {running && <button type="button" onClick={stop} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 text-[11px] font-semibold text-ink-700"><Pause className="h-3.5 w-3.5" />{t("edx.cc.stop")}</button>}
          {!running && <button type="button" onClick={() => void start()} disabled={running || budgetUpdating} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 text-[11px] font-semibold text-ink-700 disabled:opacity-60"><RotateCcw className="h-3.5 w-3.5" />{t("edx.cc.rerun")}</button>}
        </div>
        {stopRequested && running && <p className="mt-2 text-[10.5px] text-ink-500">{t("edx.cc.stopping")}</p>}
        {pendingBilling && <p role="status" className="mt-2 text-[10.5px] text-ink-500"><Loader2 className="mr-1 inline h-3 w-3 animate-spin" />{t("edx.cc.waitingModel")}</p>}
      </>}
      {error && <p role="alert" className="mt-3 text-[11px] leading-5 text-red-700">{error}</p>}
    </div>
    {review?.warnings?.length ? <ReviewWarnings warnings={review.warnings} /> : null}
    {review && suggestions.length > 0 && <ReviewBreakdown review={review} running={running}
      onReview={() => {
        const first = pendingSuggestions.find(item => item.actionable) ?? pendingSuggestions[0] ?? suggestions[0];
        onOpenReview?.();
        if (first) onSelectChapter?.(first.chapter);
      }} />}
    {review && !suggestions.length && review.status === "completed" && <p className="mt-4 rounded-xl border border-ink-100 bg-white p-4 text-center text-[12px] text-ink-500">{t("edx.cc.noSuggestions")}</p>}
  </div>;
}

function friendlyReviewWarning(warning: string, t: T) {
  if (warning.includes("chưa xác minh được metadata") || warning.includes("không xác minh được thông tin xuất bản")) {
    return {
      title: t("edx.cc.warnMetaTitle"),
      message: t("edx.cc.warnMetaBody"),
    };
  }
  return {
    title: t("edx.cc.warnSkippedTitle"),
    message: t("edx.cc.warnSkippedBody", { warning }),
  };
}

function ReviewWarnings({ warnings }: { warnings: string[] }) {
  const t = useT();
  const notices = warnings.map(warning => friendlyReviewWarning(warning, t));
  return <div className="mt-3 space-y-2">
    {notices.map((notice, index) => <div key={`${notice.title}:${index}`} className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2.5 text-[11px] leading-5 text-amber-900">
      <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
        <div><p className="m-0 font-semibold">{notice.title}</p><p className="mb-0 mt-0.5 text-amber-800">{notice.message}</p></div>
      </div>
    </div>)}
  </div>;
}

const reviewCategories: Array<{ labelKey: MessageKey; kinds: string[] }> = [
  { labelKey: "edx.cc.cat.misrepresented", kinds: ["misrepresented"] },
  { labelKey: "edx.cc.cat.contradicted", kinds: ["contradicted"] },
  { labelKey: "edx.cc.cat.noEvidence", kinds: ["citation_opportunity", "needs_source", "unsupported"] },
  { labelKey: "edx.cc.cat.weak", kinds: ["partial_support", "weakly_supported"] },
  { labelKey: "edx.cc.cat.overstated", kinds: ["overstated"] },
  { labelKey: "edx.cc.cat.unverifiable", kinds: ["unverifiable", "assessment_failed"] },
];

function ReviewBreakdown({ review, running, onReview }: { review: ClaimReview; running: boolean; onReview: () => void }) {
  const t = useT();
  const pending = review.suggestions.filter(item => item.status === "pending");
  const counts = reviewCategories.map(category => ({
    ...category,
    count: pending.filter(item => category.kinds.includes(item.classification)).length,
  }));
  return <section className="mt-3 rounded-2xl border border-ink-100 bg-white p-4">
    {!running && <>
      <h4 className="m-0 text-base font-semibold text-ink-900">{t("edx.cc.results")}</h4>
      <p className="mb-0 mt-2 text-[11.5px] leading-5 text-ink-600">{t("edx.cc.resultsBody")}</p>
      <button type="button" onClick={onReview} disabled={!pending.length} className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-45"><Play className="h-4 w-4" />{t("edx.cc.viewInText")}</button>
    </>}
    <p className={`${running ? "mt-0" : "mt-4"} mb-2 text-[10px] font-bold uppercase tracking-[.08em] text-ink-500`}>{t("edx.cc.breakdown")}</p>
    <div className="space-y-2">
      <div className="flex items-center justify-between rounded-xl border border-primary-300 bg-primary-50 px-3 py-2.5 text-xs font-semibold text-primary-700"><span>{t("edx.cc.allSuggestions")}</span><span>{pending.length}</span></div>
      {counts.map(category => <div key={category.labelKey} className="flex items-center justify-between rounded-xl border border-ink-100 px-3 py-2.5 text-xs text-ink-700"><span>{t(category.labelKey)}</span>{category.count ? <span className="font-semibold text-ink-900">{category.count}</span> : <Check className="h-4 w-4 text-emerald-600" />}</div>)}
    </div>
  </section>;
}

function CreditLimitInput({ value, onChange, disabled = false, className = "mt-3" }: {
  value: number; onChange: (value: number) => void; disabled?: boolean; className?: string;
}) {
  const t = useT();
  return <label className={`${className} block text-[11px] font-semibold text-ink-700`}>{t("edx.cc.creditLimit")}
    <input aria-label={t("edx.cc.creditLimit")} type="number" min={1} max={500} step={1} value={value} disabled={disabled}
      onChange={event => onChange(Math.min(500, Math.max(1, Math.trunc(event.currentTarget.valueAsNumber || 1))))}
      className="ml-2 h-8 w-20 rounded-lg border border-ink-200 bg-white px-2 text-[12px] text-ink-800 disabled:opacity-60" />
  </label>;
}

function BillingSummary({ billing }: { billing?: Billing }) {
  const t = useT();
  if (!billing) return null;
  const tokens = billing.prompt_tokens + billing.completion_tokens;
  return <div className="mt-3 rounded-xl border border-ink-100 bg-white p-3 text-[10.5px] leading-4 text-ink-600">
    <p className="m-0 font-semibold text-ink-700">{t("edx.cc.used", { used: billing.credits_charged, limit: billing.credits_limit, tokens })}</p>
    <p className="mb-0 mt-1">{t("edx.cc.usedNote", { limit: billing.credits_limit })}</p>
    <p className="mb-0 mt-1">{t("edx.cc.cacheNote")}</p>
  </div>;
}

function Coverage({ review, running, error }: { review: ClaimReview; running: boolean; error: string | null }) {
  const t = useT();
  const coverage = review.coverage;
  const pct = coverage.chars_total ? Math.min(100, Math.round(coverage.chars_processed / coverage.chars_total * 100)) : 0;
  const failed = coverage.claims_failed ?? 0;
  const statusKey: MessageKey = review.status === "completed" ? (failed ? "edx.cc.cov.scanned" : "edx.cc.cov.assessed") : running ? "edx.cc.cov.running" : error ? "edx.cc.cov.error" : "edx.cc.cov.paused";
  return <div className="mt-4 rounded-xl bg-ink-50 p-3"><div className="flex justify-between text-[11px] text-ink-700"><span>{t(statusKey, { done: review.chunks_completed, total: review.chunks_total })}</span><span>{t("edx.cc.cov.text", { pct })}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded bg-ink-200"><div className="h-full bg-primary-600 transition-all" style={{ width: `${pct}%` }} /></div><p className="mb-0 mt-2 text-[10.5px] leading-4 text-ink-500">{t("edx.cc.cov.checked", { done: coverage.claims_assessed, total: coverage.claims_total })} · {t("edx.cc.cov.unresolved", { count: coverage.claims_unresolved })}{failed ? ` · ${t("edx.cc.cov.failed", { count: failed })}` : ""} · {t("edx.cc.cov.sources", { count: review.sources_verified_unique })}</p></div>;
}

const activityLabels: Record<string, MessageKey> = {
  queued: "edx.cc.act.queued",
  analyzing: "edx.cc.act.analyzing",
  claims_identified: "edx.cc.act.claims_identified_label",
  searching: "edx.cc.act.searching",
  search_queued: "edx.cc.act.search_queued",
  parallel_searching: "edx.cc.act.parallel_searching_label",
  parallel_verifying: "edx.cc.act.parallel_verifying_label",
  verifying: "edx.cc.act.verifying_label",
  search_results: "edx.cc.act.search_results_label",
  evaluating: "edx.cc.act.evaluating_label",
  chunk_done: "edx.cc.act.chunk_done_label",
  budget_paused: "edx.cc.act.budget_paused",
  pending_billing: "edx.cc.act.pending_billing",
  retrying: "edx.cc.act.retrying_label",
  error: "edx.cc.act.error",
};

function activityText(activity: ClaimProgress["activities"][number], t: T) {
  switch (activity.stage) {
    case "analyzing": return t("edx.cc.act.analyzingN", { count: activity.count ?? "" }).trim();
    case "claims_identified": return t("edx.cc.act.claimsN", { count: activity.count ?? 0 });
    case "search_results": return t("edx.cc.act.resultsN", { count: activity.count ?? 0 });
    case "parallel_searching": return t("edx.cc.act.parallelSearchN", { count: activity.count ?? 0 });
    case "parallel_verifying": return t("edx.cc.act.parallelVerifyN", { count: activity.count ?? 0 });
    case "verifying": return t("edx.cc.act.verifyingN", { count: activity.count ?? "" }).trim();
    case "evaluating": return t("edx.cc.act.evaluatingN", { count: activity.count ?? 0 });
    case "chunk_done": return t("edx.cc.act.chunkDoneN", { count: activity.count ?? "" }).trim();
    case "retrying": return t("edx.cc.act.retryingN", { count: activity.count ?? "" }).trim();
    default: return activityLabels[activity.stage] ? t(activityLabels[activity.stage]) : activity.stage;
  }
}

function ActivityHistory({ progress, running, retryingChunk }: { progress: ClaimProgress | null; running: boolean; retryingChunk: number | null }) {
  const t = useT();
  const activities: ClaimProgress["activities"] = [...(Array.isArray(progress?.activities) ? progress.activities : []), ...(retryingChunk === null ? [] : [{ stage: "retrying", count: retryingChunk }])];
  if (!activities.length) return null;
  return <div aria-live="polite" className="mt-3 rounded-xl border border-ink-100 bg-white p-3">
    <p className="m-0 text-[10px] font-bold uppercase tracking-[.08em] text-ink-500">{t("edx.cc.activityTitle")}</p>
    <ol className="mb-0 mt-2 max-h-[180px] space-y-1.5 overflow-y-auto pl-4 text-[10.5px] leading-4 text-ink-600">
      {[...activities].reverse().map((activity, index) => <li key={`${activity.at ?? index}:${activity.stage}`} className="pl-0.5">
        {running && index === 0 && <Loader2 aria-label={t("edx.processing")} className="mr-1 inline h-3 w-3 animate-spin text-primary-600" />}
        <span>{activityText(activity, t)}</span>
        {activity.query && <span className="text-ink-500"> · “{activity.query}”</span>}
      </li>)}
    </ol>
  </div>;
}

function SuggestionCard({ item, position, total, busy, onPrevious, onNext, onJump, onAccept, onReject }: { item: ClaimSuggestion; position: number; total: number; busy: boolean; onPrevious: () => void; onNext: () => void; onJump: () => void; onAccept: () => void; onReject: () => void }) {
  const t = useT();
  const sourceUrl = safeUrl(item.source?.url) ?? (item.source?.doi ? `https://doi.org/${item.source.doi.replace(/^https?:\/\/doi\.org\//i, "")}` : undefined);
  const evidenceUrl = safeUrl(item.evidence?.source_url);
  const acceptDisabled = busy || item.status !== "pending" || !item.actionable;
  const rejectDisabled = busy || item.status !== "pending";
  return <article className="mt-3 rounded-2xl border border-ink-100 bg-white p-4"><div className="flex items-start justify-between gap-3"><div><span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800">{labels[item.classification] ? t(labels[item.classification]) : item.classification}</span><p className="mb-0 mt-2 text-[10.5px] font-semibold text-ink-400">{chapterLabels[item.chapter] ? t(chapterLabels[item.chapter]) : item.chapter} · {position + 1}/{total}</p></div><div className="flex gap-1"><button type="button" aria-label={t("edx.prevSuggestion")} disabled={position === 0} onClick={onPrevious} className="rounded p-1 text-ink-500 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button><button type="button" aria-label={t("edx.nextSuggestion")} disabled={position >= total - 1} onClick={onNext} className="rounded p-1 text-ink-500 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button></div></div><p className="mt-3 text-[11.5px] leading-5 text-ink-700">{item.rationale_vi}</p><Diff oldText={item.anchor.old_text} proposedText={item.proposed_text} />
    {item.source && <div className="mt-3 rounded-xl bg-ink-50 p-3 text-[11px]"><p className="m-0 font-semibold text-ink-800">{item.source.title}</p><p className="mb-0 mt-1 text-ink-500">{(item.source.authors ?? []).join(", ")}{item.source.year ? ` (${item.source.year})` : ""}{item.source.venue ? ` · ${item.source.venue}` : ""}</p><p className="mb-0 mt-1 text-[10px] text-ink-500">{item.source.verified ? t("edx.cc.verified") : t("edx.cc.unverified")}{item.source.provider ? ` · ${item.source.provider}` : ""}</p>{sourceUrl && <a href={sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-primary-700 hover:underline">{t("edx.openSource")} <ExternalLink className="h-3 w-3" /></a>}</div>}
    {item.evidence && <blockquote className="mt-3 border-l-2 border-primary-200 pl-3 text-[11px] leading-5 text-ink-600"><p className="m-0 text-[10px] font-semibold text-primary-700">{item.evidence.kind === "full_text" ? t("edx.cc.fullText") : t("edx.cc.abstract")} · {t(evidenceLabels[item.evidence.relation])}</p><p className="mb-0 mt-1">{item.evidence.text}</p>{evidenceUrl && <a href={evidenceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-primary-700 hover:underline">{t("edx.cc.viewEvidence")} <ExternalLink className="h-3 w-3" /></a>}</blockquote>}
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={onJump} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 text-[10.5px] font-semibold text-ink-700"><FileSearch className="h-3.5 w-3.5" />{t("edx.goToChapter")}</button><button type="button" disabled={acceptDisabled} onClick={onAccept} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-2.5 text-[10.5px] font-semibold text-white disabled:opacity-50">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{t("edx.accept")}</button><button type="button" disabled={rejectDisabled} onClick={onReject} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 text-[10.5px] font-semibold text-ink-700 disabled:opacity-50"><X className="h-3.5 w-3.5" />{t("edx.skip")}</button>{item.status !== "pending" && <span className="self-center text-[10.5px] text-ink-500">{item.status === "accepted" ? t("edx.cc.accepted") : item.status === "rejected" ? t("edx.cc.dismissed") : t("edx.cc.outdated")}</span>}</div></article>;
}
function Diff({ oldText, proposedText }: { oldText: string; proposedText: string | null }) { const t = useT(); return <div className="mt-3 space-y-2 text-[11px] leading-5"><div className="rounded-lg bg-red-50 p-2.5 text-red-900"><span className="block text-[9px] font-bold uppercase text-red-700">{t("edx.cc.current")}</span>{oldText}</div>{proposedText && <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-900"><span className="block text-[9px] font-bold uppercase text-emerald-700">{t("edx.cc.proposed")}</span>{proposedText}</div>}</div>; }

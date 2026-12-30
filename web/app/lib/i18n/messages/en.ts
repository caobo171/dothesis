/**
 * English strings — the SOURCE catalogue.
 *
 * `en` defines the key set; vi.ts is typed against it, so a missing Vietnamese
 * translation is a TypeScript error at build time rather than a blank label in
 * front of a student. Add keys here first.
 *
 * Keys are namespaced by view (`new.*`, `sidebar.*`) so a view's strings can be
 * found and migrated together.
 *
 * `{placeholders}` are filled by t(key, params) — keep the variable INSIDE the
 * string rather than concatenating at the call site, so each locale can place
 * it where its grammar wants it.
 *
 * Counted nouns come in `_one` / `_other` pairs selected by tn(). Vietnamese
 * does not inflect for number, so its two entries are identical BY DESIGN —
 * that is not a copy-paste slip.
 */
import { authEn } from "./auth";
import { editorEn } from "./editor";
import { chatAEn } from "./chatA";
import { chatBEn } from "./chatB";
import { appEn } from "./app";

export const en = {
  // --- /new — analyze-your-thesis composer ---
  // --- Auto Thesis mode ---
  // The hero claim is deliberately a number the product can back: full_thesis
  // resolves to M5_CHAPTER_ORDER, which is exactly five chapters
  // (orchestrator/tools/m5_writing.py:1862). No page-count promise — nothing
  // in the system guarantees one.
  "new.auto.title": "1 prompt, full thesis",
  "new.auto.tagline":
    "I handle the literature, the research design and the writing end-to-end. " +
    "Attach your dataset and the analysis chapter comes back with real numbers.",
  "new.auto.placeholder": "Your research topic — one sentence is enough.",
  // The Auto Thesis confirm, in the one case where there is something new to
  // confirm: the topic was READ OUT of the uploaded files, not typed. The
  // student has never seen it, and an unattended run writes five chapters on
  // it, so it gets shown once. A typed topic skips this dialog entirely.
  "auto.derived.reading": "Reading your files…",
  "auto.derived.title": "We read your files",
  "auto.derived.topic": "Writing the thesis on:",
  "auto.derived.edit": "Not right? Edit it.",
  "auto.derived.start": "Write my thesis",
  "auto.derived.lowCredit": "Not enough credits to finish this run.",
  "auto.lowCredit.short": "You're {count} short.",
  "auto.lowCredit.action": "Top up credits",
  "new.auto.analyze": "Write my thesis",
  "new.auto.analyzing": "Starting…",
  "new.mode.aria": "How you want to work",
  "new.mode.guided": "Guided",
  "new.mode.guided.hint": "Work through it together, step by step",
  "new.mode.auto": "Auto Thesis",
  "new.mode.auto.hint": "Write the whole thesis end-to-end",
  "new.back": "Back to home",
  "new.title": "Analyze your thesis",
  // Guided needs a tagline for the same reason Auto Thesis has one: the tabs
  // now sit above the heading, so whichever mode is selected has to say what it
  // will do. A heading alone left Guided reading as the plain/lesser option
  // next to a mode that describes itself in two sentences.
  //
  // It answers the question the mode actually raises — "guided by whom, to
  // do what?" — with the two things this mode does that Auto Thesis doesn't:
  // it reads what you already have, and it stops at every step for you.
  "new.tagline":
    "Drop a draft, papers or data and I'll tell you where the thesis stands " +
    "and what to fix first. We go one step at a time, and you approve each one.",
  "new.placeholder":
    "Tell me what you have so far — a draft, papers, data, or just an idea.",
  "new.attach": "Attach files",
  "new.analyze": "Analyze",
  "new.analyzing": "Analyzing…",
  "new.resumable": "Stopped. What finished was saved — analyze again to carry on from there.",
  "new.cancel": "Cancel",
  "new.dropHint": "Drop files to attach",
  "new.fileTypes": "PDF, Word, or text · multiple files OK",
  "new.remove": "Remove",

  // Starter chips. `.text` is what gets written into the composer — editable,
  // so it is phrased as a student would actually say it, not as a form label.
  "new.chip.draft": "I have a draft",
  "new.chip.draft.text": "I have a draft chapter written, but no literature review yet.",
  "new.chip.data": "I have data",
  "new.chip.data.text":
    "I have survey data ready for SmartPLS, but haven't run the analysis.",
  "new.chip.papers": "I have papers",
  "new.chip.papers.text":
    "I've collected papers for my literature review but haven't synthesised them.",
  // Deliberately phrased as the complaint the student actually receives, not
  // as the feature name — "humanize" is our word, "my supervisor said it reads
  // like ChatGPT" is theirs.
  "new.chip.humanize": "Mine reads like AI",
  "new.chip.humanize.text":
    "I've finished writing, but my supervisor says it reads like ChatGPT — " +
    "I want it rewritten in a more human voice without changing any numbers.",
  "new.chip.fresh": "Starting fresh",
  "new.chip.fresh.text": "I'm just starting — I have a topic idea but nothing written yet.",

  // --- Auto Thesis run screen (the workspace while a run is going) ---
  // "Nothing here needs an answer from you" is the load-bearing line. The run
  // is unattended; every previous version of this screen was a chat thread
  // asking the student what they wanted to study while the answer was already
  // being written.
  "run.eyebrow": "Auto Thesis",
  "run.live.title": "Writing your thesis",
  "run.live.body":
    "This runs on its own — you can close the tab and come back to it. " +
    "Nothing here needs an answer from you.",
  "run.done.title": "Your thesis is ready",
  "run.done.body":
    "Every chapter is written and saved. Open it in the editor to read and " +
    "edit it, or download the Word file.",
  "run.failed.title": "The run stopped before it finished",
  "run.canceled.title": "You stopped this run",
  // One body for both: what matters is the same either way, and it is the
  // thing students get wrong — they assume a stopped run threw the work away
  // and start over, paying twice.
  "run.stopped.body":
    "What finished was saved. Resuming picks up from the module it stopped on, " +
    "not from the beginning.",
  "run.queued": "Starting…",
  "run.elapsed": "Running for {n} min",
  "run.tokens": "{n} tokens so far",
  "run.pause": "Pause",
  "run.resume": "Resume",
  "run.stop": "Stop run",
  "run.retry": "Resume run",
  "run.openEditor": "Open editor",
  "run.download": "Download {kind}",
  "run.askInChat": "Ask a question about it \u2192",
  "run.askChanges": "Want changes? Ask in chat \u2192",
  // "Ask in chat" used to be a one-way door — the run hid and the only
  // return lived inside Quick actions. This is the visible way back.
  // Keys are `auto.back*`, not `run.back` — that key already means "All
  // tool runs" on the tool-run detail page.
  "auto.back": "Back to Auto Thesis",
  "auto.back.live": "Still writing — back to Auto Thesis",

  // --- project sidebar ---
  "sidebar.projectCredits": "Project credits",
  "sidebar.threads": "Threads",
  "sidebar.newThread": "New thread",
  "sidebar.project": "Project",
  "sidebar.loading": "Loading…",
  "sidebar.archived": "Archived",
  "sidebar.noThreads": "No threads yet — start one.",

  // --- module names — shared vocabulary, used by the dashboard, the chat
  // header and the theses list, so they live here rather than in any one of
  // them. Keyed by module id so a consumer translates from `m.labelKey`.
  "module.M1": "Topic Discovery",
  "module.M2": "Literature Review",
  "module.M3": "Research Design",
  "module.M4": "Data Analysis",
  // One writing step, not two: the discussion of findings is written INSIDE
  // the closing chapter rather than as a chapter of its own.
  "module.M5": "Conclusion",

  // --- home dashboard ---
  // Launcher homepage (prompt-first) — replaces the old dashboard hero.
  "home.launcher.title": "What can I do for your thesis?",
  "home.launcher.tryTitle": "Try one of these",
  "home.greeting.morning": "Good morning",
  "home.greeting.afternoon": "Good afternoon",
  "home.greeting.evening": "Good evening",
  "home.hello": "Hello, {name} —",
  "home.resumePrompt": "pick up where you left off?",
  "home.startPrompt": "ready to start your thesis?",
  "home.blurb":
    "Five modules from topic to final draft — one chat thread, your sources, page-cited.",
  "home.inModule": "You're in {module} · {label} on “{name}” — resume to keep going.",
  "home.resume": "Resume current thesis",
  "home.startNew": "Start a new thesis",
  "home.credits": "Credit balance",
  "home.creditsUnit": "credits",
  "home.topUp": "+ Top up",

  "home.stat.active": "Active theses",
  "home.stat.activeSub": "across your account",
  "home.stat.done": "Modules completed",
  "home.stat.doneSub": "of 5 per thesis",
  "home.stat.progress": "In progress",
  "home.stat.progressSub": "modules being worked",

  "home.theses": "Your theses",
  // Shown under the home grid when it is capped. Names the real total so the
  // cut is visible rather than looking like the list is all there is.
  "home.seeAllTheses": "See all {count} theses \u2192",
  "home.thesesCount_one": "{count} active",
  "home.thesesCount_other": "{count} active",
  "home.newThesis": "New thesis",
  "home.empty": "No projects yet. Click the New thesis button to get started.",
  "home.next": "Next",
  "home.continue": "Continue {module}",
  "home.lastTouched": "last touched {when}",
  "home.recent": "Recent activity",
  "home.workingIn": "Working in",
  "home.proTip": "Pro tip",
  "home.proTipBody":
    "You can ask about any module from any other — focus only shifts on an edit, not a read.",

  // Relative time. Short forms stay untranslated-looking on purpose (10m, 3h)
  // because Vietnamese students read those abbreviations as-is.
  "time.justNow": "just now",
  "time.minutes": "{n}m ago",
  "time.hours": "{n}h ago",
  "time.days": "{n}d ago",
  "time.weeks": "{n}w ago",

  // --- workspace load failures ---
  "ws.gone.title": "This thesis no longer exists",
  "ws.gone.body": "It was deleted, or this link points at a project from another workspace.",
  "ws.forbidden.title": "You don’t have access to this thesis",
  "ws.forbidden.body":
    "It belongs to a different account. Check which account you’re signed in as.",
  "ws.failed.title": "Couldn’t load this thesis",
  "ws.failed.body": "The server didn’t respond as expected. Try again in a moment.",
  "ws.back": "Back to your theses",
  "ws.retry": "Retry",
  "ws.threadsFailed": "Couldn’t load threads.",
  "ws.threadGone.title": "This thread no longer exists",
  "ws.threadGone.body":
    "It was deleted, or the link is out of date. Pick another thread from the left rail.",
  "ws.threadFailed.title": "Couldn’t load this thread",
  "ws.threadFailed.body": "Try again in a moment.",
  "ws.threadsEmpty": "No threads in this thesis yet — start one from the left rail.",
  "ws.loadingThread": "Loading thread…",
  "ws.projectThreadsFailed": "Couldn’t load this project’s threads.",

  // --- app shell: master nav + chrome ---
  // The nav labels are the FIRST thing every signed-in student reads, on every
  // page, so they were the loudest remaining English in the product. They lived
  // as literals in use-sections.ts, which predates this catalogue.
  "nav.workspace": "Workspace",
  "nav.dashboard": "Dashboard",
  "nav.theses": "Theses",
  // No "nav.tools": the three tools are their own menu entries and take their
  // names from the tools.* catalogue below, so a name can never drift between
  // the sidebar and the panel it opens.
  "nav.account": "Account",
  "nav.credit": "Credit",
  "nav.transactions": "Transactions",
  "nav.mcp": "MCP",
  "nav.admin": "Admin",
  // The console's own nav. `nav.toolUsageAll` is kept below for now — nothing
  // renders it since the shells split, but a key is cheap and removing one is
  // a separate, greppable change.
  "nav.adminConsole": "Admin console",
  "nav.backToApp": "Back to app",
  "nav.content": "Content",
  "nav.people": "People",
  "nav.operations": "Operations",
  "nav.blogPosts": "Blog posts",
  "nav.blogCategories": "Categories",
  "nav.users": "Users",
  "nav.papers": "Papers",
  "nav.jobs": "Jobs",
  "nav.announcements": "Announcements",
  "nav.orders": "Orders",
  "nav.connectors": "Connectors",
  "nav.toolUsage": "Tool usage",
  "nav.toolUsageAll": "All tool usage",

  "shell.tagline": "Draft with conviction",
  "shell.collapse": "Collapse",
  "shell.signOut": "Sign out",
  // Screen-reader-only labels. Translated for the same reason as visible text —
  // a Vietnamese student running a Vietnamese screen reader hears these.
  "shell.openSidebar": "Open sidebar",
  "shell.closeSidebar": "Close sidebar",
  "shell.notifications": "View notifications",
  "shell.userMenu": "Open user menu",

  // --- /tools — standalone jobs, no thesis project ---
  // This page shipped with its labels in English and two of its placeholders
  // already in Vietnamese, so a student saw both languages in one form. Every
  // string it renders lives here now, including the ones thrown as errors from
  // use-tool.ts (those take `t` as an argument — a module-scope helper cannot
  // call a hook).
  "tools.title": "Tools",
  "tools.blurb":
    "One job, one answer — no thesis project needed. For anything that needs to " +
    "know your research, work in a thesis thread instead.",
  "tools.credits": "{count} credits",

  // "Humanize" is kept untranslated in both catalogues: it is the feature's name
  // and the word Vietnamese students already use for this job.
  "tools.humanize.name": "Humanize",
  "tools.humanize.tagline": "Make drafted prose read as human-written",
  "tools.humanize.blurb":
    "Re-voice prose you already wrote so it stops reading as AI-generated. It " +
    "changes how the text sounds, never what it says — every number, statistic " +
    "and citation is frozen and verified afterwards.",
  "tools.humanize.modePassage": "A passage",
  "tools.humanize.modeDocument": "Whole document (.docx)",
  "tools.humanize.passageLabel": "Your passage",
  "tools.humanize.placeholder":
    "Paste the passage you want rewritten — or attach a file above.",
  "tools.humanize.anchorLabel": "Your own writing (style anchor)",
  "tools.humanize.anchorSaved_one": "{count} word saved",
  "tools.humanize.anchorSaved_other": "{count} words saved",
  "tools.humanize.anchorPlaceholderSaved":
    "Using your saved sample. Paste new writing here only if you want to replace it.",
  "tools.humanize.anchorPlaceholder":
    "~150 words you wrote yourself, before using AI — an old essay, a report, anything.",
  "tools.humanize.anchorTooShort": "Needs ~150 words to carry any rhythm",
  "tools.humanize.anchorSaving": "Saving…",
  "tools.humanize.anchorReplace": "Replace saved sample",
  "tools.humanize.anchorSave": "Save style anchor",
  "tools.humanize.anchorWillUse": "Saved sample will be used.",
  "tools.humanize.anchorRequired":
    "Required — the rewrite is anchored on real human writing.",
  "tools.humanize.anchorCountShort": "{count} words — aim for ~150.",
  "tools.humanize.anchorCountEnough": "{count} words — that’s enough.",
  "tools.humanize.anchorSavedMsg":
    "Saved — {count} words. Future rewrites will use this automatically.",
  "tools.humanize.anchorSaveFailed": "Could not save that sample.",
  "tools.humanize.running": "Rewriting…",
  "tools.humanize.errNoAnchor":
    "Add ~150 words of your own writing above, then run it again.",
  "tools.humanize.errFrozen":
    "The rewrite would have altered a number or citation, so your original was kept unchanged.",
  "tools.humanize.errFailed": "The rewrite did not complete.",
  "tools.humanize.badgeRewritten": "Rewritten",
  "tools.humanize.badgeNoChange": "No change needed",
  "tools.humanize.badgeVerified": "numbers & citations verified",
  "tools.humanize.caveat":
    "A rewrite that would have changed any number, statistic or citation is " +
    "discarded and your original returned — this can never quietly alter a " +
    "finding. It also makes no claim about what an AI detector will say.",

  "tools.rhythm.name": "Writing rhythm",
  "tools.rhythm.tagline": "Measure how mechanical your sentences are",
  "tools.rhythm.blurb":
    "Measures how mechanical your sentence rhythm is — variation in sentence " +
    "length, and how often paragraphs open with the same connectors. Concrete " +
    "writing feedback, the kind a supervisor gives.",
  "tools.rhythm.passageLabel": "Passage (3+ sentences)",
  "tools.rhythm.placeholder":
    "Paste a passage — at least 3 sentences are needed to measure rhythm.",
  "tools.rhythm.run": "Measure",
  "tools.rhythm.running": "Measuring…",
  "tools.rhythm.errShort": "Not enough text to measure a rhythm.",
  "tools.rhythm.band.veryEven": "Very even — sentences land at near-identical lengths",
  "tools.rhythm.band.fairlyEven": "Fairly even",
  "tools.rhythm.band.someVariation": "Some variation",
  "tools.rhythm.band.bursty": "Bursty — reads like natural human rhythm",
  "tools.rhythm.scaleLow": "0 · varied",
  "tools.rhythm.scaleHigh": "1 · metronome",
  // Split so the lead sentence can be bold. It is the whole point of the box —
  // a student reading this score as a Turnitin prediction has been misled.
  "tools.rhythm.caveatLead": "This is not an AI detector.",
  "tools.rhythm.caveatBody":
    " It measures sentence-length variation and connector density — it cannot " +
    "see perplexity, which is roughly half of what real detectors use. It does " +
    "not predict Turnitin, GPTZero or any commercial tool, and a low number is " +
    "not a pass. Use it as writing feedback: if your sentences are all the same " +
    "length, vary them.",

  // Renamed from "Citation check": checking one reference is now the smallest
  // of three modes, and the one students arrive for is the .docx that comes
  // back cited.
  "tools.citation.name": "Citation generator",
  "tools.similarity.name": "Similarity & citations",
  "tools.sim.run": "Check the document",
  "tools.sim.running": "Checking…",
  "tools.sim.errFailed": "The document could not be checked.",
  "tools.sim.willCheck": "{count} body paragraphs will be checked",
  "tools.sim.willDuplication": "Passages repeated elsewhere in this same document",
  "tools.sim.willQuotes": "Quotations with no citation nearby ({count} quotations found)",
  "tools.sim.willReferences": "In-text citations against the reference list ({count} entries)",
  "tools.sim.willCorpus": "An external similarity index will also be searched",
  "tools.sim.willNotCorpus": "NO external index is searched — this cannot tell you whether the text appears anywhere else, and it is not a Turnitin score",
  "tools.sim.willCost": "Costs {count} credits",
  "tools.sim.doneFlagged": "{count} paragraphs highlighted in the file",
  "tools.sim.doneDuplication": "{count} passages repeated inside the document",
  "tools.sim.doneQuotes": "{count} quotations with no citation",
  "tools.sim.doneGaps": "{count} citations missing from the reference list",
  "tools.sim.resultNoCorpus": "No external index was searched, so this does NOT mean the text appears nowhere else. For a score your committee accepts, use your university's own Turnitin access.",
  "tools.sim.caveat": "A self-check over your own file: what repeats inside it, and whether your quotations and reference list agree. It does not search the web or any paper index, so it cannot produce a similarity percentage — fixing what it finds is what lowers a real one.",
  "tools.sim.caveatCorpus": "Checks your own file for internal repetition and citation gaps, and also searches the configured external index. Even so, only your institution's own Turnitin run produces the number your committee will accept.",
  "tools.citation.tagline": "Cite what isn’t, verify what is",
  "tools.citation.blurb":
    "Attach your thesis and get it back with its reference list rebuilt from " +
    "CrossRef and its uncited claims sourced — formatting untouched. Or check a " +
    "single reference, or a list you paste in.",
  "tools.citation.refLabel": "Citation to check",
  // An example, not prose: identical in both catalogues on purpose.
  "tools.citation.placeholder":
    "10.1016/j.chb.2021.106789  ·  or  ·  Nguyen, T. (2021). Title of the paper. Journal Name.",
  "tools.citation.run": "Check",
  "tools.citation.running": "Checking…",
  // Named for WHAT YOU GIVE IT, not for the mechanism behind it.
  "tools.citation.modeDocx": "Whole thesis (.docx)",
  "tools.citation.modeList": "Pasted list",
  "tools.citation.modeOne": "One citation",
  "tools.citation.listLabel": "Reference list, or the whole thesis",
  "tools.citation.listPlaceholder":
    "Paste your reference list — or attach the thesis above and the list will be " +
    "found in it.",
  "tools.citation.runAll": "Check all",
  "tools.citation.summary_one": "{count} reference checked",
  "tools.citation.summary_other": "{count} references checked",
  "tools.citation.countConfirmed": "{count} confirmed",
  "tools.citation.countProbable": "{count} probable",
  "tools.citation.countMissing": "{count} not found",
  "tools.citation.itemUnchecked": "Not checked — CrossRef unreachable",
  "tools.citation.truncated":
    "Only the first {checked} of {detected} references were checked. Split the " +
    "list and run it again for the rest.",
  "tools.citation.errNoRefs":
    "No references found. This looks for lines carrying a year or a DOI, usually " +
    "under a “Tài liệu tham khảo” / “References” heading — paste the reference " +
    "list itself, or the whole document.",
  "tools.citation.errUnreachable":
    "CrossRef could not be reached, so this reference was NOT checked — that is " +
    "not the same as it being fake.",
  "tools.citation.none": "No match found",
  "tools.citation.exact": "Confirmed — exact DOI match",
  "tools.citation.probable": "Probable match (fuzzy search, not proof)",
  "tools.citation.caveat":
    "A DOI is an exact lookup and the answer is definitive. Without one this " +
    "falls back to a bibliographic search, which is fuzzy — CrossRef returns its " +
    "best match for any query, so a hit is evidence something similar exists, " +
    "not proof this reference is real. Check the title and authors against what " +
    "you cited.",

  // --- whole-document citing (.docx in, .docx out) ---
  "tools.cite.found_one": "{count} source cited in this thesis",
  "tools.cite.found_other": "{count} sources cited in this thesis",
  "tools.cite.willResolve": "each one looked up in CrossRef and formatted in APA 7",
  "tools.cite.willCost": "{count} credits — you pay per source we go and check",
  "tools.cite.willLink":
    "every citation becomes a link — click it to jump to its entry in the list",
  "tools.cite.willReplaceList":
    "your current reference list ({count} entries) is replaced by the rebuilt one",
  "tools.cite.willCreateList": "no reference list found — one will be added at the end",
  "tools.cite.willKeepFormat":
    "{count} headings, plus tables and numbering, are left untouched",
  "tools.cite.addMissing": "Also cite claims that have no source",
  "tools.cite.addMissingHint":
    "Scans {count} body paragraphs for claims a reader would expect a source for, " +
    "searches CrossRef, and inserts a citation only when a real paper is confirmed " +
    "to support it. Anything unconfirmed is marked [citation needed] instead of " +
    "guessed. This part runs a model, so it costs extra on top of the price " +
    "above — billed on what it actually uses, which a scan cannot predict.",
  "tools.cite.run": "Cite the document",
  "tools.cite.running": "Citing…",
  "tools.cite.errFailed": "The document could not be cited.",
  "tools.cite.doneResolved": "{count} citations resolved against CrossRef",
  "tools.cite.doneUnresolved": "{count} could not be found — your own entry is kept and labelled",
  "tools.cite.doneWeak":
    "{count} matched on name and year only (not in your list) — check these yourself",
  "tools.cite.doneUncited": "{count} entries in your list are not cited anywhere in the text",
  "tools.cite.doneAdded": "{count} new citations inserted",
  "tools.cite.doneMarked": "{count} claims marked [citation needed]",
  "tools.cite.doneLinked": "{count} citations linked to their reference entry",
  "tools.cite.caveat":
    "Nothing is cited that CrossRef did not return and a second check did not " +
    "confirm supports that specific claim — an unsupported claim gets a visible " +
    "marker instead of a plausible-looking source. Nothing in your list is " +
    "deleted: an entry that could not be resolved is kept as you wrote it and " +
    "labelled, and one matched on name and year alone says so, so you know what " +
    "still needs checking. Tables, headings and numbering are not touched; bold " +
    "or italic inside a rewritten sentence is not preserved.",

  // --- whole-document rewrite ---
  "tools.doc.choose": "Choose a .docx",
  "tools.doc.wordOnly": "Word only — a PDF has no editable paragraphs",
  "tools.doc.readFailed": "Could not read that document.",
  "tools.doc.willRewrite_one": "{count} paragraph will be rewritten",
  "tools.doc.willRewrite_other": "{count} paragraphs will be rewritten",
  "tools.doc.headings": "{count} headings left untouched — they’re structure, not prose",
  "tools.doc.tables": "{count} tables left untouched — they’re data",
  "tools.doc.captions": "{count} captions and short lines skipped",
  "tools.doc.runsAs_one":
    "Runs as {count} rewrite (paragraphs are batched by section). You’re charged " +
    "for the tokens actually used — the exact amount lands in Transactions.",
  "tools.doc.runsAs_other":
    "Runs as {count} rewrites (paragraphs are batched by section). You’re charged " +
    "for the tokens actually used — the exact amount lands in Transactions.",
  // A run that raised a blocker is not "in progress": it has stopped and only
  // the student can restart it. The live copy says nothing needs an answer,
  // which is exactly wrong at that moment.
  "run.blocked.body":
    "This run has stopped because it needs something from you. It won't go any "
    + "further until this is sorted out.",
  "run.blocked.cta": "Answer this in chat",
  // --- what the run is doing right now ---
  // The runner writes `tool: <name>`; these are what a student sees instead.
  // Every tool in agent/runtime.py needs a line here, and anything unmapped
  // falls back to run.tool.unknown rather than showing its internal name.
  "run.tool.research_scout": "Searching and screening sources",
  "run.tool.quick_sources": "Looking up sources",
  "run.tool.parse_reference": "Reading a reference",
  "run.tool.topic_feasibility": "Checking the topic is workable",
  "run.tool.audit_instrument": "Auditing the questionnaire",
  "run.tool.sampling_plan": "Working out the sample size",
  "run.tool.consent_notice": "Drafting the consent notice",
  "run.tool.make_google_form_script": "Building the Google Form",
  "run.tool.methods_preflight": "Checking the method against the model",
  "run.tool.render_model_diagram": "Drawing the research model",
  "run.tool.run_stats": "Running the statistics",
  "run.tool.check_thresholds": "Checking results against thresholds",
  "run.tool.parse_output_table": "Reading a results table",
  "run.tool.parse_smartpls_export": "Reading the SmartPLS output",
  "run.tool.render_verified_sections": "Building the verified tables",
  "run.tool.export_docx": "Exporting the document",
  "run.tool.humanize_text": "Rewriting for a natural voice",
  "run.tool.review_thesis": "Reviewing the whole thesis",
  "run.tool.generate_committee_questions": "Preparing committee questions",
  "run.tool.set_defense_date": "Setting the defense date",
  "run.tool.read_slice": "Reviewing earlier work",
  "run.tool.commit_slice": "Saving this step's result",
  "run.tool.backfill_upstream_modules": "Filling in the earlier chapters",
  "run.tool.ingest_advisor_feedback": "Recording your supervisor's feedback",
  "run.tool.mark_feedback_addressed": "Marking feedback as addressed",
  "run.tool.flag_blocker": "Noting something that's blocking progress",
  "run.tool.resolve_blocker": "Clearing a blocker",
  "run.tool.unknown": "Working…",
  // --- the free Claude Skill ---
  "tools.skill.title": "Use this method in Claude, free",
  "tools.skill.blurb":
    "The same anchored-rewrite method, packaged as a Claude Skill you can keep. "
    + "It re-voices text you paste in and checks it with the same script we use — "
    + "no number, citation or language may change. Whole .docx files, with headings "
    + "and tables preserved, stay here.",
  "tools.skill.includes":
    "Includes the pattern library: 32 named AI-writing tells with before/after "
    + "examples in Vietnamese and English, each with a line on when NOT to touch it.",
  "tools.skill.download": "Download the skill (.zip)",
  "tools.skill.how":
    "claude.ai or Desktop: Settings → Skills → Add → Upload a skill, then pick this file.",
  "tools.skill.howCode":
    "Claude Code: unzip into ~/.claude/skills/ so you get "
    + "~/.claude/skills/dothesis-humanizer/SKILL.md.",
  "tools.skill.howPlugin":
    "Or as a plugin: /plugin marketplace add <folder>, then "
    + "/plugin install dothesis-humanizer@dothesis. INSTALL.md inside has all three.",
  "tools.doc.run": "Humanize document",
  "tools.doc.runningCount": "Rewriting… {done}/{total}",
  "tools.doc.runningBatches": "Batch {done} of {total} rewritten",
  "tools.doc.runningSteps": "Step {done} of {total}",
  "tools.doc.errEmpty":
    "Nothing to rewrite — this document is headings, tables and captions only.",
  "tools.doc.downloadAgain": "Download the file",
  "tools.doc.downloaded": "{name} downloaded",
  "tools.doc.rewritten_one": "{count} paragraph rewritten",
  "tools.doc.rewritten_other": "{count} paragraphs rewritten",
  "tools.doc.declined_one":
    "{count} paragraph already read as human, so it was left exactly as you " +
    "wrote it.",
  "tools.doc.declined_other":
    "{count} paragraphs already read as human, so they were left exactly as " +
    "you wrote them.",
  "tools.doc.skipped_one":
    "{count} paragraph kept its original text — its rewrite failed or would " +
    "have changed a number or citation.",
  "tools.doc.skipped_other":
    "{count} paragraphs kept their original text — their rewrite failed or " +
    "would have changed a number or citation.",
  "tools.doc.unchanged": "Headings, tables and numbering are unchanged.",
  "tools.doc.caveatBefore":
    "Tables and headings are never rewritten, and any batch whose rewrite would " +
    "have altered a number or citation keeps its original text. One real loss: " +
    "bold or italic ",
  "tools.doc.caveatEm": "inside",
  "tools.doc.caveatAfter":
    " a sentence isn’t preserved — paragraph styles, heading levels, tables and " +
    "numbering are.",

  // --- file attach control, shared by every tool ---
  "tools.file.attach": "Attach a file",
  "tools.file.reading": "Reading…",
  "tools.file.types": "PDF, Word or text",
  "tools.file.orDrop": "{hint} · or drop one here",
  "tools.file.loaded": "{name} — text loaded below, edit it freely",
  "tools.file.readFailed": "Could not read that file.",

  // --- tool request failures ---
  "tools.err.request": "Request failed.",
  "tools.err.unsupported": "That file type isn’t supported — use PDF, Word or a text file.",
  "tools.err.tooLarge": "That file is too large.",
  "tools.err.readFile": "Could not read the file ({status}).",
  "tools.err.noText": "No text could be read from this file.",
  "tools.err.needDocx":
    "Document rewriting needs a .docx — a PDF has no editable paragraphs.",
  "tools.err.readDoc": "Could not read the document ({status}).",
  "tools.err.rewriteFailed": "The rewrite did not complete ({status}).",
  "tools.err.docTimeout":
    "This took too long and we stopped waiting. Your document was not changed — " +
    "try again, or split it into smaller files.",
  "tools.err.docConnection":
    "The connection to the server was lost before the document came back. Your " +
    "document was not changed — try again.",

  // --- /transactions — where a student goes to ask what happened to their credits ---
  "txn.title": "Transactions",
  "txn.subtitle": "Every credit in and out of your account.",
  "txn.balance": "{count} credits",
  "txn.today": "Today",
  "txn.yesterday": "Yesterday",
  "txn.group.count": "×{count}",
  "txn.emptyHint": "Top up, chat, or run Auto Thesis and the movement shows up here.",
  "txn.col.date": "Date",
  "txn.col.activity": "Activity",
  "txn.col.amount": "Amount",
  "txn.col.tool": "Tool",
  "txn.col.result": "Result",
  "txn.col.credits": "Credits",
  "txn.loading": "Loading…",
  "txn.empty": "No credit usage yet.",
  "txn.prev": "Previous",
  "txn.next": "Next",

  "txn.reason.chatTurn": "Chat",
  "txn.reason.autoRun": "Auto Thesis",
  "txn.reason.paperRun": "Thesis run",
  "txn.reason.purchase": "Top-up",
  "txn.reason.refund": "Refund",
  "txn.reason.signupBonus": "Welcome credit",
  "txn.reason.adminGrant": "Credit added by DoThesis",
  "txn.reason.claimReview": "Claim review",

  // Tool names as a STUDENT knows them, not the server's slugs — which is what
  // this list showed until the tools started billing under their own names.
  "txn.tool.humanize": "Humanize a passage",
  "txn.tool.humanizeDocx": "Humanize a document",
  "txn.tool.citeDocx": "Cite a document",
  "txn.tool.verifyCitation": "Check one reference",
  "txn.tool.verifyCitations": "Check a reference list",
  "txn.tool.rhythm": "Writing rhythm",
  "txn.tool.plagiarism": "Similarity check",
  "txn.tool.similarityDocx": "Similarity & citation self-check",
  "txn.tool.similarityDocxCorpus": "Similarity check (external corpus)",
  "txn.tool.scanSimilarityDocx": "Scan for similarity & citations",
  "txn.tool.extractText": "Read a file",
  "txn.tool.scanDocx": "Scan a document",
  "txn.tool.scanCiteDocx": "Scan citations",

  "txn.tools.seeRuns": "Looking for a file from a tool run?",
  "txn.tools.title": "Tool runs",
  "txn.tools.blurb":
    "Everything you ran outside a thesis project. Runs that cost nothing are " +
    "listed too, so this answers why your credits moved as well as why they didn't.",
  "txn.tools.empty": "You haven't run any tools yet.",
  "txn.tools.ok": "Done",
  "txn.tools.failed": "Didn't finish",
  "txn.tools.free": "Free",
  // --- artifacts + live progress ---
  "txn.tools.running": "Running — {done}/{total}",
  "txn.tools.runningPlain": "Running…",
  "txn.tools.partial":
    "{done} rewritten · {skipped} kept their original text",
  "txn.tools.dlInput": "Original file",
  "txn.tools.dlOutput": "Result",
  "txn.tools.rerun": "Run again",
  "txn.tools.rerunning": "Running…",
  "txn.tools.rerunConfirm":
    "Run this document through the tool again? It costs credits, the same as the first run.",
  "txn.tools.keptUntil": "kept until {date}",
  "txn.tools.viewDiff": "What changed",
  "txn.tools.deleteFiles": "Delete files",
  // --- one run, in detail ---
  "run.back": "All tool runs",
  "run.title": "Tool run",
  "run.summary": "{changed} paragraphs changed · {unchanged} kept as written · {total} in the document",
  "run.exportHtml": "Export HTML",
  "run.exportPdf": "Export PDF",
  "run.showUnchanged": "Show unchanged paragraphs",
  "run.noChanges": "No paragraph was changed in this run.",
  "run.truncated": "Only the first paragraphs are shown. Download the files for the rest.",
  "run.notAligned":
    "These two files no longer line up paragraph for paragraph, so a diff would "
    + "attribute one paragraph\u2019s words to another. Download both and compare them directly.",
  "txn.tools.deleteConfirm":
    "Delete the stored files for this run? This cannot be undone — the run itself stays in your history.",
  "txn.tools.units": "· {count} sources",
  "txn.tools.shortfall": "{count} not charged — your balance was short",

  // --- language switcher ---
  "lang.label": "Language",
  "lang.en": "English",
  "lang.vi": "Tiếng Việt",

  // --- roadmap: module titles, spine steps, and the NEXT card ---
  //
  // Keyed by the BACKEND's stable ids (agent/roadmap.py ROADMAP + SUBSTEP_LABELS),
  // not by its English label, so re-wording a label there can never silently
  // orphan a translation. The API still sends `label`; it is the fallback for an
  // id this catalogue has not caught up with yet.
  "roadmap.module.M1": "M1 · Topic & questions",
  "roadmap.module.M2": "M2 · Gaps & hypotheses",
  "roadmap.module.M3": "M3 · Methodology & model",
  "roadmap.module.M4": "M4 · Analysis",
  "roadmap.module.M5": "M5 · Conclusion",

  "roadmap.substep.frame_topic": "Frame the topic",
  "roadmap.substep.propose_titles": "Propose titles",
  "roadmap.substep.confirm_title": "Confirm the title",
  "roadmap.substep.derive_questions": "Derive research questions",
  "roadmap.substep.familiarize": "Get to know the field",
  "roadmap.substep.map_research_state": "Map the research state",
  "roadmap.substep.find_gaps": "Find research gaps",
  "roadmap.substep.generate_output": "Write the literature review",
  "roadmap.substep.define_constructs": "Name what you're measuring",
  "roadmap.substep.build_model": "Build the research model",
  "roadmap.substep.state_hypotheses": "Write your hypotheses",
  "roadmap.substep.choose_method": "Pick the analysis method",
  // NOT "Design the instrument". "Instrument" is correct methodology English
  // (Hair, Churchill) and it is what the stored artifact is called — but on a
  // progress checklist it reads as laboratory equipment. The student knows this
  // step as building their questionnaire, so that is what the step is called.
  // The storage key stays `instrument`; only the label moved.
  "roadmap.substep.design_instrument": "Build the questionnaire",
  "roadmap.substep.detect_data": "Detect the dataset",
  "roadmap.substep.outline_analysis": "Outline the analysis",
  "roadmap.substep.confirm_plan": "Confirm the analysis plan",
  "roadmap.substep.run_per_step": "Run each analysis step",
  "roadmap.substep.interpret": "Interpret the results",
  "roadmap.substep.write_conclusion": "Write the conclusion",
  "roadmap.substep.export": "Export the document",

  "roadmap.next.label": "Next",
  "roadmap.next.title.confirm": "Confirm {module} is done",
  "roadmap.next.title.allDone": "Export your thesis & prep your defense",
  "roadmap.next.why.substep": "This is the next step in your current module.",
  "roadmap.next.why.confirm": "{module} has all its content — confirm it so we move on.",
  "roadmap.next.why.nextModule": "{focus} is done — {module} is next.",
  "roadmap.next.why.allDone":
    "Every module is done — generate the final document and rehearse your defense.",
  "roadmap.next.cta.skipModule": "Skip to next module",
  "roadmap.next.cta.markDone": "Mark {module} done",
  "roadmap.next.cta.notYet": "Not yet",
  "roadmap.next.cta.start": "Start {module}",
  "roadmap.next.cta.whatInvolves": "What does {module} involve?",
  "roadmap.next.cta.fix": "How do I fix this?",
  "roadmap.next.cta.skipForNow": "Skip for now",
  "roadmap.next.cta.export": "Export my thesis",
  "roadmap.next.cta.defense": "Prep for my defense",
  "roadmap.next.cta.review": "Review it first",

  "roadmap.steps.current": "Current step: {label}",
  "roadmap.steps.done": "{done} of {total} steps done",
  "roadmap.timeline.thisWeek": "This week: {what}",
  "roadmap.timeline.onTrack": "On track",
  "roadmap.timeline.behind": "~{weeks} week(s) behind",

  // --- /credit — buy a pack ---
  "credit.title": "Buy credits",
  "credit.subtitle": "Charged only when a run actually starts. Refunded if the engine errors.",
  "credit.equivHint": "One complete Auto Thesis (5 chapters) is about {credits} credits. A longer topic costs more.",
  "credit.thesesEquiv_one": "≈ {label} complete thesis",
  "credit.thesesEquiv_other": "≈ {label} complete theses",
  "credit.balance": "{count} credits",
  "credit.theses": "Theses",
  "credit.orders": "Orders",
  "credit.paid": "Payment successful. Credits will land shortly.",
  "credit.loading": "Loading packs…",
  "credit.loadError": "Could not load packages.",
  "credit.payCard": "Pay by card",
  "credit.payCardBusy": "Starting…",
  "credit.paypalBusy": "Starting…",
  "credit.sepay": "Bank transfer",
  "credit.sepayBusy": "Creating…",
  "credit.save": "Save {pct}%",
  "credit.credits": "{count} credits",
  "credit.perK": "{price} / 1,000 credits",
  "credit.cheaper": "{pct}% cheaper per credit than Starter",
  "credit.featured": "Most chosen",
  "credit.bestRate": "Best rate",
  "credit.pkg.starter_package": "Starter",
  "credit.pkg.standard_package": "Pro",
  "credit.pkg.expert_package": "Power",
  "credit.blurb.starter_package": "A single top-up when you need it.",
  "credit.blurb.standard_package": "The one most people pick.",
  "credit.blurb.expert_package": "Lowest price per credit.",
  "credit.notesTitle": "If something goes wrong",
  "credit.note.refund": "Full refund if a tool fails or a draft cannot be completed.",
  "credit.note.deduct": "Charged when a run starts. Refunded automatically on engine error.",
  "credit.note.confirm": "Credits land within 1-3 minutes after payment confirms.",
  "credit.sepay.title": "Bank transfer via SePay",
  "credit.sepay.hint": "Scan the QR or transfer with the exact content. Credits land in 1-2 minutes.",
  "credit.sepay.paid": "Payment received. Credits have been added.",
  "credit.sepay.bank": "Bank",
  "credit.sepay.account": "Account",
  "credit.sepay.amount": "Amount",
  "credit.sepay.content": "Transfer content",
  "credit.sepay.keepCode": "Keep the code {code} in the transfer content so credits are added automatically.",
  "credit.sepay.waiting": "Waiting for payment…",

  // --- chat composer ---
  "chat.composer.placeholder": "Reply to DoThesis — ask anything about your thesis",
  "chat.composer.placeholderSkill": "{skill} will handle this turn",
  // Streaming state. Two phases so the student can tell "the model has not
  // answered yet" from "it is answering now" — the difference between a
  // stalled turn and a working one.
  "chat.stream.thinking": "Thinking…",
  "chat.stream.answering": "Answering…",
  "chat.composer.send": "Send",
  "chat.composer.skills": "Skills",
  "chat.composer.attach": "Attach",
  "chat.composer.usingSkill": "Using {skill}",
  "chat.composer.clearSkill": "Clear",
  "chat.composer.hintNewline": "for newline",
  "chat.composer.hintPasteScreenshot": "to paste a screenshot",
  "chat.contextUsage.normal": "Context {used} · compact in {remaining} · {percent}%",
  "chat.contextUsage.compacting": "Context {used} · compacting automatically…",
  "chat.contextUsage.title": "Current thread context before automatic compaction",

  // --- context panel / module slices (M3 methodology & shared labels) ---
  "context.field.methodology": "Methodology",
  "context.field.paradigm": "Paradigm",
  "context.field.design": "Design",
  "context.field.tool": "Tool",
  "context.field.sample": "Sample",
  "context.field.sampling_strategy": "Sampling strategy",
  "context.field.target_sample": "Target sample",
  "context.field.mixed_design": "Mixed design",
  "context.field.conceptual_model": "Conceptual model",
  "context.field.hypotheses": "Hypotheses",
  "context.field.instrument": "Questionnaire",
  "context.field.scale": "Scale",
  "context.field.research_title": "Research title",
  "context.field.research_questions": "Research questions",
  "context.field.chapters": "Chapters",
  "context.field.final_sections": "Draft sections",
  "context.field.literature_sources": "Literature sources",
  "context.field.research_gaps": "Research gaps",
  "context.field.analysis_outline": "Analysis outline",
  "context.field.analysis_results": "Results",
  "context.field.data_type_detected": "Data type",

  "context.empty.m4NotSet": "No analysis yet — open M4 once you have data or SmartPLS output.",
  "context.empty.m4None": "No M4 data committed yet.",
  "context.empty.m4SoftLock":
    "You can jump in anytime — the agent will flag anything still missing upstream.",

  "context.summary.resultTables_one": "{count} table",
  "context.summary.resultTables_other": "{count} tables",
  "context.summary.hypothesisTests": "{supported}/{total} hypotheses supported",
  "context.summary.sampleSize": "n = {n}",

  "context.empty.m3NotSet": "No methodology set yet — open M3 to design.",
  "context.empty.m3None": "No M3 data committed yet.",
  "context.empty.nothingCommitted": "Nothing committed yet.",
  "context.empty.m1NotSet": "Topic not set yet — start in M1.",
  "context.empty.m1None": "No M1 data committed yet.",
  "context.empty.m2None": "No literature yet — run M2 scout to gather sources.",
  "context.empty.m2DataNone": "No M2 data committed yet.",
  "context.empty.m5NotWritten":
    "Not written yet — M5 adds the closing chapter (conclusion). Chapters 1–4 are written by M1–M4 as you finish them, so you can export what exists at any point.",
  "context.empty.noSources": "No sources yet.",
  "context.empty.noConceptualModel": "No conceptual-model graph committed yet.",
  "context.empty.questionnaireEmpty": "Questionnaire is empty.",

  "context.summary.constructsEdges": "{constructs} constructs · {edges} edges",
  "context.summary.moreHypotheses": "+{count} more…",
  "context.uploads.more": "+{count} more…",
  "context.uploads.showLess": "Show less",

  // File viewer (uploads from the Context rows and chat chips, exports from
  // Outputs). Was hardcoded Vietnamese, so an English session opened a Word
  // file into a modal labelled "Tài liệu / Văn bản".
  "preview.open": "Preview {name}",
  "preview.download": "Download {name}",
  "preview.tab.document": "Document",
  "preview.tab.text": "Text",
  "preview.download.action": "Download",
  "preview.close": "Close",
  "preview.loading": "Opening file…",
  "preview.error.render": "This file can't be displayed. Try the “Text” tab, or download it.",
  "preview.error.noDocumentView": "This format has no document view — see the “Text” tab.",
  "preview.error.noText": "No extracted text for this file — download it to open in Word.",
  "preview.error.unreadable": "Couldn't read this file's contents.",
  "preview.subtitle.pdf": "PDF preview",
  "preview.subtitle.docx": "Word document preview",
  "preview.subtitle.data": "Dataset — see the structure below",
  "preview.subtitle.plain": "Text",

  // Export scope — what an Outputs row is a copy OF. These were hardcoded
  // Vietnamese inside formatExportScope, so an English session read its own
  // thesis as "Toàn bộ luận văn". Chapters get one key each rather than a
  // "{n}" template: only Vietnamese happens to put the number last.
  "export.scope.document": "Document",
  "export.scope.full": "Full thesis",
  "export.scope.M1": "M1 · Topic",
  "export.scope.M2": "M2 · Literature",
  "export.scope.M3": "M3 · Methodology",
  "export.scope.M4": "M4 · Analysis",
  "export.scope.M5": "M5 · Conclusion",
  "export.scope.chapter.intro": "Chapter 1",
  "export.scope.chapter.lit_review": "Chapter 2",
  "export.scope.chapter.methodology": "Chapter 3",
  "export.scope.chapter.results": "Chapter 4",
  "export.scope.chapter.conclusion": "Chapter 5",
  "export.scope.chapters1to3": "Chapters 1–3",

  // Focus bar (ChatHeader) — status pill, sub-phase suffix, editor link. All
  // hardcoded English, so a Vietnamese session read "M5 · Chapter sequence
  // DONE" over its own thesis.
  "focus.status.in_progress": "In progress",
  "focus.status.done": "Done",
  "focus.status.locked": "Locked",
  "focus.phase.M2": "Gap analysis",
  "focus.phase.M3": "Measurement model",
  "focus.phase.M4": "Analysis pipeline",
  "focus.phase.M5": "Chapter sequence",
  "focus.openEditor": "Open editor",
  "focus.backHome": "Back to home",
  "focus.openMenu": "Open menu",
  "focus.openContext": "Open context panel",
  "focus.contextPanel": "Context panel",
  "focus.loading": "Loading thesis",
  "focus.tier.admin": "Admin",
  "focus.tier.student": "Pro Student",
  "focus.you": "You",

  // Empty thread — the greeting shown before the first message of a session.
  "chat.empty.pickingUp": "Picking up “{title}”",
  "chat.empty.continuing": "Continuing your thesis",
  "chat.empty.upNext": "{module} is up next — {hint} Type below to dive in, or ask about any module.",
  "chat.empty.coldTitle": "Start your thesis",
  "chat.empty.coldBody":
    "Type your research topic below and I'll guide you step by step — or hit Auto Thesis to write the whole thing end-to-end.",
  "chat.empty.hint.M1": "tell me the broad area you want to study.",
  "chat.empty.hint.M2": "let's map the literature and find the gaps your hypotheses will plug.",
  "chat.empty.hint.M3": "time to pick the paradigm, design, and instrument.",
  "chat.empty.hint.M4": "ready to crunch the data once you have it.",
  "chat.empty.hint.M5": "let's turn the project into chapters and export.",

  // Workspace panel chrome.
  "context.workspace": "Workspace",
  "context.rawJson": "Raw JSON",
  "context.rawJson.toggle": "Toggle raw JSON",
  "context.threadCredits": "Credits spent in this thread",
  "context.live": "Live · auto-saved",
  "context.viewHistory": "View history",
  "context.outputs.empty":
    "No outputs yet — ask to export a module or the full thesis, or use Quick actions → Export to Word.",
  "context.viewFullTopic": "View full topic",
  "context.papersClickToView": "papers · click to view",
  "sidebar.thesisCopilot": "Thesis copilot",
  "context.m5.chaptersWritten": "{count}/{total} chapters written",
  "editor.sources.title": "Sources ({count})",
  "editor.sources.empty": "No references yet.",
  "editor.sources.open": "Open the paper in a new tab",
  "editor.diff.title": "Unsaved changes",
  "editor.diff.legend": "Green is added, red is removed, grey is unchanged.",
  "editor.diff.none": "Nothing differs from the saved version.",
  "editor.diff.close": "Close",
  "editor.save.clean": "No changes yet",
  "editor.save.unsaved": "Unsaved changes",
  "editor.save.saving": "Saving…",
  "editor.save.savedAt": "Saved at {time}",
  "editor.save.action": "Save",
  "editor.save.failed": "Could not save — keep this tab open and try again.",
  "editor.backToChat": "Back to chat",
  "editor.export.download": "Download the {kind}",
  "editor.export.last": "Last export:",
  "editor.export.never": "never",
  "editor.export.justNow": "just now",
  "editor.export.minutesAgo": "{count}m ago",
  "editor.export.hoursAgo": "{count}h ago",
  "editor.export.editsSince": "{count} edits since",
  "editor.export.failed": "Export failed — {message}",
  "editor.export.exporting": "Exporting…",
  "editor.export.reExport": "Re-export",
  "chat.exportCard.title": "EXPORTED THESIS",
  "chat.exportCard.preparing": "Preparing…",
  "chat.exportCard.started": "Download started",
  "chat.exportCard.noUrl": "This file has no download link.",
  "chat.contextSummary.title": "Conversation summarised to continue",
  "chat.contextSummary.hint":
    "The thread got long, so it was condensed into the note below — that note is what the assistant remembers from here on. Worth a glance if something later looks off.",
  "composer.quickActions": "Quick actions",
  "composer.quickActions.sectionRun": "Run",
  "composer.quickActions.sectionExport": "Export to Word",
  "composer.quickActions.sectionMore": "More",
  "composer.quickActions.exportModules": "Export modules → .docx…",
  "composer.quickActions.versionHistory": "Version history",
  "composer.quickActions.notifications": "Notifications",
  "composer.quickActions.downloadThesis": "Download thesis (.docx)",
  "composer.quickActions.downloadUnavailable": "Not exported yet — finish M5 first",
  "composer.quickActions.downloadNotYet": "not yet",
  "composer.quickActions.downloadPreparing": "Preparing…",
  "composer.quickActions.downloadError": "Error: {message}",
  "context.section.outputs": "Outputs",
  "context.summary.instrumentItems_one": "{count} item",
  "context.summary.instrumentItems_other": "{count} items",
  "context.summary.instrumentConstructs_one": "{count} construct",
  "context.summary.instrumentConstructs_other": "{count} constructs",
  "context.summary.questionnaireWords": "{count} words · click to view",
  "context.summary.instrumentSpecItemsPerConstruct": "{construct}: {count} items",
  "context.field.screening_criteria": "Screening criteria",
  "context.field.instrument_source": "Source",
  "context.field.instrument_language": "Language",
  "context.empty.instrumentSpecNoText":
    "Item wording is not in the project state yet — only the specification (constructs, counts, scale). Ask the agent to commit the full questionnaire, or import it from your Word document.",

  "context.sample.atLeast": "n ≥ {min}",
  "context.sample.withTarget": "n ≥ {min} (target {target})",

  "context.modal.methodology": "Methodology",
  "context.modal.conceptualModel": "Conceptual model",
  "context.modal.hypotheses": "Hypotheses ({count})",
  "context.modal.questionnaire": "Questionnaire",
  "context.modal.methodologySubtitle": "Design · sampling · analysis",
  "context.modal.conceptualModelSubtitle": "Constructs and hypothesis paths",
  "context.modal.hypothesesSubtitle": "All committed hypotheses",
  "context.modal.hypothesisSubtitle": "Hypothesis",
  "context.modal.instrumentGrouped": "Items grouped by construct",
  "context.modal.instrumentRaw": "Full questionnaire text",
  "context.modal.instrumentSpec": "Specification — item wording not committed yet",

  "context.value.paradigm.positivist": "Positivist",
  "context.value.paradigm.postpositivist": "Post-positivist",
  "context.value.paradigm.interpretivist": "Interpretivist",
  "context.value.paradigm.constructivist": "Constructivist",
  "context.value.paradigm.pragmatist": "Pragmatist",
  "context.value.paradigm.quantitative": "Quantitative",
  "context.value.paradigm.qualitative": "Qualitative",
  "context.value.paradigm.mixed": "Mixed methods",

  "context.value.design.cross_sectional_survey": "Cross-sectional survey",
  "context.value.design.longitudinal_survey": "Longitudinal survey",
  "context.value.design.survey": "Survey",
  "context.value.design.pls_sem": "PLS-SEM",
  "context.value.design.cb_sem": "CB-SEM",
  "context.value.design.case_study": "Case study",
  "context.value.design.experiment": "Experiment",

  // --- admin list filters ---
  "admin.papers.title": "Papers",
  "admin.papers.subtitle": "Every thesis project across all users.",
  "admin.filters.topic": "Topic",
  "admin.filters.owner": "Owner",
  "admin.filters.module": "Module",
  "admin.filters.status": "Status",
  "admin.filters.searchTopic": "Search topic or field…",
  "admin.filters.searchOwner": "Filter by owner email",
  "admin.filters.allModules": "All modules",
  "admin.filters.allStatus": "All status",
  "admin.filters.allStatuses": "All statuses",
  "admin.jobs.title": "Jobs",
  "admin.orders.title": "Orders",
  "admin.blog.allLocales": "All locales",
  "admin.blog.allStatuses": "All statuses",
  "admin.blog.draft": "Draft",
  "admin.blog.published": "Published",
  "admin.blog.scheduled": "Scheduled",
  "admin.blog.search": "Search",
  ...authEn,
  ...editorEn,
  ...chatAEn,
  ...chatBEn,
  ...appEn,
} as const;

export type MessageKey = keyof typeof en;

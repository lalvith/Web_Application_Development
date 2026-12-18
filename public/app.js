(function () {
  "use strict";

  const Engine = window.ReadingEngine;
  if (!Engine) {
    throw new Error("ReadingEngine failed to load.");
  }

  const STORAGE_KEYS = {
    theme: "briefly_theme",
    prefs: "briefly_prefs",
    history: "briefly_history",
    draft: "briefly_draft",
  };

  const SAMPLES = {
    tech: {
      title: "Why Latency Matters More Than Raw Throughput in Modern Web Apps",
      text: `Most engineering teams begin performance optimization by chasing peak throughput on synthetic benchmarks. While requests per second look impressive on architecture slides, real users rarely experience throughput directly—they experience latency.

In interactive software, a difference of 100 milliseconds in tail latency determines whether an interface feels instantaneous or sluggish. Research consistently shows that users lose flow when interface feedback exceeds 400 milliseconds, leading to repeated clicks, abandoned workflows, and lower trust in the product.

Consider how modern distributed systems handle user-facing queries. A single page load often triggers dozens of downstream service calls, cache lookups, and database reads. If each hop has a 1% chance of stalling during garbage collection or lock contention, the probability that at least one call slows down the overall response rises dramatically at the 99th percentile.

Importantly, optimizing for p95 and p99 latency requires different strategies than optimizing average throughput. Teams must invest in request hedging, bounded queues, streaming partial responses, and smart client-side caching. Moving computation closer to the user edge reduces round-trip network overhead before any application code even runs.

Ultimately, fast software is a product feature rather than a backend afterthought. By measuring real user perceived latency and eliminating tail-latency bottlenecks early, engineering organizations deliver calmer, more reliable experiences without over-provisioning expensive infrastructure.`,
    },
    science: {
      title: "Hydrothermal Vents and the Hidden Carbon Cycle of the Deep Ocean",
      text: `Far beneath the sunlit surface of the ocean, where crushing pressure and near-freezing water dominate, hydrothermal vents create oases of chemical energy. Unlike surface ecosystems that depend on photosynthesis, vent communities rely on chemosynthesis—microbes oxidizing hydrogen sulfide and methane to fix carbon into living biomass.

Recent autonomous submarine surveys along the Mid-Atlantic Ridge revealed that vent plumes transport dissolved iron and organic carbon thousands of kilometers across ocean basins. Previously, climate models assumed most deep-sea minerals precipitated immediately near the chimney vents. However, new trace-element measurements demonstrate that microbial binding stabilizes iron nanoparticles, allowing them to fertilize surface phytoplankton blooms far downstream.

These findings reshape how oceanographers calculate the global carbon budget. Because iron is a limiting nutrient in vast regions of the Southern Ocean, deep-sea hydrothermal output indirectly influences how much atmospheric carbon dioxide surface waters absorb each year.

Studying these remote environments remains technically challenging, requiring corrosion-resistant sensors and long-endurance robotic gliders. As deep-sea mining proposals accelerate, scientists emphasize that baseline ecological mapping is urgently needed before irreversible disturbance occurs in ecosystems we are only beginning to understand.`,
    },
    speech: {
      title: "Opening Keynote: Building Calm Tools for Focused Work",
      text: `Good morning, everyone, and thank you for joining us today.

Over the past decade, digital tools promised to save us time. Yet if you look at a typical Tuesday morning, most of us spend the first hour triaging notifications, switching between fourteen open tabs, and trying to remember what we actually sat down to accomplish.

We did not build briefly to add another noisy dashboard to your day. We built it around a simple conviction: clarity saves attention. Before you commit twenty minutes to a dense report or a sprawling industry thread, you deserve to know how long it will take and what core ideas actually matter.

Every feature you will see today—from calibrated reading pace to transparent sentence highlights—was designed to respect your time and keep you in control. Technology works best when it steps back, surfaces the signal, and lets human judgment lead.

Thank you, and let's dive into what's next.`,
    },
  };

  const state = {
    inputTab: "write",
    viewMode: "edit",
    summaryFormat: "paragraph",
    summaryLength: "medium",
    customSentenceCount: 3,
    readingWpm: 238,
    speakingWpm: 130,
    adjustForComplexity: true,
    includeMediaTime: true,
    extraImageCount: 0,
    activeKeyword: null,
    lastAnalysis: null,
    timerSeconds: 0,
    timerRunning: false,
    timerInterval: null,
    timerNotified: false,
  };

  const els = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    themeIcon: document.getElementById("themeIcon"),
    sampleSelect: document.getElementById("sampleSelect"),
    saveHistoryBtn: document.getElementById("saveHistoryBtn"),
    historyToggleBtn: document.getElementById("historyToggleBtn"),
    historyCountBadge: document.getElementById("historyCountBadge"),
    exportMdBtn: document.getElementById("exportMdBtn"),
    exportJsonBtn: document.getElementById("exportJsonBtn"),

    inputTabs: document.querySelectorAll("[data-input-tab]"),
    uploadPanel: document.getElementById("uploadPanel"),
    urlPanel: document.getElementById("urlPanel"),
    dropZone: document.getElementById("dropZone"),
    fileInput: document.getElementById("fileInput"),
    fileStatus: document.getElementById("fileStatus"),
    urlFetchForm: document.getElementById("urlFetchForm"),
    urlInput: document.getElementById("urlInput"),
    fetchUrlBtn: document.getElementById("fetchUrlBtn"),
    urlStatus: document.getElementById("urlStatus"),

    viewEditBtn: document.getElementById("viewEditBtn"),
    viewHeatmapBtn: document.getElementById("viewHeatmapBtn"),
    docTitleInput: document.getElementById("docTitleInput"),
    pasteBtn: document.getElementById("pasteBtn"),
    clearBtn: document.getElementById("clearBtn"),
    sourceTextarea: document.getElementById("sourceTextarea"),
    editorContainer: document.getElementById("editorContainer"),
    heatmapContainer: document.getElementById("heatmapContainer"),
    heatmapContent: document.getElementById("heatmapContent"),
    activeKeywordBanner: document.getElementById("activeKeywordBanner"),

    footerWords: document.getElementById("footerWords"),
    footerChars: document.getElementById("footerChars"),
    footerMedia: document.getElementById("footerMedia"),
    timerDisplay: document.getElementById("timerDisplay"),
    timerToggleBtn: document.getElementById("timerToggleBtn"),
    timerResetBtn: document.getElementById("timerResetBtn"),

    readingTimeValue: document.getElementById("readingTimeValue"),
    readingTimeSub: document.getElementById("readingTimeSub"),
    speakingTimeValue: document.getElementById("speakingTimeValue"),
    speakingTimeSub: document.getElementById("speakingTimeSub"),
    timeSavedValue: document.getElementById("timeSavedValue"),
    timeSavedSub: document.getElementById("timeSavedSub"),

    presetBtns: document.querySelectorAll("[data-wpm]"),
    readingWpmRange: document.getElementById("readingWpmRange"),
    readingWpmNumber: document.getElementById("readingWpmNumber"),
    speakingWpmRange: document.getElementById("speakingWpmRange"),
    speakingWpmNumber: document.getElementById("speakingWpmNumber"),
    complexityToggle: document.getElementById("complexityToggle"),
    mediaToggle: document.getElementById("mediaToggle"),

    lengthBtns: document.querySelectorAll("[data-length]"),
    customLengthRow: document.getElementById("customLengthRow"),
    customSentenceRange: document.getElementById("customSentenceRange"),
    customSentenceLabel: document.getElementById("customSentenceLabel"),
    summaryFormatTabs: document.querySelectorAll("[data-summary-format]"),
    copySummaryBtn: document.getElementById("copySummaryBtn"),
    summaryOutput: document.getElementById("summaryOutput"),
    summaryMetaRow: document.getElementById("summaryMetaRow"),
    summaryRatioText: document.getElementById("summaryRatioText"),

    keywordsList: document.getElementById("keywordsList"),
    readabilityBadge: document.getElementById("readabilityBadge"),
    fleschScoreText: document.getElementById("fleschScoreText"),
    gradeLevelText: document.getElementById("gradeLevelText"),
    fleschBarFill: document.getElementById("fleschBarFill"),
    readabilityDesc: document.getElementById("readabilityDesc"),

    statWords: document.getElementById("statWords"),
    statChars: document.getElementById("statChars"),
    statCharsNoSpace: document.getElementById("statCharsNoSpace"),
    statSentences: document.getElementById("statSentences"),
    statParagraphs: document.getElementById("statParagraphs"),
    statAvgWps: document.getElementById("statAvgWps"),
    statUniqueWords: document.getElementById("statUniqueWords"),
    statDiversity: document.getElementById("statDiversity"),

    historyDrawer: document.getElementById("historyDrawer"),
    drawerBackdrop: document.getElementById("drawerBackdrop"),
    closeHistoryBtn: document.getElementById("closeHistoryBtn"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
    historyList: document.getElementById("historyList"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  let debounceTimer = null;

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("visible");
    }, 2400);
  }

  function applyTheme(theme) {
    const resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);
    els.themeIcon.innerHTML = resolved === "dark" ? "&#9728;" : "&#9790;";
    try {
      localStorage.setItem(STORAGE_KEYS.theme, resolved);
    } catch (_) {}
  }

  function loadInitialTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === "dark" || saved === "light") {
        applyTheme(saved);
        return;
      }
    } catch (_) {}
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(prefersDark ? "dark" : "light");
  }

  function savePreferences() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.prefs,
        JSON.stringify({
          readingWpm: state.readingWpm,
          speakingWpm: state.speakingWpm,
          adjustForComplexity: state.adjustForComplexity,
          includeMediaTime: state.includeMediaTime,
          summaryLength: state.summaryLength,
          customSentenceCount: state.customSentenceCount,
          summaryFormat: state.summaryFormat,
        })
      );
    } catch (_) {}
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.prefs);
      if (!raw) return;
      const prefs = JSON.parse(raw);
      if (Number.isFinite(prefs.readingWpm)) state.readingWpm = Math.max(50, Math.min(1000, prefs.readingWpm));
      if (Number.isFinite(prefs.speakingWpm)) state.speakingWpm = Math.max(60, Math.min(300, prefs.speakingWpm));
      if (typeof prefs.adjustForComplexity === "boolean") state.adjustForComplexity = prefs.adjustForComplexity;
      if (typeof prefs.includeMediaTime === "boolean") state.includeMediaTime = prefs.includeMediaTime;
      if (["short", "medium", "long", "custom"].includes(prefs.summaryLength)) state.summaryLength = prefs.summaryLength;
      if (Number.isFinite(prefs.customSentenceCount)) state.customSentenceCount = Math.max(1, Math.min(15, prefs.customSentenceCount));
      if (["paragraph", "bullets", "tldr"].includes(prefs.summaryFormat)) state.summaryFormat = prefs.summaryFormat;
    } catch (_) {}
  }

  function syncControlsFromState() {
    els.readingWpmRange.value = String(Math.min(800, state.readingWpm));
    els.readingWpmNumber.value = String(state.readingWpm);
    els.speakingWpmRange.value = String(Math.min(240, state.speakingWpm));
    els.speakingWpmNumber.value = String(state.speakingWpm);
    els.complexityToggle.checked = state.adjustForComplexity;
    els.mediaToggle.checked = state.includeMediaTime;
    els.customSentenceRange.value = String(state.customSentenceCount);
    els.customSentenceLabel.textContent = String(state.customSentenceCount);
    els.customLengthRow.classList.toggle("hidden", state.summaryLength !== "custom");

    els.presetBtns.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.wpm) === state.readingWpm);
    });
    els.lengthBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.length === state.summaryLength);
    });
    els.summaryFormatTabs.forEach((btn) => {
      const active = btn.dataset.summaryFormat === state.summaryFormat;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function setInputTab(tabName) {
    state.inputTab = tabName;
    els.inputTabs.forEach((btn) => {
      const active = btn.dataset.inputTab === tabName;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    els.uploadPanel.classList.toggle("hidden", tabName !== "upload");
    els.urlPanel.classList.toggle("hidden", tabName !== "url");
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    const isHeatmap = mode === "heatmap";
    els.viewEditBtn.classList.toggle("active", !isHeatmap);
    els.viewHeatmapBtn.classList.toggle("active", isHeatmap);
    els.editorContainer.classList.toggle("hidden", isHeatmap);
    els.heatmapContainer.classList.toggle("hidden", !isHeatmap);
    if (isHeatmap) {
      renderHeatmap();
    }
  }

  function formatClockTime(isoString) {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (_) {
      return "--:--";
    }
  }

  function runAnalysis() {
    const rawText = els.sourceTextarea.value;
    const title = els.docTitleInput.value;

    try {
      localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify({ title, text: rawText }));
    } catch (_) {}

    const analysis = Engine.analyzeText(rawText, {
      readingWpm: state.readingWpm,
      speakingWpm: state.speakingWpm,
      summaryLength: state.summaryLength,
      customSentenceCount: state.customSentenceCount,
      adjustForComplexity: state.adjustForComplexity,
      includeMediaTime: state.includeMediaTime,
      extraImageCount: state.extraImageCount,
      title,
    });

    state.lastAnalysis = analysis;
    renderAnalysis(analysis);
  }

  function scheduleAnalysis() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runAnalysis, 120);
  }

  function renderAnalysis(analysis) {
    const m = analysis.metrics;
    const t = analysis.timing;
    const r = analysis.readability;

    // Footer counts
    els.footerWords.textContent = `${m.wordCount.toLocaleString()} ${m.wordCount === 1 ? "word" : "words"}`;
    els.footerChars.textContent = `${m.charCount.toLocaleString()} ${m.charCount === 1 ? "char" : "chars"}`;
    const mediaTotal = m.imageCount + m.codeBlockCount;
    els.footerMedia.textContent = `${mediaTotal} media ${mediaTotal === 1 ? "item" : "items"}`;

    // Hero cards
    els.readingTimeValue.textContent = t.readingFormatted;
    els.readingTimeSub.textContent = analysis.isEmpty
      ? `At ${t.readingWpm} WPM · Finish by --:--`
      : `At ${t.readingWpm} WPM · Finish by ${formatClockTime(t.finishTimeIso)}`;

    els.speakingTimeValue.textContent = t.speakingFormatted;
    els.speakingTimeSub.textContent = `At ${t.speakingWpm} WPM`;

    els.timeSavedValue.textContent = `${t.savedPercent}%`;
    els.timeSavedSub.textContent = analysis.isEmpty
      ? "Summary reads in 0 sec"
      : `Summary reads in ${t.summaryReadingFormatted} (saves ${t.savedFormatted})`;

    // Summary card
    renderSummary(analysis);

    // Keywords
    renderKeywords(analysis.keywords);

    // Readability & stats
    els.readabilityBadge.textContent = r.label;
    els.fleschScoreText.textContent = analysis.isEmpty ? "--" : String(r.fleschEase);
    els.gradeLevelText.textContent = analysis.isEmpty ? "--" : String(r.gradeLevel);
    els.fleschBarFill.style.width = analysis.isEmpty ? "0%" : `${Math.max(4, r.fleschEase)}%`;
    els.readabilityDesc.textContent = r.description;

    els.statWords.textContent = m.wordCount.toLocaleString();
    els.statChars.textContent = m.charCount.toLocaleString();
    els.statCharsNoSpace.textContent = m.charNoSpaces.toLocaleString();
    els.statSentences.textContent = m.sentenceCount.toLocaleString();
    els.statParagraphs.textContent = m.paragraphCount.toLocaleString();
    els.statAvgWps.textContent = String(m.avgWordsPerSentence);
    els.statUniqueWords.textContent = m.uniqueWordCount.toLocaleString();
    els.statDiversity.textContent = `${m.lexicalDiversity}%`;

    if (state.viewMode === "heatmap") {
      renderHeatmap();
    }
  }

  function renderSummary(analysis) {
    els.summaryOutput.innerHTML = "";

    if (analysis.isEmpty || analysis.summary.selected.length === 0) {
      const p = document.createElement("p");
      p.className = "empty-state";
      p.textContent = "Add or paste text on the left to generate a summary, reading time estimate, and readability breakdown.";
      els.summaryOutput.appendChild(p);
      els.summaryMetaRow.classList.add("hidden");
      return;
    }

    const s = analysis.summary;
    if (state.summaryFormat === "bullets") {
      const ul = document.createElement("ul");
      ul.className = "summary-bullets";
      for (const bullet of s.bullets) {
        const li = document.createElement("li");
        li.textContent = bullet;
        ul.appendChild(li);
      }
      els.summaryOutput.appendChild(ul);
    } else if (state.summaryFormat === "tldr") {
      const p = document.createElement("p");
      p.className = "summary-tldr";
      p.textContent = s.tldr;
      els.summaryOutput.appendChild(p);
    } else {
      const p = document.createElement("p");
      p.textContent = s.paragraph;
      els.summaryOutput.appendChild(p);
    }

    const selectedCount = s.selected.length;
    const totalSentences = analysis.metrics.sentenceCount;
    els.summaryMetaRow.classList.remove("hidden");
    els.summaryRatioText.textContent = `Extracted ${selectedCount} of ${totalSentences} sentences · ${analysis.timing.summaryWordCount} words`;
  }

  function renderKeywords(keywords) {
    els.keywordsList.innerHTML = "";
    if (!keywords || keywords.length === 0) {
      const span = document.createElement("span");
      span.className = "empty-inline";
      span.textContent = "Keywords appear automatically once text is entered.";
      els.keywordsList.appendChild(span);
      return;
    }

    for (const kw of keywords) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "keyword-pill";
      if (state.activeKeyword === kw.phrase) {
        btn.classList.add("active");
      }

      const labelSpan = document.createElement("span");
      labelSpan.textContent = kw.phrase;

      const countSpan = document.createElement("span");
      countSpan.className = "keyword-count";
      countSpan.textContent = String(kw.count);

      btn.appendChild(labelSpan);
      btn.appendChild(countSpan);

      btn.addEventListener("click", () => {
        if (state.activeKeyword === kw.phrase) {
          state.activeKeyword = null;
        } else {
          state.activeKeyword = kw.phrase;
          if (state.viewMode !== "heatmap") {
            setViewMode("heatmap");
          }
        }
        renderKeywords(keywords);
        if (state.viewMode === "heatmap") renderHeatmap();
      });

      els.keywordsList.appendChild(btn);
    }
  }

  function appendHighlightedKeywordNodes(parent, text, keyword) {
    if (!keyword) {
      parent.appendChild(document.createTextNode(text));
      return;
    }
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(\\b${escaped}\\b)`, "gi");
    const parts = text.split(regex);
    for (const part of parts) {
      if (!part) continue;
      if (part.toLowerCase() === keyword.toLowerCase()) {
        const mark = document.createElement("mark");
        mark.className = "keyword-match";
        mark.textContent = part;
        parent.appendChild(mark);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    }
  }

  function renderHeatmap() {
    els.heatmapContent.innerHTML = "";

    if (state.activeKeyword) {
      els.activeKeywordBanner.classList.remove("hidden");
      els.activeKeywordBanner.textContent = `Filtering: "${state.activeKeyword}" ×`;
    } else {
      els.activeKeywordBanner.classList.add("hidden");
    }

    const analysis = state.lastAnalysis;
    if (!analysis || analysis.isEmpty || !analysis.summary.scoredSentences.length) {
      const p = document.createElement("p");
      p.className = "empty-state";
      p.textContent = "No text to highlight yet. Switch to Edit and add content.";
      els.heatmapContent.appendChild(p);
      return;
    }

    const scores = analysis.summary.scoredSentences.map((s) => s.score);
    const sortedScores = [...scores].sort((a, b) => b - a);
    const highThreshold = sortedScores[Math.min(sortedScores.length - 1, Math.floor(sortedScores.length * 0.45))] || 0.5;

    const byParagraph = new Map();
    for (const sent of analysis.summary.scoredSentences) {
      if (!byParagraph.has(sent.paragraphIndex)) {
        byParagraph.set(sent.paragraphIndex, []);
      }
      byParagraph.get(sent.paragraphIndex).push(sent);
    }

    for (const paraSentences of byParagraph.values()) {
      const p = document.createElement("p");
      p.className = "heatmap-para";
      paraSentences.forEach((sent, idx) => {
        const span = document.createElement("span");
        span.className = "heatmap-sentence";
        if (sent.selected) {
          span.classList.add("is-selected");
        } else if (sent.score >= highThreshold && sent.score > 0.25) {
          span.classList.add("is-high");
        }
        span.title = `Importance score: ${Math.round(sent.score * 100)}%`;
        appendHighlightedKeywordNodes(span, sent.text, state.activeKeyword);
        p.appendChild(span);
        if (idx < paraSentences.length - 1) {
          p.appendChild(document.createTextNode(" "));
        }
      });
      els.heatmapContent.appendChild(p);
    }
  }

  function getActiveSummaryText() {
    const a = state.lastAnalysis;
    if (!a || a.isEmpty) return "";
    if (state.summaryFormat === "bullets") {
      return a.summary.bullets.map((b) => `- ${b}`).join("\n");
    }
    if (state.summaryFormat === "tldr") {
      return a.summary.tldr;
    }
    return a.summary.paragraph;
  }

  async function copySummary() {
    const text = getActiveSummaryText();
    if (!text) {
      showToast("Nothing to copy yet");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("Summary copied to clipboard");
    } catch (_) {
      showToast("Clipboard permission unavailable");
    }
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function handleExportMarkdown() {
    if (!state.lastAnalysis || state.lastAnalysis.isEmpty) {
      showToast("Add text before exporting");
      return;
    }
    const md = Engine.formatReportMarkdown(state.lastAnalysis, els.docTitleInput.value);
    downloadFile("reading-summary-report.md", md, "text/markdown;charset=utf-8");
    showToast("Exported reading-summary-report.md");
  }

  function handleExportJson() {
    if (!state.lastAnalysis || state.lastAnalysis.isEmpty) {
      showToast("Add text before exporting");
      return;
    }
    const payload = {
      title: els.docTitleInput.value.trim() || "Untitled",
      exportedAt: new Date().toISOString(),
      metrics: state.lastAnalysis.metrics,
      readability: state.lastAnalysis.readability,
      timing: state.lastAnalysis.timing,
      summary: {
        tldr: state.lastAnalysis.summary.tldr,
        paragraph: state.lastAnalysis.summary.paragraph,
        bullets: state.lastAnalysis.summary.bullets,
      },
      keywords: state.lastAnalysis.keywords,
    };
    downloadFile("reading-summary-report.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    showToast("Exported reading-summary-report.json");
  }

  function handleFileObject(file) {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      els.fileStatus.textContent = "File is too large (max 3 MB).";
      els.fileStatus.className = "inline-status error";
      els.fileStatus.classList.remove("hidden");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      els.sourceTextarea.value = content;
      if (!els.docTitleInput.value.trim()) {
        els.docTitleInput.value = file.name.replace(/\.[^.]+$/, "");
      }
      state.extraImageCount = 0;
      els.fileStatus.textContent = `Loaded "${file.name}" (${file.size.toLocaleString()} bytes)`;
      els.fileStatus.className = "inline-status";
      els.fileStatus.classList.remove("hidden");
      runAnalysis();
      showToast(`Loaded ${file.name}`);
    };
    reader.onerror = () => {
      els.fileStatus.textContent = "Failed to read file.";
      els.fileStatus.className = "inline-status error";
      els.fileStatus.classList.remove("hidden");
    };
    reader.readAsText(file);
  }

  async function handleUrlFetch(event) {
    event.preventDefault();
    const rawUrl = els.urlInput.value.trim();
    if (!rawUrl) return;

    els.fetchUrlBtn.disabled = true;
    els.fetchUrlBtn.textContent = "Fetching...";
    els.urlStatus.className = "inline-status";
    els.urlStatus.textContent = "Fetching article content...";
    els.urlStatus.classList.remove("hidden");

    try {
      const resp = await fetch("/api/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: rawUrl }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Request failed (${resp.status})`);
      }

      els.docTitleInput.value = data.title || "";
      els.sourceTextarea.value = data.text || "";
      state.extraImageCount = Number(data.imageCount) || 0;
      els.urlStatus.textContent = `Fetched "${data.title || data.url}" (${state.extraImageCount} images detected)`;
      runAnalysis();
      showToast("Article fetched and analyzed");
    } catch (err) {
      els.urlStatus.className = "inline-status error";
      els.urlStatus.textContent = err.message || "Could not fetch URL.";
    } finally {
      els.fetchUrlBtn.disabled = false;
      els.fetchUrlBtn.textContent = "Fetch & Analyze";
    }
  }

  // History management
  function getHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function setHistory(items) {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(items.slice(0, 25)));
    } catch (_) {}
    renderHistory();
  }

  function saveCurrentToHistory() {
    const text = els.sourceTextarea.value.trim();
    if (!text || !state.lastAnalysis || state.lastAnalysis.isEmpty) {
      showToast("Add text before saving to history");
      return;
    }

    const title = els.docTitleInput.value.trim() || text.slice(0, 52).replace(/\s+/g, " ") + "...";
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      text: els.sourceTextarea.value,
      savedAt: new Date().toISOString(),
      wordCount: state.lastAnalysis.metrics.wordCount,
      readingFormatted: state.lastAnalysis.timing.readingFormatted,
      extraImageCount: state.extraImageCount,
    };

    const history = getHistory();
    history.unshift(entry);
    setHistory(history);
    showToast("Saved snapshot to history");
  }

  function renderHistory() {
    const items = getHistory();
    els.historyCountBadge.textContent = String(items.length);
    els.historyList.innerHTML = "";

    if (items.length === 0) {
      const p = document.createElement("p");
      p.className = "empty-state";
      p.textContent = 'No saved analyses yet. Click "Save" in the top bar to store a snapshot locally.';
      els.historyList.appendChild(p);
      return;
    }

    for (const item of items) {
      const card = document.createElement("article");
      card.className = "history-item";

      const top = document.createElement("div");
      top.className = "history-item-top";

      const title = document.createElement("h3");
      title.className = "history-item-title";
      title.textContent = item.title;

      const meta = document.createElement("span");
      meta.className = "history-item-meta";
      meta.textContent = `${item.wordCount} words · ${item.readingFormatted}`;

      top.appendChild(title);
      top.appendChild(meta);

      const preview = document.createElement("p");
      preview.className = "history-item-preview";
      preview.textContent = item.text;

      const actions = document.createElement("div");
      actions.className = "history-item-actions";

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "btn btn-small btn-secondary";
      loadBtn.textContent = "Load";
      loadBtn.addEventListener("click", () => {
        els.docTitleInput.value = item.title;
        els.sourceTextarea.value = item.text;
        state.extraImageCount = Number(item.extraImageCount) || 0;
        runAnalysis();
        toggleHistoryDrawer(false);
        showToast("Loaded from history");
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-small btn-ghost";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        setHistory(getHistory().filter((h) => h.id !== item.id));
      });

      actions.appendChild(loadBtn);
      actions.appendChild(delBtn);
      card.appendChild(top);
      card.appendChild(preview);
      card.appendChild(actions);
      els.historyList.appendChild(card);
    }
  }

  function toggleHistoryDrawer(open) {
    els.historyDrawer.classList.toggle("open", open);
    els.drawerBackdrop.classList.toggle("hidden", !open);
    els.historyDrawer.setAttribute("aria-hidden", open ? "false" : "true");
    els.historyToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  // Focus Reading Timer
  function updateTimerDisplay() {
    const mins = Math.floor(state.timerSeconds / 60);
    const secs = state.timerSeconds % 60;
    els.timerDisplay.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function toggleTimer() {
    if (state.timerRunning) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
      state.timerRunning = false;
      els.timerToggleBtn.textContent = "Resume Timer";
      return;
    }

    state.timerRunning = true;
    els.timerToggleBtn.textContent = "Pause Timer";
    state.timerInterval = setInterval(() => {
      state.timerSeconds += 1;
      updateTimerDisplay();
      const target = state.lastAnalysis ? state.lastAnalysis.timing.totalReadingSeconds : 0;
      if (target > 0 && !state.timerNotified && state.timerSeconds >= target) {
        state.timerNotified = true;
        showToast("Estimated reading time reached!");
      }
    }, 1000);
  }

  function resetTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    state.timerRunning = false;
    state.timerSeconds = 0;
    state.timerNotified = false;
    els.timerToggleBtn.textContent = "Start Timer";
    updateTimerDisplay();
  }

  function bindEvents() {
    els.themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });

    els.sampleSelect.addEventListener("change", () => {
      const key = els.sampleSelect.value;
      if (!key || !SAMPLES[key]) return;
      els.docTitleInput.value = SAMPLES[key].title;
      els.sourceTextarea.value = SAMPLES[key].text;
      state.extraImageCount = 0;
      state.activeKeyword = null;
      runAnalysis();
      showToast("Sample loaded");
      els.sampleSelect.value = "";
    });

    els.inputTabs.forEach((btn) => {
      btn.addEventListener("click", () => setInputTab(btn.dataset.inputTab));
    });

    els.viewEditBtn.addEventListener("click", () => setViewMode("edit"));
    els.viewHeatmapBtn.addEventListener("click", () => setViewMode("heatmap"));

    els.activeKeywordBanner.addEventListener("click", () => {
      state.activeKeyword = null;
      if (state.lastAnalysis) renderKeywords(state.lastAnalysis.keywords);
      renderHeatmap();
    });

    els.sourceTextarea.addEventListener("input", () => {
      state.extraImageCount = 0;
      scheduleAnalysis();
    });
    els.docTitleInput.addEventListener("input", scheduleAnalysis);

    els.pasteBtn.addEventListener("click", async () => {
      try {
        const clipText = await navigator.clipboard.readText();
        if (!clipText) {
          showToast("Clipboard is empty");
          return;
        }
        els.sourceTextarea.value = clipText;
        state.extraImageCount = 0;
        runAnalysis();
        showToast("Pasted from clipboard");
      } catch (_) {
        showToast("Use Cmd/Ctrl+V inside the text box to paste");
        els.sourceTextarea.focus();
      }
    });

    els.clearBtn.addEventListener("click", () => {
      els.docTitleInput.value = "";
      els.sourceTextarea.value = "";
      state.extraImageCount = 0;
      state.activeKeyword = null;
      resetTimer();
      runAnalysis();
      showToast("Cleared");
    });

    // Dropzone & File Input
    els.dropZone.addEventListener("click", () => els.fileInput.click());
    els.dropZone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        els.fileInput.click();
      }
    });
    els.fileInput.addEventListener("change", () => {
      if (els.fileInput.files && els.fileInput.files[0]) {
        handleFileObject(els.fileInput.files[0]);
      }
    });
    ["dragenter", "dragover"].forEach((evtName) => {
      els.dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        els.dropZone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach((evtName) => {
      els.dropZone.addEventListener(evtName, (e) => {
        e.preventDefault();
        els.dropZone.classList.remove("drag-over");
      });
    });
    els.dropZone.addEventListener("drop", (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFileObject(file);
    });

    // URL fetch
    els.urlFetchForm.addEventListener("submit", handleUrlFetch);

    // WPM & pace controls
    function updateReadingWpm(val) {
      const clamped = Math.max(50, Math.min(1000, Number(val) || 238));
      state.readingWpm = clamped;
      els.readingWpmRange.value = String(Math.min(800, clamped));
      els.readingWpmNumber.value = String(clamped);
      els.presetBtns.forEach((b) => b.classList.toggle("active", Number(b.dataset.wpm) === clamped));
      savePreferences();
      runAnalysis();
    }

    function updateSpeakingWpm(val) {
      const clamped = Math.max(60, Math.min(300, Number(val) || 130));
      state.speakingWpm = clamped;
      els.speakingWpmRange.value = String(Math.min(240, clamped));
      els.speakingWpmNumber.value = String(clamped);
      savePreferences();
      runAnalysis();
    }

    els.presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => updateReadingWpm(btn.dataset.wpm));
    });
    els.readingWpmRange.addEventListener("input", (e) => updateReadingWpm(e.target.value));
    els.readingWpmNumber.addEventListener("change", (e) => updateReadingWpm(e.target.value));
    els.speakingWpmRange.addEventListener("input", (e) => updateSpeakingWpm(e.target.value));
    els.speakingWpmNumber.addEventListener("change", (e) => updateSpeakingWpm(e.target.value));

    els.complexityToggle.addEventListener("change", (e) => {
      state.adjustForComplexity = e.target.checked;
      savePreferences();
      runAnalysis();
    });

    els.mediaToggle.addEventListener("change", (e) => {
      state.includeMediaTime = e.target.checked;
      savePreferences();
      runAnalysis();
    });

    // Summary controls
    els.lengthBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.summaryLength = btn.dataset.length;
        els.lengthBtns.forEach((b) => b.classList.toggle("active", b === btn));
        els.customLengthRow.classList.toggle("hidden", state.summaryLength !== "custom");
        savePreferences();
        runAnalysis();
      });
    });

    els.customSentenceRange.addEventListener("input", (e) => {
      state.customSentenceCount = Number(e.target.value) || 3;
      els.customSentenceLabel.textContent = String(state.customSentenceCount);
      savePreferences();
      runAnalysis();
    });

    els.summaryFormatTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.summaryFormat = btn.dataset.summaryFormat;
        els.summaryFormatTabs.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        savePreferences();
        if (state.lastAnalysis) renderSummary(state.lastAnalysis);
      });
    });

    els.copySummaryBtn.addEventListener("click", copySummary);
    els.exportMdBtn.addEventListener("click", handleExportMarkdown);
    els.exportJsonBtn.addEventListener("click", handleExportJson);

    // History Drawer
    els.saveHistoryBtn.addEventListener("click", saveCurrentToHistory);
    els.historyToggleBtn.addEventListener("click", () => toggleHistoryDrawer(true));
    els.closeHistoryBtn.addEventListener("click", () => toggleHistoryDrawer(false));
    els.drawerBackdrop.addEventListener("click", () => toggleHistoryDrawer(false));
    els.clearHistoryBtn.addEventListener("click", () => {
      setHistory([]);
      showToast("History cleared");
    });

    // Timer
    els.timerToggleBtn.addEventListener("click", toggleTimer);
    els.timerResetBtn.addEventListener("click", resetTimer);
  }

  function init() {
    loadInitialTheme();
    loadPreferences();
    syncControlsFromState();
    bindEvents();
    renderHistory();

    // Restore draft or load default sample for an inviting first impression
    let restored = false;
    try {
      const rawDraft = localStorage.getItem(STORAGE_KEYS.draft);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        if (draft && typeof draft.text === "string" && draft.text.trim().length > 0) {
          els.docTitleInput.value = draft.title || "";
          els.sourceTextarea.value = draft.text;
          restored = true;
        }
      }
    } catch (_) {}

    if (!restored) {
      els.docTitleInput.value = SAMPLES.tech.title;
      els.sourceTextarea.value = SAMPLES.tech.text;
    }

    runAnalysis();
  }

  init();
})();

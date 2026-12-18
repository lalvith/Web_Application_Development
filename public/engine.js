(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ReadingEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STOP_WORDS = new Set([
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
    "any", "are", "aren't", "as", "at", "be", "because", "been", "before", "being",
    "below", "between", "both", "but", "by", "can", "can't", "cannot", "could",
    "couldn't", "did", "didn't", "do", "does", "doesn't", "doing", "don't", "down",
    "during", "each", "few", "for", "from", "further", "had", "hadn't", "has",
    "hasn't", "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her",
    "here", "here's", "hers", "herself", "him", "himself", "his", "how", "how's",
    "i", "i'd", "i'll", "i'm", "i've", "if", "in", "into", "is", "isn't", "it",
    "it's", "its", "itself", "just", "let's", "may", "me", "might", "more", "most",
    "mustn't", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once",
    "only", "or", "other", "ought", "our", "ours", "ourselves", "out", "over",
    "own", "same", "shan't", "she", "she'd", "she'll", "she's", "should",
    "shouldn't", "so", "some", "such", "than", "that", "that's", "the", "their",
    "theirs", "them", "themselves", "then", "there", "there's", "these", "they",
    "they'd", "they'll", "they're", "they've", "this", "those", "through", "to",
    "too", "under", "until", "up", "very", "was", "wasn't", "we", "we'd", "we'll",
    "we're", "we've", "were", "weren't", "what", "what's", "when", "when's",
    "where", "where's", "which", "while", "who", "who's", "whom", "why", "why's",
    "will", "with", "won't", "would", "wouldn't", "you", "you'd", "you'll",
    "you're", "you've", "your", "yours", "yourself", "yourselves", "also", "many",
    "much", "one", "two", "three", "however", "therefore", "thus", "although",
    "though", "since", "within", "without", "across", "among", "per", "via",
    "using", "used", "use", "make", "made", "well", "even", "still", "yet"
  ]);

  const ABBREVIATIONS = new Set([
    "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc", "fig",
    "no", "nos", "vol", "pp", "ed", "eds", "inc", "ltd", "corp", "co", "dept",
    "est", "approx", "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep",
    "sept", "oct", "nov", "dec", "mon", "tue", "wed", "thu", "fri", "sat", "sun",
    "e.g", "i.e", "u.s", "u.k", "a.m", "p.m", "ph.d", "m.d", "b.a", "m.s"
  ]);

  const CUE_PHRASES = [
    "in conclusion", "in summary", "key takeaway", "most importantly",
    "importantly", "significantly", "consequently", "as a result", "overall",
    "the findings", "results show", "research shows", "study found", "data shows",
    "crucially", "ultimately", "specifically", "notably", "primarily", "essential"
  ];

  function extractMediaMetadata(rawText) {
    const mdImages = (rawText.match(/!\[[^\]]*\]\([^)]+\)/g) || []).length;
    const htmlImages = (rawText.match(/<img\b[^>]*>/gi) || []).length;
    const codeFences = (rawText.match(/```[\s\S]*?```/g) || []).length;
    const preBlocks = (rawText.match(/<pre\b[\s\S]*?<\/pre>/gi) || []).length;
    return {
      imageCount: mdImages + htmlImages,
      codeBlockCount: codeFences + preBlocks,
    };
  }

  function extractHeadings(rawText) {
    const headings = [];
    const mdMatches = rawText.matchAll(/^#{1,6}\s+(.+)$/gm);
    for (const m of mdMatches) {
      headings.push(m[1].trim());
    }
    const htmlMatches = rawText.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi);
    for (const m of htmlMatches) {
      headings.push(m[1].replace(/<[^>]+>/g, " ").trim());
    }
    return headings.filter(Boolean);
  }

  function preprocessText(rawText) {
    if (!rawText || typeof rawText !== "string") {
      return { cleanText: "", headings: [], imageCount: 0, codeBlockCount: 0 };
    }

    const media = extractMediaMetadata(rawText);
    const headings = extractHeadings(rawText);

    let text = rawText
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n");

    // Strip HTML script/style blocks if pasted raw HTML
    text = text
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<\/?(p|div|br|li|blockquote|h[1-6]|tr|section|article)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " ");

    // Decode common HTML entities
    text = text
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");

    // Strip markdown fenced code blocks from prose reading calculation (keep placeholder awareness)
    text = text.replace(/```[\s\S]*?```/g, "\n");
    // Convert markdown images & links to readable text
    text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1");
    text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    // Strip markdown headings/quotes/emphasis markers
    text = text.replace(/^#{1,6}\s+/gm, "");
    text = text.replace(/^>\s?/gm, "");
    text = text.replace(/^[-*+]\s+/gm, "");
    text = text.replace(/(`+)([^`]+)\1/g, "$2");
    text = text.replace(/(\*\*|__)(.*?)\1/g, "$2");
    text = text.replace(/(\*|_)(.*?)\1/g, "$2");
    text = text.replace(/^[-*_]{3,}\s*$/gm, "\n");

    // Normalize whitespace while keeping paragraph breaks
    const lines = text.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim());
    const normalized = [];
    let blankCount = 0;
    for (const line of lines) {
      if (!line) {
        blankCount += 1;
        if (blankCount === 1 && normalized.length > 0) {
          normalized.push("");
        }
      } else {
        blankCount = 0;
        normalized.push(line);
      }
    }

    return {
      cleanText: normalized.join("\n").trim(),
      headings,
      imageCount: media.imageCount,
      codeBlockCount: media.codeBlockCount,
    };
  }

  function splitParagraphs(cleanText) {
    if (!cleanText) return [];
    return cleanText
      .split(/\n{2,}/)
      .map((p) => p.replace(/\n+/g, " ").replace(/\s+/g, " ").trim())
      .filter(Boolean);
  }

  function splitSentences(cleanText) {
    if (!cleanText) return [];
    const paragraphs = splitParagraphs(cleanText);
    const sentences = [];

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx];
      // Protect decimals, ellipses, and common abbreviations before splitting
      let protectedPara = para
        .replace(/\.{3,}/g, "<ELLIPSIS>")
        .replace(/(\d)\.(\d)/g, "$1<DECIMAL>$2")
        .replace(/\b(e\.g|i\.e|u\.s|u\.k|a\.m|p\.m|ph\.d|m\.d|b\.a|m\.s)\./gi, function (m) {
          return m.replace(/\./g, "<DOT>");
        });

      const tokens = protectedPara.split(/(?<=[.!?]["”’')\]]*)\s+/);
      let buffer = "";

      for (let i = 0; i < tokens.length; i++) {
        const piece = tokens[i].trim();
        if (!piece) continue;
        buffer = buffer ? buffer + " " + piece : piece;

        const restoredCheck = buffer.replace(/<DOT>/g, ".");
        const lastWordMatch = restoredCheck.match(/([A-Za-z.]+)\.\s*["”’')\]]*$/);
        const lastTokenLower = lastWordMatch ? lastWordMatch[1].toLowerCase() : "";

        const endsWithAbbrev = ABBREVIATIONS.has(lastTokenLower) || /^[A-Z]\.$/.test(lastWordMatch ? lastWordMatch[0] : "");
        const isLastToken = i === tokens.length - 1;

        if (!endsWithAbbrev || isLastToken) {
          const finalSentence = buffer
            .replace(/<ELLIPSIS>/g, "...")
            .replace(/<DECIMAL>/g, ".")
            .replace(/<DOT>/g, ".")
            .trim();
          if (finalSentence) {
            sentences.push({
              text: finalSentence,
              paragraphIndex: pIdx,
              index: sentences.length,
            });
          }
          buffer = "";
        }
      }

      if (buffer) {
        const finalSentence = buffer
          .replace(/<ELLIPSIS>/g, "...")
          .replace(/<DECIMAL>/g, ".")
          .replace(/<DOT>/g, ".")
          .trim();
        if (finalSentence) {
          sentences.push({
            text: finalSentence,
            paragraphIndex: pIdx,
            index: sentences.length,
          });
        }
      }
    }

    return sentences;
  }

  function tokenizeWords(text) {
    if (!text) return [];
    const matches = text.match(/[A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*/g);
    return matches ? matches : [];
  }

  function countSyllablesInWord(word) {
    const clean = word.toLowerCase().replace(/[^a-z]/g, "");
    if (!clean) return 0;
    if (clean.length <= 3) return 1;

    let normalized = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
    normalized = normalized.replace(/^y/, "");
    const vowelGroups = normalized.match(/[aeiouy]{1,2}/g);
    const count = vowelGroups ? vowelGroups.length : 1;
    return Math.max(1, count);
  }

  function getReadabilityInfo(wordCount, sentenceCount, syllableCount) {
    if (wordCount === 0 || sentenceCount === 0) {
      return {
        fleschEase: 0,
        gradeLevel: 0,
        label: "No Content",
        description: "Add text to evaluate readability.",
        complexityFactor: 1,
      };
    }

    const wordsPerSentence = wordCount / sentenceCount;
    const syllablesPerWord = syllableCount / wordCount;

    const rawEase = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
    const fleschEase = Math.max(0, Math.min(100, Math.round(rawEase * 10) / 10));

    const rawGrade = 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
    const gradeLevel = Math.max(0, Math.min(20, Math.round(rawGrade * 10) / 10));

    let label = "Standard";
    let description = "Clear and accessible for general readers.";
    if (fleschEase >= 80) {
      label = "Very Easy";
      description = "Conversational prose, effortless to scan.";
    } else if (fleschEase >= 65) {
      label = "Easy";
      description = "Plain language suitable for broad audiences.";
    } else if (fleschEase >= 50) {
      label = "Standard";
      description = "Balanced complexity, typical of articles and essays.";
    } else if (fleschEase >= 30) {
      label = "Challenging";
      description = "Dense vocabulary or longer sentences; slower pace.";
    } else {
      label = "Academic";
      description = "Highly technical or scholarly prose.";
    }

    // Complexity multiplier: up to +25% time for dense/academic prose
    const complexityFactor = fleschEase < 60
      ? 1 + Math.min(0.25, ((60 - fleschEase) / 60) * 0.25)
      : 1;

    return {
      fleschEase,
      gradeLevel,
      label,
      description,
      complexityFactor,
    };
  }

  function formatDuration(totalSeconds) {
    const rounded = Math.max(0, Math.round(totalSeconds));
    if (rounded === 0) return "0 sec";
    if (rounded < 60) return `${rounded} sec`;

    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const seconds = rounded % 60;

    if (hours > 0) {
      return minutes > 0 ? `${hours} hr ${minutes} min` : `${hours} hr`;
    }
    if (rounded < 180 && seconds > 0) {
      return `${minutes} min ${seconds} sec`;
    }
    const approxMin = Math.max(1, Math.round(rounded / 60));
    return `${approxMin} min`;
  }

  function computeContentTerms(text) {
    return tokenizeWords(text)
      .map((w) => w.toLowerCase().replace(/^['’\-]+|['’\-]+$/g, ""))
      .filter((w) => w.length > 1 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
  }

  function extractKeywords(cleanText, maxKeywords = 10) {
    const terms = computeContentTerms(cleanText);
    if (terms.length === 0) return [];

    const unigramFreq = new Map();
    for (const term of terms) {
      unigramFreq.set(term, (unigramFreq.get(term) || 0) + 1);
    }

    const bigramFreq = new Map();
    for (let i = 0; i < terms.length - 1; i++) {
      if (terms[i] === terms[i + 1]) continue;
      const bg = `${terms[i]} ${terms[i + 1]}`;
      bigramFreq.set(bg, (bigramFreq.get(bg) || 0) + 1);
    }

    const candidates = [];
    for (const [phrase, count] of bigramFreq.entries()) {
      if (count >= 2) {
        candidates.push({ phrase, count, score: count * 2.2, type: "phrase" });
      }
    }
    for (const [word, count] of unigramFreq.entries()) {
      candidates.push({ phrase: word, count, score: count, type: "keyword" });
    }

    candidates.sort((a, b) => b.score - a.score || b.count - a.count || a.phrase.localeCompare(b.phrase));

    const selected = [];
    const seenSubwords = new Set();
    for (const item of candidates) {
      if (selected.length >= maxKeywords) break;
      if (item.type === "phrase") {
        item.phrase.split(" ").forEach((w) => seenSubwords.add(w));
        selected.push(item);
      } else if (!seenSubwords.has(item.phrase) || item.count >= 3) {
        selected.push(item);
      }
    }
    return selected;
  }

  function cosineSimilarity(vecA, vecB) {
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (const [term, valA] of vecA.entries()) {
      magA += valA * valA;
      const valB = vecB.get(term);
      if (valB) dot += valA * valB;
    }
    for (const valB of vecB.values()) {
      magB += valB * valB;
    }
    if (magA === 0 || magB === 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }

  function summarizeSentences(sentences, options) {
    const count = sentences.length;
    if (count === 0) {
      return {
        selected: [],
        scoredSentences: [],
        tldr: "",
        paragraph: "",
        bullets: [],
      };
    }

    const titleText = (options.title || "") + " " + (options.headings || []).join(" ");
    const titleTerms = new Set(computeContentTerms(titleText));

    // Build TF and IDF across sentences
    const docFreq = new Map();
    const sentenceTermLists = sentences.map((s) => computeContentTerms(s.text));

    for (const terms of sentenceTermLists) {
      const unique = new Set(terms);
      for (const term of unique) {
        docFreq.set(term, (docFreq.get(term) || 0) + 1);
      }
    }

    const tfidfVectors = sentenceTermLists.map((terms) => {
      const vec = new Map();
      if (terms.length === 0) return vec;
      const tf = new Map();
      for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
      for (const [t, freq] of tf.entries()) {
        const idf = Math.log((count + 1) / ((docFreq.get(t) || 0) + 1)) + 1;
        vec.set(t, (freq / terms.length) * idf);
      }
      return vec;
    });

    // Similarity matrix & TextRank iterative scoring
    const simMatrix = Array.from({ length: count }, () => new Float64Array(count));
    const simRowSums = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const sim = cosineSimilarity(tfidfVectors[i], tfidfVectors[j]);
        simMatrix[i][j] = sim;
        simMatrix[j][i] = sim;
        simRowSums[i] += sim;
        simRowSums[j] += sim;
      }
    }

    let rank = new Float64Array(count).fill(1 / count);
    const damping = 0.85;
    for (let iter = 0; iter < 15; iter++) {
      const next = new Float64Array(count).fill((1 - damping) / count);
      for (let i = 0; i < count; i++) {
        for (let j = 0; j < count; j++) {
          if (i !== j && simRowSums[j] > 0) {
            next[i] += damping * (simMatrix[j][i] / simRowSums[j]) * rank[j];
          }
        }
      }
      rank = next;
    }

    const maxRank = Math.max(...rank, 1e-9);

    const rawTfidfScores = tfidfVectors.map((vec) => {
      let sum = 0;
      for (const v of vec.values()) sum += v;
      return vec.size > 0 ? sum / Math.sqrt(vec.size) : 0;
    });
    const maxTfidf = Math.max(...rawTfidfScores, 1e-9);

    const scored = sentences.map((s, idx) => {
      const words = tokenizeWords(s.text);
      const wordLen = words.length;
      const normRank = rank[idx] / maxRank;
      const normTfidf = rawTfidfScores[idx] / maxTfidf;

      // Position score: lead sentences and closing sentences carry higher thesis/summary value
      let positionScore = 0.35;
      if (idx === 0) positionScore = 1.0;
      else if (idx === count - 1 && count > 2) positionScore = 0.8;
      else if (idx / count <= 0.2) positionScore = 0.72;
      else if (idx / count >= 0.85) positionScore = 0.65;

      // Title / heading overlap
      const terms = sentenceTermLists[idx];
      let overlapScore = 0;
      if (titleTerms.size > 0 && terms.length > 0) {
        let hits = 0;
        for (const t of new Set(terms)) {
          if (titleTerms.has(t)) hits += 1;
        }
        overlapScore = Math.min(1, hits / Math.min(4, titleTerms.size));
      }

      // Cue phrases and numeric evidence
      const lower = s.text.toLowerCase();
      let cueScore = CUE_PHRASES.some((p) => lower.includes(p)) ? 0.65 : 0;
      if (/\d+%|\$\d+|\b\d{4}\b/.test(s.text)) {
        cueScore = Math.min(1, cueScore + 0.4);
      }

      // Length normalization: penalize tiny fragments (< 5 words) or overly sprawling sentences (> 55 words)
      let lengthFactor = 1.0;
      if (wordLen < 5) lengthFactor = 0.45;
      else if (wordLen < 8) lengthFactor = 0.78;
      else if (wordLen > 55) lengthFactor = 0.82;

      const combined = (
        0.44 * normRank +
        0.24 * normTfidf +
        0.16 * positionScore +
        0.10 * overlapScore +
        0.06 * cueScore
      ) * lengthFactor;

      return {
        index: s.index,
        paragraphIndex: s.paragraphIndex,
        text: s.text,
        wordCount: wordLen,
        score: Math.round(combined * 1000) / 1000,
        vector: tfidfVectors[idx],
      };
    });

    // Determine target sentence count
    let targetCount;
    const mode = options.summaryLength || "medium";
    if (mode === "custom" && Number.isFinite(options.customSentenceCount)) {
      targetCount = Math.max(1, Math.min(count, Math.round(options.customSentenceCount)));
    } else if (mode === "short") {
      targetCount = Math.min(count, Math.max(1, Math.min(3, Math.ceil(count * 0.18))));
    } else if (mode === "long") {
      targetCount = Math.min(count, Math.max(Math.min(3, count), Math.min(12, Math.ceil(count * 0.5))));
    } else {
      targetCount = Math.min(count, Math.max(Math.min(2, count), Math.min(6, Math.ceil(count * 0.3))));
    }

    // Rank candidates and pick diverse sentences
    const byRank = [...scored].sort((a, b) => b.score - a.score || a.index - b.index);
    const picked = [];
    for (const candidate of byRank) {
      if (picked.length >= targetCount) break;
      const tooSimilar = picked.some((p) => cosineSimilarity(p.vector, candidate.vector) > 0.72);
      if (!tooSimilar || byRank.length <= targetCount) {
        picked.push(candidate);
      }
    }

    // Backfill if diversity filter skipped too many
    if (picked.length < targetCount) {
      const pickedIndices = new Set(picked.map((p) => p.index));
      for (const candidate of byRank) {
        if (picked.length >= targetCount) break;
        if (!pickedIndices.has(candidate.index)) {
          picked.push(candidate);
          pickedIndices.add(candidate.index);
        }
      }
    }

    const pickedInOrder = [...picked].sort((a, b) => a.index - b.index);
    const pickedSet = new Set(pickedInOrder.map((p) => p.index));

    const scoredClean = scored.map((s) => ({
      index: s.index,
      paragraphIndex: s.paragraphIndex,
      text: s.text,
      wordCount: s.wordCount,
      score: s.score,
      selected: pickedSet.has(s.index),
    }));

    // Best single sentence for TL;DR (prefer >= 7 words if available)
    const substantive = byRank.find((s) => s.wordCount >= 7) || byRank[0];
    const tldr = substantive ? substantive.text : "";

    const bullets = pickedInOrder.map((s) => s.text);
    const paragraph = bullets.join(" ");

    return {
      selected: pickedInOrder.map((s) => ({ index: s.index, text: s.text, score: s.score })),
      scoredSentences: scoredClean,
      tldr,
      paragraph,
      bullets,
    };
  }

  function analyzeText(rawText, userOptions) {
    const opts = Object.assign(
      {
        readingWpm: 238,
        speakingWpm: 130,
        summaryLength: "medium",
        customSentenceCount: null,
        adjustForComplexity: true,
        includeMediaTime: true,
        extraImageCount: 0,
        title: "",
        now: null,
      },
      userOptions || {}
    );

    const readingWpm = Math.max(50, Math.min(1000, Number(opts.readingWpm) || 238));
    const speakingWpm = Math.max(60, Math.min(300, Number(opts.speakingWpm) || 130));

    const pre = preprocessText(rawText);
    const cleanText = pre.cleanText;
    const paragraphs = splitParagraphs(cleanText);
    const sentences = splitSentences(cleanText);
    const words = tokenizeWords(cleanText);

    const wordCount = words.length;
    const charCount = cleanText.length;
    const charNoSpaces = cleanText.replace(/\s+/g, "").length;
    const sentenceCount = sentences.length;
    const paragraphCount = paragraphs.length;

    let syllableCount = 0;
    let totalWordChars = 0;
    const uniqueWords = new Set();

    for (const w of words) {
      syllableCount += countSyllablesInWord(w);
      totalWordChars += w.length;
      uniqueWords.add(w.toLowerCase());
    }

    const avgWordsPerSentence = sentenceCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;
    const avgWordLength = wordCount > 0 ? Math.round((totalWordChars / wordCount) * 10) / 10 : 0;
    const lexicalDiversity = wordCount > 0 ? Math.round((uniqueWords.size / wordCount) * 1000) / 10 : 0;

    const readability = getReadabilityInfo(wordCount, sentenceCount, syllableCount);

    const totalImages = pre.imageCount + (Number(opts.extraImageCount) || 0);
    const codeBlocks = pre.codeBlockCount;

    const baseReadingSeconds = (wordCount / readingWpm) * 60;
    const effectiveReadingSeconds = opts.adjustForComplexity
      ? baseReadingSeconds * readability.complexityFactor
      : baseReadingSeconds;
    const mediaBonusSeconds = opts.includeMediaTime
      ? totalImages * 12 + codeBlocks * 20
      : 0;
    const totalReadingSeconds = wordCount > 0 || mediaBonusSeconds > 0
      ? effectiveReadingSeconds + mediaBonusSeconds
      : 0;

    const speakingSeconds = wordCount > 0 ? (wordCount / speakingWpm) * 60 : 0;

    const summary = summarizeSentences(sentences, {
      summaryLength: opts.summaryLength,
      customSentenceCount: opts.customSentenceCount,
      title: opts.title,
      headings: pre.headings,
    });

    const summaryWordCount = tokenizeWords(summary.paragraph).length;
    const summaryReadingSeconds = summaryWordCount > 0
      ? (summaryWordCount / readingWpm) * 60 * (opts.adjustForComplexity ? readability.complexityFactor : 1)
      : 0;

    const savedSeconds = Math.max(0, totalReadingSeconds - summaryReadingSeconds);
    const savedPercent = totalReadingSeconds > 0
      ? Math.max(0, Math.min(99, Math.round((savedSeconds / totalReadingSeconds) * 100)))
      : 0;

    const keywords = extractKeywords(cleanText, 10);

    const nowMs = opts.now instanceof Date ? opts.now.getTime() : Date.now();
    const finishDate = new Date(nowMs + Math.round(totalReadingSeconds) * 1000);

    return {
      isEmpty: wordCount === 0,
      cleanText,
      metrics: {
        wordCount,
        charCount,
        charNoSpaces,
        sentenceCount,
        paragraphCount,
        uniqueWordCount: uniqueWords.size,
        lexicalDiversity,
        avgWordsPerSentence,
        avgWordLength,
        syllableCount,
        imageCount: totalImages,
        codeBlockCount: codeBlocks,
      },
      readability,
      timing: {
        readingWpm,
        speakingWpm,
        baseReadingSeconds: Math.round(baseReadingSeconds),
        totalReadingSeconds: Math.round(totalReadingSeconds),
        readingFormatted: formatDuration(totalReadingSeconds),
        speakingSeconds: Math.round(speakingSeconds),
        speakingFormatted: formatDuration(speakingSeconds),
        mediaBonusSeconds,
        finishTimeIso: finishDate.toISOString(),
        summaryWordCount,
        summaryReadingSeconds: Math.round(summaryReadingSeconds),
        summaryReadingFormatted: formatDuration(summaryReadingSeconds),
        savedSeconds: Math.round(savedSeconds),
        savedFormatted: formatDuration(savedSeconds),
        savedPercent,
      },
      summary,
      keywords,
    };
  }

  function formatReportMarkdown(analysis, title) {
    const docTitle = (title || "").trim() || "Reading Time & Summary Report";
    const m = analysis.metrics;
    const t = analysis.timing;
    const r = analysis.readability;

    const lines = [
      `# ${docTitle}`,
      "",
      "## Reading & Timing",
      `- **Reading Time:** ${t.readingFormatted} (at ${t.readingWpm} WPM)`,
      `- **Speaking Time:** ${t.speakingFormatted} (at ${t.speakingWpm} WPM)`,
      `- **Summary Reading Time:** ${t.summaryReadingFormatted} (${t.savedPercent}% time saved)`,
      "",
      "## Text Statistics",
      `- **Words:** ${m.wordCount.toLocaleString()} | **Characters:** ${m.charCount.toLocaleString()} (${m.charNoSpaces.toLocaleString()} without spaces)`,
      `- **Sentences:** ${m.sentenceCount} | **Paragraphs:** ${m.paragraphCount}`,
      `- **Readability:** ${r.label} (Flesch Ease ${r.fleschEase}, Grade ${r.gradeLevel})`,
      `- **Lexical Diversity:** ${m.lexicalDiversity}% (${m.uniqueWordCount} unique words)`,
      "",
      "## TL;DR",
      analysis.summary.tldr || "_No summary generated._",
      "",
      "## Executive Summary",
      analysis.summary.paragraph || "_No summary generated._",
      "",
      "## Key Takeaways",
      ...(analysis.summary.bullets.length
        ? analysis.summary.bullets.map((b) => `- ${b}`)
        : ["- _No key takeaways._"]),
      "",
      "## Top Keywords",
      analysis.keywords.length
        ? analysis.keywords.map((k) => `\`${k.phrase}\` (${k.count})`).join(", ")
        : "_None_",
      "",
    ];

    return lines.join("\n");
  }

  return {
    preprocessText,
    splitParagraphs,
    splitSentences,
    tokenizeWords,
    countSyllablesInWord,
    getReadabilityInfo,
    formatDuration,
    extractKeywords,
    analyzeText,
    formatReportMarkdown,
  };
});

load("public/engine.js");

function assert(condition, message) {
  if (!condition) {
    throw new Error("Assertion failed: " + message);
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      "Assertion failed (" + message + "): expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual)
    );
  }
}

// 1. Empty input
const emptyResult = ReadingEngine.analyzeText("   \n\t  ");
assert(emptyResult.isEmpty === true, "empty text should flag isEmpty");
assertEqual(emptyResult.metrics.wordCount, 0, "empty wordCount");
assertEqual(emptyResult.timing.readingFormatted, "0 sec", "empty readingFormatted");

// 2. Abbreviation & decimal sentence segmentation
const abbrevText = "Dr. Smith visited the U.S. lab at 3.14 p.m. today. She tested e.g. two models! Did it work?";
const sentences = ReadingEngine.splitSentences(abbrevText);
assertEqual(sentences.length, 3, "should split into 3 sentences despite Dr., U.S., 3.14, p.m., e.g.");

// 3. Markdown & HTML preprocessing + media counting
const mdSample = [
  "# Release Notes",
  "",
  "![Architecture diagram](https://example.com/arch.png)",
  "",
  "Our [new parser](https://example.com) reduces **latency** by 40%.",
  "",
  "```js",
  "console.log('ignored code words');",
  "```",
  "",
  "Second paragraph with `inlineCode` and <em>HTML emphasis</em>.",
].join("\n");

const pre = ReadingEngine.preprocessText(mdSample);
assertEqual(pre.imageCount, 1, "should detect 1 markdown image");
assertEqual(pre.codeBlockCount, 1, "should detect 1 fenced code block");
assert(pre.headings.includes("Release Notes"), "should extract markdown heading");
assert(!pre.cleanText.includes("ignored code words"), "should exclude fenced code blocks from prose word count");
assert(pre.cleanText.includes("new parser"), "should preserve markdown link text");

// 4. Reading time, speaking time, and media bonus
const prose = "The quick brown fox jumps over the lazy dog. ".repeat(24); // 216 words
const at216 = ReadingEngine.analyzeText(prose, {
  readingWpm: 216,
  speakingWpm: 108,
  adjustForComplexity: false,
  includeMediaTime: false,
});
assertEqual(at216.metrics.wordCount, 216, "wordCount should be 216");
assertEqual(at216.timing.totalReadingSeconds, 60, "216 words at 216 WPM = 60s");
assertEqual(at216.timing.speakingSeconds, 120, "216 words at 108 WPM = 120s");

const withMedia = ReadingEngine.analyzeText(mdSample, {
  readingWpm: 200,
  adjustForComplexity: false,
  includeMediaTime: true,
});
assertEqual(withMedia.timing.mediaBonusSeconds, 32, "1 image (12s) + 1 code block (20s) = 32s");

// 5. Extractive summarization & narrative order
const article = [
  "Software reliability depends on disciplined observability across distributed services.",
  "Teams often collect logs without connecting them to user-facing latency metrics.",
  "Structured tracing links every frontend action to backend database queries.",
  "Importantly, research shows that unified tracing cuts incident resolution time by 45%.",
  "Small naming conventions also keep dashboards tidy for new engineers.",
  "Ultimately, investing early in observability prevents costly outages during traffic spikes.",
].join(" ");

const shortSum = ReadingEngine.analyzeText(article, { summaryLength: "short" });
const longSum = ReadingEngine.analyzeText(article, { summaryLength: "long" });
assert(shortSum.summary.selected.length >= 1 && shortSum.summary.selected.length <= 3, "short summary count");
assert(longSum.summary.selected.length >= shortSum.summary.selected.length, "long summary >= short summary");
assert(shortSum.summary.tldr.length > 15, "tldr should be populated");
assert(shortSum.timing.savedPercent > 0, "summary should save reading time");

// Verify selected sentences stay in original order
for (let i = 1; i < longSum.summary.selected.length; i++) {
  assert(
    longSum.summary.selected[i].index > longSum.summary.selected[i - 1].index,
    "selected summary sentences must maintain original order"
  );
}

// 6. Custom sentence count
const customSum = ReadingEngine.analyzeText(article, {
  summaryLength: "custom",
  customSentenceCount: 4,
});
assertEqual(customSum.summary.selected.length, 4, "custom sentence count should extract exactly 4");

// 7. Keywords & Markdown export
assert(longSum.keywords.length > 0, "should extract keywords");
const report = ReadingEngine.formatReportMarkdown(longSum, "Observability Guide");
assert(report.includes("# Observability Guide"), "report should include custom title");
assert(report.includes("## Key Takeaways"), "report should include Key Takeaways section");

print("ALL_JS_ENGINE_TESTS_PASSED");

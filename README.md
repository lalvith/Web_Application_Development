# briefly — Reading Time & Summary Tool

A standalone, zero-dependency JavaScript web application for estimating reading and speaking times, analyzing readability, highlighting key sentences, and generating extractive summaries directly in the browser.

## Features

- **100% Client-Side Input**:
  - **Paste / Write**: Live debounced analysis with built-in sample presets, clipboard paste, and optional document title weighting.
  - **Upload File**: Drag-and-drop or file picker for `.txt`, `.md`, `.html`, `.csv`, and `.json` files processed locally in the browser.
- **Calibrated Timing**:
  - Customizable Reading WPM (`50–1000` WPM) with **Slow (150)**, **Average (238)**, and **Skim (380)** presets.
  - Speaking / script duration estimator (`60–300` WPM).
  - Toggleable prose complexity adjustment and Markdown/HTML image & code-block allowances (`+12s` per image, `+20s` per code block).
  - Estimated finish clock time and a built-in Focus Reading Timer.
- **Extractive Summarization & Highlights**:
  - Hybrid TextRank + TF-IDF + position + title-overlap + cue-phrase scoring in `engine.js`.
  - **Short**, **Medium**, **Long**, and **Custom** sentence-count controls.
  - **Executive Summary** paragraph, **Key Takeaways** bullets, and **TL;DR** one-liner views.
  - Interactive **Highlights** view showing scored sentences in context, plus clickable topic/keyword filtering.
- **Readability, History & Exports**:
  - Flesch Reading Ease score, Flesch-Kincaid Grade Level, lexical diversity, and full word/character/sentence/paragraph counts.
  - Export full reports as `.md` or `.json`, copy summaries, toggle light/dark themes, and save snapshots in `localStorage` history.

## Project Structure

```text
.
├── index.html          # Main application markup
├── styles.css          # Light & dark theme styling
├── engine.js           # Standalone reading time, readability & summarization engine
├── app.js              # Browser UI controller, exports & local history
├── tests/
│   └── test_engine.js  # Unit tests for engine.js
└── README.md
```

## Running Locally

Because **briefly** is a standalone static web app with no build step or backend required, you can:

- Open `index.html` directly in any modern browser, **or**
- Serve the root directory with any static file server (or deploy directly to GitHub Pages, Netlify, or Vercel).

## Running Tests

Using macOS JavaScriptCore (`jsc`):

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/test_engine.js
```

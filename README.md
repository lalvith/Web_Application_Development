# briefly — Reading Time & Summary Tool

A local-first web application for estimating reading and speaking times, analyzing readability, highlighting key sentences, and generating extractive summaries from pasted text, uploaded files, or web article URLs.

## Features

- **Multiple Input Sources**:
  - **Paste / Write**: Live debounced analysis with sample presets, clipboard paste, and optional document title weighting.
  - **Upload File**: Drag-and-drop or file picker for `.txt`, `.md`, `.html`, `.csv`, and `.json`.
  - **Fetch URL**: Built-in Python server proxy (`/api/fetch-url`) that extracts clean article prose, title, and image count.
- **Calibrated Timing**:
  - Customizable Reading WPM (50–1000 WPM) with Slow (150), Average (238), and Skim (380) presets.
  - Speaking / script duration estimator (60–300 WPM).
  - Toggleable prose complexity adjustment and image/code-block allowances (+12s per image, +20s per code block).
  - Estimated finish clock time and built-in Focus Reading Timer.
- **Extractive Summarization & Highlights**:
  - Hybrid TextRank + TF-IDF + position + title-overlap + cue-phrase scoring.
  - **Short**, **Medium**, **Long**, and **Custom** sentence-count controls.
  - **Executive Summary** paragraph, **Key Takeaways** bullets, and **TL;DR** one-liner views.
  - Interactive **Highlights** view showing scored sentences in place, plus clickable topic/keyword filtering.
- **Readability & Exports**:
  - Flesch Reading Ease score, Flesch-Kincaid Grade Level, lexical diversity, and full text counts.
  - Export full reports as `.md` or `.json`, copy summaries, toggle light/dark themes, and save snapshots in local browser history.

## Running Locally

```bash
python3 server.py 8080
```

Then open [http://127.0.0.1:8080](http://127.0.0.1:8080).

## Running Tests

```bash
# JavaScript NLP & Reading Time Engine tests (macOS JavaScriptCore)
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc tests/test_engine.js

# Python server & HTML extractor tests
QUIET_SERVER=1 python3 -m unittest discover -s tests -v
```

#!/usr/bin/env python3
"""Local HTTP server and URL article extractor for Reading Time & Summary Tool."""

from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
import ipaddress
import json
import os
import re
import socket
import sys
import urllib.error
import urllib.request

ROOT_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = ROOT_DIR / "public"
MAX_FETCH_BYTES = 2 * 1024 * 1024  # 2 MB limit
FETCH_TIMEOUT_SEC = 10


class ArticleHTMLExtractor(HTMLParser):
    """Extract readable article title, description, and body text from HTML."""

    SKIP_TAGS = {"script", "style", "noscript", "svg", "iframe", "template"}
    CHROME_TAGS = {"nav", "header", "footer", "aside"}
    BLOCK_TAGS = {
        "p", "div", "section", "article", "main", "blockquote", "pre",
        "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr", "br", "hr",
    }
    HEADING_TAGS = {"h1", "h2", "h3", "h4", "h5", "h6"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip_depth = 0
        self.chrome_depth = 0
        self.in_title = False
        self.article_depth = 0
        self.main_depth = 0
        self.in_body = False
        self.title_parts = []
        self.description = ""
        self.article_chunks = []
        self.main_chunks = []
        self.body_chunks = []
        self.image_count_article = 0
        self.image_count_main = 0
        self.image_count_body = 0

    def handle_starttag(self, tag, attrs):
        tag = tag.lower()
        attr_map = dict(attrs)

        if tag in self.SKIP_TAGS:
            self.skip_depth += 1
            return

        if tag == "title" and not self.title_parts:
            self.in_title = True

        if tag == "meta":
            name = (attr_map.get("name") or attr_map.get("property") or "").lower()
            content = (attr_map.get("content") or "").strip()
            if name in ("description", "og:description") and content and not self.description:
                self.description = content

        if tag == "body":
            self.in_body = True
        elif tag == "article":
            self.article_depth += 1
        elif tag == "main":
            self.main_depth += 1
        elif tag in self.CHROME_TAGS:
            self.chrome_depth += 1

        if tag == "img" and self.skip_depth == 0 and self.chrome_depth == 0:
            if self.article_depth > 0:
                self.image_count_article += 1
            if self.main_depth > 0:
                self.image_count_main += 1
            if self.in_body:
                self.image_count_body += 1

        if tag in self.BLOCK_TAGS and self.skip_depth == 0 and self.chrome_depth == 0:
            sep = "\n\n" if tag in ("p", "blockquote", "pre", "article", "section") or tag in self.HEADING_TAGS else "\n"
            self._append_text(sep)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in self.SKIP_TAGS:
            if self.skip_depth > 0:
                self.skip_depth -= 1
            return

        if tag == "title":
            self.in_title = False
        elif tag == "body":
            self.in_body = False
        elif tag == "article":
            if self.article_depth > 0:
                self.article_depth -= 1
        elif tag == "main":
            if self.main_depth > 0:
                self.main_depth -= 1
        elif tag in self.CHROME_TAGS:
            if self.chrome_depth > 0:
                self.chrome_depth -= 1

        if tag in self.BLOCK_TAGS and self.skip_depth == 0 and self.chrome_depth == 0:
            sep = "\n\n" if tag in ("p", "blockquote", "pre") or tag in self.HEADING_TAGS else "\n"
            self._append_text(sep)

    def handle_data(self, data):
        if self.skip_depth > 0:
            return
        if self.in_title:
            self.title_parts.append(data)
        if self.chrome_depth > 0:
            return
        self._append_text(data)

    def _append_text(self, text):
        if self.article_depth > 0:
            self.article_chunks.append(text)
        if self.main_depth > 0:
            self.main_chunks.append(text)
        if self.in_body:
            self.body_chunks.append(text)

    @staticmethod
    def _clean_text(chunks):
        raw = "".join(chunks)
        lines = [re.sub(r"[ \t\r\f\v]+", " ", line).strip() for line in raw.split("\n")]
        cleaned_lines = []
        blank_streak = 0
        for line in lines:
            if not line:
                blank_streak += 1
                if blank_streak <= 1 and cleaned_lines:
                    cleaned_lines.append("")
            else:
                blank_streak = 0
                cleaned_lines.append(line)
        return "\n".join(cleaned_lines).strip()

    def result(self):
        article_text = self._clean_text(self.article_chunks)
        main_text = self._clean_text(self.main_chunks)
        body_text = self._clean_text(self.body_chunks)

        if len(article_text) >= 150:
            text = article_text
            images = self.image_count_article
        elif len(main_text) >= 150:
            text = main_text
            images = self.image_count_main
        else:
            text = body_text or article_text or main_text
            images = self.image_count_body

        title = re.sub(r"\s+", " ", "".join(self.title_parts)).strip()
        return {
            "title": title,
            "description": self.description,
            "text": text,
            "imageCount": images,
        }


def is_public_http_url(raw_url: str):
    """Validate that the URL uses http/https and does not target private/loopback hosts."""
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        return False, "Please enter a valid http:// or https:// URL."

    hostname = parsed.hostname
    try:
        infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror:
        return False, f"Could not resolve hostname: {hostname}"

    for info in infos:
        ip_str = info[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
            ):
                return False, "Fetching private or local network addresses is not permitted."
        except ValueError:
            continue

    return True, parsed.geturl()


def fetch_article_from_url(raw_url: str):
    """Fetch a public web page and extract readable article text."""
    ok, value = is_public_http_url(raw_url)
    if not ok:
        raise ValueError(value)

    req = urllib.request.Request(
        value,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (compatible; ReadingTimeSummaryTool/1.0; "
                "+https://localhost)"
            ),
            "Accept": "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8",
        },
    )

    with urllib.request.urlopen(req, timeout=FETCH_TIMEOUT_SEC) as resp:
        content_type = (resp.headers.get("Content-Type") or "").lower()
        charset = resp.headers.get_content_charset() or "utf-8"
        raw_bytes = resp.read(MAX_FETCH_BYTES + 1)
        if len(raw_bytes) > MAX_FETCH_BYTES:
            raw_bytes = raw_bytes[:MAX_FETCH_BYTES]

        decoded = raw_bytes.decode(charset, errors="replace")
        final_url = resp.geturl()

    if "text/plain" in content_type or "text/markdown" in content_type:
        return {
            "url": final_url,
            "title": urlparse(final_url).path.rsplit("/", 1)[-1] or urlparse(final_url).netloc,
            "description": "",
            "text": decoded.strip(),
            "imageCount": 0,
        }

    if "html" not in content_type and "xml" not in content_type and "<html" not in decoded[:500].lower():
        raise ValueError(f"Unsupported content type: {content_type or 'unknown'}")

    extractor = ArticleHTMLExtractor()
    extractor.feed(decoded)
    extractor.close()
    extracted = extractor.result()
    extracted["url"] = final_url

    if not extracted["text"]:
        raise ValueError("No readable text content could be extracted from that URL.")

    return extracted


class AppRequestHandler(SimpleHTTPRequestHandler):
    """Serve static assets from public/ and handle /api/fetch-url."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path == "/api/health":
            self._send_json(200, {"status": "ok"})
            return
        if self.path == "/" or self.path == "":
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self):
        if self.path != "/api/fetch-url":
            self._send_json(404, {"error": "Endpoint not found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"error": "Invalid Content-Length header"})
            return

        if content_length <= 0 or content_length > 16384:
            self._send_json(400, {"error": "Invalid request body size"})
            return

        body = self.rfile.read(content_length)
        try:
            payload = json.loads(body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json(400, {"error": "Request body must be valid JSON"})
            return

        target_url = (payload.get("url") or "").strip()
        if not target_url:
            self._send_json(400, {"error": "Missing 'url' field"})
            return

        try:
            article = fetch_article_from_url(target_url)
            self._send_json(200, article)
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except urllib.error.HTTPError as exc:
            self._send_json(502, {"error": f"Remote server returned HTTP {exc.code}"})
        except urllib.error.URLError as exc:
            self._send_json(502, {"error": f"Failed to fetch URL: {exc.reason}"})
        except Exception as exc:
            self._send_json(500, {"error": f"Unexpected error: {exc}"})

    def _send_json(self, status_code: int, payload: dict):
        encoded = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def log_message(self, format, *args):
        if os.environ.get("QUIET_SERVER") != "1":
            super().log_message(format, *args)


def run_server(host: str = "127.0.0.1", port: int = 8080):
    if not PUBLIC_DIR.exists():
        raise FileNotFoundError(f"Public directory not found: {PUBLIC_DIR}")
    server = ThreadingHTTPServer((host, port), AppRequestHandler)
    actual_port = server.server_address[1]
    print(f"Reading Time & Summary Tool running at http://{host}:{actual_port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8080"))
    run_server(port=port)

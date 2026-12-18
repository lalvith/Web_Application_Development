import json
import threading
import unittest
import urllib.error
import urllib.request

import server


class ServerTests(unittest.TestCase):
    def test_article_html_extractor_prefers_article_and_strips_chrome(self):
        html = """
        <!doctype html>
        <html>
          <head>
            <title>Deep Focus Habits</title>
            <meta name="description" content="Practical guide to focus.">
            <style>body { color: red; }</style>
          </head>
          <body>
            <nav><a href="/">Home</a> <a href="/about">About</a></nav>
            <article>
              <h1>Deep Focus Habits</h1>
              <p>Protected blocks of uninterrupted work dramatically increase creative output for engineers and writers alike.</p>
              <img src="/chart.png" alt="Focus chart">
              <p>Research demonstrates that switching contexts every ten minutes cuts cognitive endurance across complex tasks.</p>
            </article>
            <footer>Copyright 2026 Example</footer>
            <script>console.log("ignore me");</script>
          </body>
        </html>
        """
        extractor = server.ArticleHTMLExtractor()
        extractor.feed(html)
        extractor.close()
        res = extractor.result()

        self.assertEqual(res["title"], "Deep Focus Habits")
        self.assertEqual(res["description"], "Practical guide to focus.")
        self.assertEqual(res["imageCount"], 1)
        self.assertIn("Protected blocks of uninterrupted work", res["text"])
        self.assertNotIn("Copyright 2026 Example", res["text"])
        self.assertNotIn("ignore me", res["text"])
        self.assertNotIn("Home", res["text"])

    def test_url_validation_blocks_loopback_and_non_http(self):
        ok_local, _ = server.is_public_http_url("http://127.0.0.1:8080/secret")
        self.assertFalse(ok_local)

        ok_localhost, _ = server.is_public_http_url("http://localhost:8080")
        self.assertFalse(ok_localhost)

        ok_ftp, _ = server.is_public_http_url("ftp://example.com/file.txt")
        self.assertFalse(ok_ftp)

    def test_http_endpoints_serve_static_and_reject_bad_fetch(self):
        httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.AppRequestHandler)
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()

        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health") as resp:
                self.assertEqual(resp.status, 200)
                health = json.loads(resp.read().decode("utf-8"))
                self.assertEqual(health["status"], "ok")

            with urllib.request.urlopen(f"http://127.0.0.1:{port}/") as resp:
                self.assertEqual(resp.status, 200)
                html = resp.read().decode("utf-8")
                self.assertIn("briefly", html)

            req = urllib.request.Request(
                f"http://127.0.0.1:{port}/api/fetch-url",
                data=json.dumps({"url": "http://127.0.0.1:9999/test"}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with self.assertRaises(urllib.error.HTTPError) as ctx:
                urllib.request.urlopen(req)
            self.assertEqual(ctx.exception.code, 400)
        finally:
            httpd.shutdown()
            httpd.server_close()


if __name__ == "__main__":
    unittest.main()

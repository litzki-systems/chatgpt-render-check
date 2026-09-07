#!/usr/bin/env python3
"""Renders HTML to Markdown the way ChatGPT's retrieval pipeline does.

Parser choice (Peec AI control test, Metehan Yesilyurt, September 2026):
html2text matches several characteristic fingerprints (bullet format,
heading format, table separator) of actual ChatGPT output. Turndown,
markdownify and Trafilatura each only match 1-2 of them, so none of those
three are implemented here, not even for comparison.
"""
import sys
import html2text
from bs4 import BeautifulSoup


def strip_chrome(html):
    """A Peec AI control test observed that ChatGPT's retrieval step appears
    to strip <nav>/<header>/<footer>/<aside> before rendering; this
    reproduces that observation, it does not verify ChatGPT's internals.
    Without this step, most domains end up with pure navigation in the
    first chunk — an artifact of the simulation, not resembling the
    observed real output (same control test as above)."""
    soup = BeautifulSoup(html, 'html.parser')
    for tag in soup(['nav', 'header', 'footer', 'aside']):
        tag.decompose()
    return str(soup)


def render(html):
    h = html2text.HTML2Text()
    h.body_width = 0          # no line wrapping
    h.ignore_images = False    # keep images as ![alt](src)
    h.ignore_links = False
    h.ignore_emphasis = False
    h.skip_internal_links = False
    h.inline_links = True
    h.protect_links = True
    h.wrap_links = False
    h.unicode_snob = True
    return h.handle(strip_chrome(html))


if __name__ == '__main__':
    sys.stdout.write(render(sys.stdin.read()))

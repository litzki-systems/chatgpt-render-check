#!/usr/bin/env python3
"""Renders HTML to Markdown the way ChatGPT's retrieval pipeline does.

Parser choice (Peec AI control test, Metehan Yesilyurt, September 2026):
html2text matches several characteristic fingerprints (bullet format,
heading format, table separator) of actual ChatGPT output. Turndown,
markdownify and Trafilatura each only match 1-2 of them, so none of those
three are implemented here, not even for comparison.

Two modes are available (argv[1], default "stock"):

  stock   - plain html2text defaults, kept for comparison.
  chatgpt - applies the fingerprint adjustments from the same control
            test that are not html2text defaults: asterisk emphasis
            marks, links collapsed to bracketed citation markers
            (dropping the URL), images collapsed to "Image: <alt>",
            and form inputs/buttons replaced with bracketed
            placeholders before conversion. These are unverified
            fingerprint hypotheses, not a confirmed ChatGPT spec —
            see docs/fidelity-protocol.md.
"""
import re
import sys
import html2text
from bs4 import BeautifulSoup, NavigableString


def strip_chrome(soup):
    """A Peec AI control test observed that ChatGPT's retrieval step appears
    to strip <nav>/<header>/<footer>/<aside> before rendering; this
    reproduces that observation, it does not verify ChatGPT's internals.
    Without this step, most domains end up with pure navigation in the
    first chunk — an artifact of the simulation, not resembling the
    observed real output (same control test as above)."""
    for tag in soup(['nav', 'header', 'footer', 'aside']):
        tag.decompose()


def replace_form_controls(soup):
    """Replace form inputs/buttons with bracketed placeholders before
    conversion, so html2text (which has no native concept of a form
    control) never has a chance to silently drop them."""
    for el in soup.find_all(['input', 'textarea', 'select']):
        label = el.get('placeholder') or el.get('value') or el.get('name') or el.get('aria-label') or el.get('type') or 'input'
        el.replace_with(NavigableString(f'[Input: {label}]'))

    for el in soup.find_all('button'):
        label = el.get_text(strip=True) or el.get('value') or el.get('aria-label') or 'button'
        el.replace_with(NavigableString(f'[Button: {label}]'))

    for el in soup.find_all('input', attrs={'type': re.compile('^(submit|button)$', re.I)}):
        label = el.get('value') or el.get('aria-label') or 'button'
        el.replace_with(NavigableString(f'[Button: {label}]'))


def apply_chatgpt_fingerprint(markdown):
    """Post-process html2text's inline-link/image markdown into the
    observed ChatGPT-style citation markers. Link anchor text survives,
    the URL is dropped; images collapse to a plain description line."""
    markdown = re.sub(r'!\[(.*?)\]\([^)]*\)', lambda m: f'Image: {m.group(1)}', markdown)

    counter = {'n': 0}

    def link_marker(m):
        counter['n'] += 1
        return f'【{counter["n"]}†{m.group(1)}】'

    markdown = re.sub(r'\[(.*?)\]\([^)]*\)', link_marker, markdown)
    return markdown


def render(html, mode='stock'):
    soup = BeautifulSoup(html, 'html.parser')
    strip_chrome(soup)
    if mode == 'chatgpt':
        replace_form_controls(soup)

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
    if mode == 'chatgpt':
        h.emphasis_mark = '*'

    markdown = h.handle(str(soup))
    if mode == 'chatgpt':
        markdown = apply_chatgpt_fingerprint(markdown)
    return markdown


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else 'stock'
    sys.stdout.write(render(sys.stdin.read(), mode=mode))

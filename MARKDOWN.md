# Markdown support

Compare [Formatting.md](samples/Formatting.md) with [Formatting.pdf](samples/Formatting.pdf).

## Supported syntax

| Feature | What works |
| --- | --- |
| Structure | Heading levels 1 to 6, Setext headings, automatic and explicit heading IDs such as `{#intro}`, paragraphs, hard breaks and horizontal rules |
| Text | Bold, italic, strikethrough, backtick spans, escaped punctuation and character references |
| Inline HTML | Paired tags including `u`, `ins`, `mark`, `q`, `kbd`, `sup`, `sub`, `small` and `a`, plus `br` |
| Lists and quotes | Ordered and unordered lists, nesting, checklists and blockquotes |
| Alerts | NOTE, TIP, IMPORTANT, WARNING and CAUTION |
| Tables | Pipe tables, column alignment, escaped pipes, wrapped cells and repeated headers |
| Code | Backtick fences, tilde fences and indented blocks. Unknown languages use plain code styling. |
| Links | Inline and reference links, common autolinks, HTTP, HTTPS, email and same-document fragments |
| Images | Local PNG, JPEG and SVG, linked images, title captions and basic HTML image sizing |
| Notes | Simple footnotes such as `[^1]` with a separate `[^1]: Text` definition appear as linked endnotes. |

The table of contents starts on page 2 and continues as needed. The preview opens on the first page of the main text.

## Limits

- Links to other files or folders stay as text. Remote images are skipped. The app warns about both.
- HTML support is selective. Scripts and CSS do not run. Comments and recognized YAML front matter are omitted.
- Math supports simple scripts and selected symbols. Full TeX, diagram rendering, citations, definition lists, wiki links, emoji shortcodes and MDX have no dedicated renderer.
- Complex scripts and emoji can exceed the fonts' coverage. Missing glyphs produce a warning.
- Multi-block notes, deeply nested alerts, unusual link nesting and raw HTML can lose formatting.

## Coverage check

| Example set | Matched checks | PDFs reopened | PDFs with warnings |
| --- | ---: | ---: | ---: |
| [CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/spec.json) | 580 of 652 | 652 | 119 |
| [cmark-gfm test file](https://github.com/github/cmark-gfm/blob/master/test/spec.txt) | 603 of 672 | 672 | 120 |

The sets overlap. The audit compares whitespace-normalized text, selected element counts, styled character counts and link or image targets. It cannot certify full conformance or check every visual detail. Most differences involve HTML and links. Warnings include missing image fixtures and unavailable characters.

Download both linked files to the project root. With Node.js dependencies installed and Python 3.10 or later, run the checks below. Omit `--pdf` to skip rendering. The upstream GFM file can change.

```sh
cd "$HOME/md2pdf"
npm run build
npm test
python3 tests/audit.py --pdf spec.json spec.txt
```

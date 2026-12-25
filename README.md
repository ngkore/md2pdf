# M2P - MD to PDF

A browser-based Markdown to PDF converter that generates clean, professionally formatted documents. All files are processed locally in your browser.

## Features

- Markdown and ZIP file uploads with local image support.
- Automatic cover page, clickable table of contents and PDF bookmarks.
- ABeeZee typography with justified text and 1-inch margins.
- Syntax-highlighted code blocks and styled inline code.
- Alternating table row colors and repeating headers.
- GitHub-style alerts, task lists, footnotes and basic mathematical expressions.
- A4 and US Letter page sizes.
- Live PDF preview and download.

## Usage

1. Upload a `.md` file and its images, or a ZIP containing both.
2. Enter the document title and select the page size.
3. Review the PDF preview.
4. Select **Download PDF**.

Use relative paths for local images.

```md
![Architecture](images/architecture.png)
```

Supported image formats include PNG, JPG, JPEG and SVG.

## Examples

- [Sample ZIP](http://m2p.ngkorefoundation.org/example.zip)
- [Sample PDF](samples/Orbital-Mechanics.pdf)
- [Formatting examples](samples/Formatting.md)
- [Markdown support and limitations](MARKDOWN.md)

## Run locally

Requires Node.js 24.2 or newer and npm.

```bash
npm install
npm start
```

Open [http://127.0.0.1:4173/md2pdf/](http://127.0.0.1:4173/md2pdf/).

## Build and test

```bash
npm run build
npm test
npm run sample
```

Open `dist/md2pdf.html` for offline use.

## Deployment

The application is hosted on GitHub Pages at [m2p.ngkorefoundation.org](https://m2p.ngkorefoundation.org/). Each push to `main` triggers the [GitHub Actions workflow](.github/workflows/pages.yml).

## Privacy

M2P runs entirely in your browser. Documents and images are never uploaded to a server. Remote images are not fetched.

# Folio

Convert Markdown to a paginated, searchable PDF entirely on your device. The viewer shows the same PDF bytes you download. The sample is a short orbital mechanics lesson with a diagram, a plot, two tables and runnable code.

## Use it

Open **dist/Folio.html** in a recent desktop browser if you have the portable build. No installation or server is needed for that file. For a build from source, use Node.js 24.2 or newer and npm.

```sh
npm install
npm start
```

Open [the local app](http://127.0.0.1:4173/md2pdf/). Run `npm run build` to produce the static site in `dist/` and the self-contained `dist/Folio.html`. The development server serves the last build. Rebuild after edits.

1. Select one UTF-8 .md file and any PNG, JPG, JPEG or SVG files together. For nested folders, drop a ZIP containing the Markdown file and its images. The sample ZIP is available under **How it works**.
2. Check any missing-image warnings. Use the image row to add images after loading the document. For a duplicate basename, use a ZIP with exact paths.
3. Edit the filename-derived title and choose A4 or US Letter. Changes regenerate the PDF automatically. The title affects the cover and PDF metadata. Your original headings stay in the document.
4. The preview opens on page 3. Scroll up for the cover and contents. Click a contents entry to jump, use zoom and page controls, or switch to Markdown to inspect the source.
5. Choose **Download PDF**. The browser saves the PDF locally. Restoring the sample or reloading the page clears the current selection.

Use Markdown image titles for captions, for example `![Speed graph](images/velocity.png "Speed versus radius")`. Simple standalone HTML image tags accept quoted src, alt, width, align and title attributes. Relative paths resolve from the Markdown directory. The converter uses a unique basename as a fallback for loose uploads. External images are never requested. Uploaded Markdown is parsed as tokens and never inserted as HTML. Only explicit clicks follow links.

## PDF design

The document has a title-only cover, one contents page and the full source starting on page 3. The content box is inset 72 PDF points (1 inch) on every side. Folios sit inside the bottom margin from page 2. The renderer measures embedded TrueType advances, wraps words, justifies body text, keeps short code blocks together and repeats table headers. It creates heading bookmarks and link annotations after pagination. Contents can switch to two columns. If they cannot fit legibly, conversion reports an error instead of changing the starting page.

The repository bundles ABeeZee Regular and Italic from [Google Fonts](https://github.com/google/fonts/tree/main/ofl/abeezee) and DejaVu Sans Mono. All three are embedded in full. Bold adds a matching stroke because ABeeZee has no dedicated bold face. See the licenses under fonts/.

### Formatting

Use `*italic*`, `**bold**`, `***both***`, `~~strikethrough~~`, or surround inline code with backticks. Use `<u>underline</u>`, `<mark>highlight</mark>`, `<q>quotation</q>`, `<sup>2</sup>`, `<sub>2</sub>` and `<kbd>Enter</kbd>` for additional styles. Paired formatting tags are interpreted as text styles. Scripts and arbitrary HTML are never executed.

Start a blockquote with one of `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]`. Put the message in the following quoted lines. A blank line between marker and quoted message also works.

```md
> [!IMPORTANT]
> Keep **all units** consistent.
```

## GitHub Pages

Create an empty GitHub repository called md2pdf. Under **Settings → Pages → Build and deployment**, choose **GitHub Actions**. The workflow at `.github/workflows/pages.yml` builds and tests pull requests. Pushes to main and manual runs on main deploy the static dist directory after the tests pass. No secrets, backend, domain or absolute asset paths are required.

If using the supplied bundle, clone it from the directory containing the bundle.

```sh
git clone md2pdf.bundle md2pdf
cd md2pdf
git remote set-url origin https://github.com/chmodshubham/md2pdf.git
git push -u origin main
```

Alternatively, from the extracted source directory, initialize and push a new repository.

```sh
git init -b main
git add .
git commit -m "Build Folio Markdown to PDF converter"
git remote add origin https://github.com/chmodshubham/md2pdf.git
git push -u origin main
```

Check the Actions run, then visit `https://chmodshubham.github.io/md2pdf/`. The standalone build is also available at `Folio.html` under that URL. Keep private Markdown and images outside the repository. Files added under samples are published.

## Tests

```sh
npm run build
npm test
npm run sample
npx playwright install chromium
npm run browser
```

The sample command rewrites samples/Orbital-Mechanics.pdf with the current build fonts. Node tests use the same PDF engine and a Sharp image decoder. The browser test exercises a repository subpath and the standalone build, including ZIP upload, contents navigation, image warnings, title changes and downloading. The independent Python check uses Python 3.10+ and validates the rendered document structure, text positions, figure ratios, alternating fills, font embedding, TOC links and page numbers.

```sh
python3 -m venv /tmp/folio-check
/tmp/folio-check/bin/pip install pypdf pdfplumber
/tmp/folio-check/bin/python tests/verify_pdf.py
pdftoppm -scale-to 1200 -png samples/Orbital-Mechanics.pdf /tmp/folio-page
```

Inspect the PNGs for page transitions, caption alignment, wrapping and contrast. Use the optional PDF path argument to check a browser download of the same sample with a custom title. CI tests both the site and the portable build.

## Implementation and limits

- **src/assets.js** handles ZIP and image resolution. Use up to 500 selected entries and 64 MiB total uncompressed input. Images are decoded locally and capped at 2,600 pixels on the longest side. SVG is rasterized. Browser memory limits still apply.
- **src/parse.js** uses Marked and Prism. Highlighting includes JavaScript, TypeScript, Python, C, C++, Java, Go, Rust, Bash, JSON, YAML, SQL, CSS and markup. Other languages use plain monospace. Tabs expand to four spaces. Standalone images become figures. Heading images use their alt text.
- **src/math.js** supports basic dollar-delimited expressions such as `$E = mc^2$`, subscripts and common Greek symbols. Complex LaTeX remains text. Raw HTML is limited. For complex equations, use a local SVG.
- **src/fonts.js**, **src/text.js** and **src/pdf.js** handle font metrics, wrapping and layout with pdf-lib. Static TrueType fonts with Unicode format 4 mappings are supported. Complex script shaping, right-to-left layout and emoji are outside the current scope. Missing characters produce warnings. Very wide tables or exceptionally tall headers may need to be divided.
- **src/navigation.js** creates PDF links and hierarchical bookmarks. Use fragment links such as `[Velocity](#circular-velocity)`. Repeated headings receive suffixes -1, -2 and so on.
- **src/app.js** and **src/preview.js** manage the interface and PDF.js viewer. Fonts, the example ZIP, scripts and worker are relative local assets. A modern browser is required for PDF.js. If the viewer cannot load, generated bytes are still available for download.

Third-party notices are included in the output as notices.txt and in the portable file. Font notices are in fonts/.

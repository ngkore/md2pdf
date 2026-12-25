# md2pdf

[Open md2pdf](https://chmodshubham.github.io/md2pdf/) to convert Markdown to PDF. Your files stay in your browser.

## Usage

1. Select one `.md` file and its images, or upload a ZIP that preserves the image folders.
2. Check the title, choose A4 or US Letter, and review the preview.
3. Select **Download PDF**.

Use relative paths for local PNG, JPG, JPEG or SVG images. Remote images are not fetched.

```md
![Speed graph](images/velocity.png)
```

[Sample ZIP](https://chmodshubham.github.io/md2pdf/example.zip) · [Sample PDF](samples/Orbital-Mechanics.pdf)

[Markdown support and limitations](MARKDOWN.md)

## Run locally

Requires Git, Node.js 24.2 or newer, and npm.

```sh
cd "$HOME"
git clone https://github.com/chmodshubham/md2pdf.git
cd "$HOME/md2pdf"
npm install
npm start
```

Open [the local app](http://127.0.0.1:4173/md2pdf/). For offline use, open `dist/md2pdf.html` directly.

## GitHub Pages

In **Settings > Pages**, set **Source** to **GitHub Actions**. Each push to `main` runs the [tests and deployment workflow](.github/workflows/pages.yml).

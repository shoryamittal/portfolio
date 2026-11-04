# Shorya Mittal Portfolio

A responsive portfolio for technical writing, Generative AI, and Python automation. It contains project notes, links to existing GitHub documentation, education and communication experience, and a downloadable resume.

## What is included

- Four main projects with accessible project-note dialogs.
- Filters for documentation, Generative AI, and automation.
- Direct repository links for CPIP, SENTINEL, and the classification project.
- Three existing documentation references and two additional GitHub projects.
- Shareable project-note URLs using `?project=cpip`, `?project=sales`, `?project=medical`, or `?project=sentinel`.
- A resume PDF, email links, and LinkedIn and GitHub links.
- Responsive layouts, keyboard focus styles, a skip link, and reduced-motion support.
- A Render Blueprint and a dependency-free build check.

## Repository layout

```text
shorya-mittal-portfolio/
├── .gitattributes
├── .gitignore
├── README.md
├── package.json
├── render.yaml
├── scripts/
│   └── check.mjs
└── public/
    ├── index.html
    ├── style.css
    ├── script.js
    └── Shorya_Mittal_Resume.pdf
```

## Upload to GitHub

1. Extract the ZIP.
2. Create a GitHub repository named `portfolio`.
3. Upload the **contents** of this folder. Keep `render.yaml`, `package.json`, and `public/` at the repository root; do not upload the ZIP itself.
4. Commit the files to `main`.

If you use Git locally instead, run these commands from this folder after creating the empty repository:

```bash
git init -b main
git add .
git commit -m "Add portfolio and Render deployment configuration"
git remote add origin https://github.com/shoryamittal/portfolio.git
git push -u origin main
```

The remote URL assumes you created that exact repository in the `shoryamittal` account. Change it if you chose a different account or name.

## Deploy on Render with a Blueprint

1. Sign in to [Render](https://dashboard.render.com/).
2. Select **New → Blueprint**.
3. Connect GitHub and select the repository you uploaded.
4. Use `render.yaml` from the repository root.
5. Review the proposed static site and deploy the Blueprint.
6. After deployment succeeds, open the `onrender.com` URL shown by Render.

This is a **static site**, not a running Node web server. Node only validates the files during the build. There is no start command, backend, database, API key, or environment variable to configure.

### Manual Render configuration

If you choose **New → Static Site** instead of a Blueprint, use:

| Setting | Value |
| --- | --- |
| Repository | Your uploaded portfolio repository |
| Branch | `main` |
| Root Directory | Leave blank |
| Build Command | `npm run build` |
| Publish Directory | `public` |

The project has no npm dependencies, so there is no package installation step. A successful build prints `Portfolio checks passed. Ready to publish public/ on Render.`

Official configuration reference: [Render Blueprint YAML reference](https://render.com/docs/blueprint-spec).

## Preview locally

With Python 3 installed, run:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost:8000](http://localhost:8000/). Press Ctrl+C in the terminal to stop the server. Serve the site over HTTP rather than opening the HTML file directly; the project-link clipboard button relies on browser clipboard permissions.

To check the repository with Node.js 22:

```bash
npm run check
```

## Update content

| Change | File |
| --- | --- |
| Intro, education, project cards, documentation links, contact links | `public/index.html` |
| Project-note text, filters, share-link behavior | `public/script.js` |
| Colors, fonts, spacing, responsive layouts | `public/style.css` |
| Downloadable resume | Replace `public/Shorya_Mittal_Resume.pdf` using the same filename |
| Render settings | `render.yaml` |

Commit and push changes to the connected branch, then check the new deployment in Render. Shareable project links use the current site address automatically, so they work on the Render hostname without editing source URLs.

## Scope and content notes

- The site has no contact-form backend; its email button opens the visitor's email client.
- The page uses Google Fonts with system-font fallbacks. Project graphics are built with HTML and CSS.
- Some project details and metrics come from the supplied resume; GitHub documentation links point to existing public files. They are not an independent audit of project results.
- ChangeLoop results are labelled as modelled, and AgriNex as a demonstration using simulated data.
- The site and its project-note copy were prepared with AI assistance. Do not represent this site as an unaided writing sample where an application prohibits AI use.
- The PDF currently included is the Cohesity-targeted resume. Replace it if you want a general-purpose version.
- No source-control credentials, Sites account metadata, or deployment secrets are included.

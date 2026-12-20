# Shorya Mittal

[Live portfolio on Render](https://shorya-mittal-portfolio.onrender.com/) · [One-page résumé](https://shorya-mittal-portfolio.onrender.com/Shorya-Mittal.pdf)

The portfolio covers software engineering, data analytics and applied AI. Explore the [CinePulse comparison](https://shorya-mittal-portfolio.onrender.com/#analytics), [Sentinel incident replay](https://shorya-mittal-portfolio.onrender.com/#sentinel) and [technical documentation](https://shorya-mittal-portfolio.onrender.com/#documentation).

## Running locally

Run `npm run build` to check the static assets, project links, scripts and PDF. Then serve `public/` with a local HTTP server, for example `python3 -m http.server 8000 --directory public`. No environment variables are needed.

Render serves the public directory. The two PDF paths point to identical copies to preserve existing application links. The dashboard uses sample data in public/cinepulse/catalog.json. The incident replay uses seven recorded events, and the budget slider illustrates one rule from the lead scoring system.

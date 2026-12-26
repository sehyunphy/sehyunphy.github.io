# Sehyun Oh

[Personal website](https://sehyunphy.github.io/) for my research in quantum materials, reading notes, and photographs from everyday life. GitHub Pages builds the site with Jekyll from the root of the main branch.

## Update the profile

- Edit `_config.yml` for the portrait, motto, biography, and profile links. Edit `index.html` for the cover and page order.
- The homepage and [printable CV](https://sehyunphy.github.io/cv/) share `_includes/career.html`. Update education, research, and honors there.
- Add papers to `_data/publications.yml` in reverse chronological order. Include year, title, authors, venue, and a DOI URL. Optional fields are note and pdf.
- Upload public materials to `files/` to list them on the Files page. This repository and its history are public. Remove private information and location metadata before publishing.

## Write a blog post

Add a Markdown file under `_posts/` named `YYYY-MM-DD-short-title.md`. Use the Chicago publication date. Upload photos to `assets/blog/`. Omit image and alt for a text post, or omit the body for a photo post.

```markdown
---
layout: post
title: A walk through Hyde Park
image: /assets/blog/hyde-park.jpg
alt: Snow on a tree-lined street in Hyde Park
---

Write the first paragraph here. It also appears on the blog index.

Add more text or an inline image with ![Description](/assets/blog/another.jpg).
```

## Publish reviews

Upload a public PDF to `review-pdfs/`. The Reviews page uses its filename as the title and displays it inline. Use underscores for spaces. For Markdown notes, copy the template in `_reviews/`, change its filename, and edit the front matter and body. Use double dollar signs for display math.

## Connect the weekday digest

The separate [paper-digest repository](https://github.com/sehyunphy/paper-digest) writes English summaries to `_data/daily_papers.json`. Each day contains date, scanned, categories, and papers. Each paper has id, title, authors, url, pdf, categories, and summary. Optional tags and keywords improve grouping.

1. Create a fine-grained GitHub token limited to this website repository with Contents read and write access. Store it as the Actions secret `SITE_TOKEN` in paper-digest. Never commit it. Rotate it before expiry.
2. Keep the digest script and workflow in sync. Add this top-level block to its config.yaml while preserving the email settings.

```yaml
website:
  enabled: true
  data_file: site/_data/daily_papers.json
  keep_days: 120
  summary_language: en
```

3. Run the Daily paper digest workflow, optionally re-scoring previously seen papers. Verify the data commit and Pages deployment. Email can still work if the site token expires.

The map shows up to 180 filtered papers. Groups use tags, title patterns, or the first category. Edges connect up to two earlier entries with overlapping topics or title terms. They do not represent citations. The year falls back to the arXiv identifier or digest date.

## Search and analytics

Jekyll generates [sitemap.xml](https://sehyunphy.github.io/sitemap.xml). After verifying ownership in Google Search Console, submit the sitemap and request indexing for the homepage. Search engines determine timing and ranking.

Analytics is off by default. Register sehyunphy.github.io in a personal Umami Cloud account and set umami_website_id in _config.yml to the public website ID. Keep the dashboard private and leave sharing disabled. Check visitors, countries, and referrers in Umami.

## Design and credits

The shared layout is in _layouts/default.html. Styles are in assets/css/site.css and assets/css/profile.css. Profile icons use Font Awesome Free.

- [Campus and skyline photograph](https://commons.wikimedia.org/wiki/File:Alex_MacLean_2005_campus_with_cityscape.jpg), marked public domain on Wikimedia Commons.
- [Chicago shield](https://math.uchicago.edu/~amathew/shield2.jpg), [PME mark](https://pme.uchicago.edu/sites/default/files/2021-03/PME_Logo_600_0.jpg), and [SNU emblem](https://snu-health.kr/_app/immutable/assets/snu.DIHo2T3z.webp) identify academic affiliations. This is a personal website.

- [SASA emblem](https://github.com/hbjk0305/hbjk0305.github.io/blob/9551e34da1b1b9faf2243652008f96fb160c7f3c/assets/images/badges/sasa_logo.png) and [Purdue University logo](https://images.squarespace-cdn.com/content/v1/5db0b690c4990258f8f6d042/361ebc0a-8c7b-4879-a5a5-313a012a202c/purdue.png) identify education and internship affiliations.

## Publishing from the site

Open **Admin Access** in the footer. The public draft helper keeps text and previews in the current tab. It never asks for a password or access token. GitHub authenticates users and enforces repository permissions. Only accounts with write access can publish directly to main.

For a blog post or written review, use the copy button and paste into the GitHub editor, or download the Markdown file and follow the upload link. If attaching a blog photo, upload it first under assets/blog with the same filename. For PDF reviews and other files, use the corresponding upload link. Confirm public release with Commit changes in GitHub. Changes appear after Pages rebuilds.

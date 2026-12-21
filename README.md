# Speeds & Feeds

A static calculator that turns manufacturer speeds-and-feeds charts into the SFM, RPM, chipload or feed per rev, and IPM you type into Mastercam.

It has no server, no API key and no per-lookup cost. Everything runs in the browser.

## How it works

1. Pick mill or lathe, then enter the part number, maker, tool type and workpiece material.
2. The page looks for a chart in `charts.js`, matching on part number first and then on maker and tool type.
3. If nothing matches, enter SFM and feed from the maker's chart yourself, and the page does the math.

Formulas: RPM = SFM × 12 / (π × D), capped at the machine's max RPM; IPM = RPM × chipload × flutes (mills) or RPM × feed/rev (drills, reamers, taps, lathe). D is the workpiece diameter for turning, grooving, threading and boring.

## Adding charts

`charts.js` starts empty. The format is documented at the top of that file. Rules:

- Every value comes from the maker's published chart, and `source` links to it.
- Set `verified: false` until someone has checked the entry against the PDF. The site shows a warning badge for unchecked entries.

## Deploying

Push to `main`. In the repo, go to **Settings → Pages → Source: GitHub Actions**. The workflow in `.github/workflows/pages.yml` publishes the site.

To run it locally, open `index.html` in a browser.

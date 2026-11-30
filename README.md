# infinitytech.ca

The website of Infinity Tech Inc.: data engineering services and iOS app development (Pages & Places, Bodhi Path). Plain HTML, CSS and a little JavaScript — no build step. Served by GitHub Pages on the custom domain in `CNAME`.

- `index.html` — home: full-screen photo hero that slowly zooms and fades as you scroll, then the content slides up over it
- `apps.html` — iOS app development: Pages & Places in depth, Bodhi Path, what we can build
- `privacy.html` — the website's privacy policy
- `style.css` — all styling
- `site.js` — logo intro (once per visit; home only), header on scroll, hero zoom/fade + mouse parallax, "lights on" flicker, parallax (`data-parallax="speed"`), words lighting up, interactive pipeline (`[data-flow]`), pinned screenshot story on the apps page (`[data-story]`), cursor light on cards, reveal-on-scroll (`.reveal`, delay with `style="--d:.1s"`), enquiry form that opens the visitor's email app (`[data-enquiry]`, nothing is sent by the site), mobile menu. Honours "reduce motion".
- Clients served: the list is in `index.html` (`.client-wall`), shown as plain names (no logos) with a note that engagements were direct or through partner firms.
- `img/logo.svg`, `img/logo-on-dark.svg`, `img/logo-mark.svg`, `img/favicon.svg` — the refined logo (sources in `../infinitytech-brand`)
- `img/hero.jpg` — hero photo ("What is your story?" neon), also used blurred behind the contact section
- `img/shots/` — App Store screenshots (`pp-*` Pages & Places, `bp-*` Bodhi Path)

Font: Plus Jakarta Sans (Google Fonts). Colours: navy #070b18 / #0b1430 / #13235e, blue #1a7fd8, cyan #22b5f0, purple #7b4b9e.

When Pages & Places goes live, change its "Coming soon to the App Store" badge in `apps.html` to `<span class="badge live">On the App Store</span>` and add an App Store button (`https://apps.apple.com/app/id6832316526`).

# The sculpture's source: Blender scene and generator

Everything the home page hero is made from. Nothing in this folder is loaded by the website itself; the pages use
only the pictures in `img/` and the script `hero3d.js` that these files produce.

- `infinity_hero.py` builds the whole Blender scene from nothing and renders it (Cycles): the sculpture (the same band
  as the "One continuous loop" sculpture, from the same control points as `sculpture.js`), its glass, the studio (every
  light is a soft-edged sheet, so nothing reflects as a hard white line), the backdrop and the camera. Options are
  listed at the top of the file.
- `infinity-hero.blend` is that scene saved, to open and adjust by hand.
- `render_site_stills.sh` renders every picture the site uses: three framings (wide in two sizes, nearer 4:3, upright),
  the link-preview picture and a lossless master. About four minutes on Apple silicon.
- `hero-glass-master-2880.png` is the lossless wide still.
- `hero_build.py` writes `../hero3d.js`: the same sculpture drawn live in the visitor's browser (WebGL), from the
  Blender scene's camera, with the scene's lights at their real places, so the live picture takes over from the still
  without a jump. It takes the shape straight out of `../sculpture.js`.
- `analyze_frames.py` and `diff2.py` measure how steady a rendered frame sequence is and compare two pictures of one
  view; `encode_loop.py` turns numbered frames into video. They are how the first hero's jitter was diagnosed. The
  site does not use a rendered video.

Made with Blender 5.3 on Apple silicon (Metal).

## Remaking the pictures and the live script

```
./blender/render_site_stills.sh out
cp out/hero-glass*.webp out/og-glass.jpg img/
python3 blender/hero_build.py
```

Then give the pages a new asset version tag (`?v=`), as the main README describes.

## The glass

The scene holds three versions of the material (`--mat a | b | c`), rendered from one camera and one exposure for
comparison. The site uses **a**: a strongly blue surface with light scattering inside, so the whole body glows evenly.
**b** is clear optical sapphire lit through from behind (truer optics, but its thick parts go near black and read as
too dark on the page); **c** is b with a silver-blue coat.

The studio was lightened once: the first hero's backdrop fell to near black and the page read as too dark. The current
defaults are `--exposure 0.3 --bgfoot 2.2 --bgtop 3.2 --amb 2.5`; the first hero was `--exposure 0 --bgfoot 1 --bgtop 1 --amb 1`.
The page's own backdrop (`.hero-media` in `style.css`) is the still's backdrop colour for colour, sampled from the
render, so the two must be changed together.

## How the live version is kept true to the still

`hero_build.py` does not paint a look; it follows light. For each point of the near surface a ray is bent into the
glass, followed to the far surface (drawn first into a buffer, so its place and facing are known), tinted and dimmed
by the glass it crossed, bent out again, and ends on one of the studio's sheets or the dark of the room. Light
scattered inside makes the body glow, more where the glass is thicker. The rear strand is drawn first and is seen,
bent, through the near one where they cross. The result goes to the screen through the same view transform as the
still (AgX). The live picture was then matched to the still by measurement (mean colour and brightness percentiles
over the sculpture), not by eye alone.

Motion is one loop on one clock: a slow idle ellipse (about 5 degrees side to side and 2 up and down, once every 30
seconds) plus a turn towards the pointer (up to about 11 and 5 degrees) through a critically damped spring, held softly
clear of the headline where the screen puts the two close together. The visitor can also switch on "Turn it in 3D" and
turn it all the way round by hand (see the main README). The checking hooks on `.hero-media.hero3d` (`state`, `still`,
`advance`, `at`, `reach`, `points`, `copy`, `soft`, `crosses`, `cross`) are for tests and recordings only.

# The sculpture's source: Blender scene and generator

Everything the home page hero is made from. Nothing in this folder is loaded by the website itself; the pages use
only the pictures in `img/` and the script `hero3d.js` that these files produce.

- `infinity_hero.py` builds the whole Blender scene from nothing and renders it (Cycles): the sculpture (the same band
  as the "One continuous loop" sculpture, from the same control points as `sculpture.js`), its glass, the studio (every
  light is a soft-edged sheet, so nothing reflects as a hard white line), the backdrop and the camera. Options are
  listed at the top of the file.
- `infinity-hero.blend` is that scene saved, to open and adjust by hand.
- `hero_stills.py` makes the hero's four first-frame stills in `img/` (wide in two sizes, nearer 4:3, upright) from the
  live sculpture itself: it opens the page in headless Chrome at exactly each picture's shape, hides everything but the
  glass and the page's own backdrop, holds the sculpture at rest and saves the window as WebP. The still that loads
  first and the live glass that takes over from it are then the same material (measured: within 1 to 2 levels of 255
  over the sculpture at four screen sizes), so the hand-over cannot be seen. Serve the site first; needs a GPU.
- `render_site_stills.sh` renders the Blender (Cycles) pictures: the same three framings, the link-preview picture
  `og-glass.jpg` (still used) and a lossless master. About four minutes on Apple silicon. Until 1 December 2026 the
  hero stills were these renders; the live glass has since moved on (see "The glass"), so only `og-glass.jpg` is
  taken from here now.
- `hero-glass-master-2880.png` is the lossless wide Blender still (material a).
- `hero_build.py` writes `../hero3d.js`: the same sculpture drawn live in the visitor's browser (WebGL), from the
  Blender scene's camera, with the scene's lights at their real places, so the live picture takes over from the still
  without a jump. It takes the shape straight out of `../sculpture.js`.
- `infinity-sculpture-export.blend` is the same scene built at export detail (16 rings per control point, 64 round
  the band), the source of `infinity-sculpture.glb`; `export_glb.py` writes the GLB from it (see "The model as a file").
- `tools/` holds the Blender-run scripts used to check the hero, all run as
  `Blender -b --factory-startup -P tools/<script> -- <arguments>` (each lists its arguments at the top):
  `imgdiff.py` (mean difference between pairs of pictures, used for still against live), `matstat.py` (colour,
  saturation, brightness and pale-highlight share over the sculpture), `cmpstat.py` (a live picture measured against
  the Blender still), `rec_encode.py` (a recorded browser session to a captioned 60 fps MP4) and `rec_sbs.py` (two
  recordings of the same scripted session side by side, in step). The recordings themselves come from headless Chrome
  driven over its DevTools pipe with real mouse, touch and key input; each capture folder holds numbered JPEG frames
  and a `log.json` of their times.
- `analyze_frames.py` and `diff2.py` measure how steady a rendered frame sequence is and compare two pictures of one
  view; `encode_loop.py` turns numbered frames into video. They are how the first hero's jitter was diagnosed. The
  site does not use a rendered video.

Made with Blender 5.3 on Apple silicon (Metal).

## Remaking the pictures and the live script

```
python3 blender/hero_build.py                      # hero3d.js, with the glass numbers at the top of the script
python3 -m http.server 8790 &                      # from the site folder
python3 blender/hero_stills.py http://localhost:8790/index.html out
cp out/hero-glass*.webp img/
```

The link-preview picture still comes from Blender: `./blender/render_site_stills.sh out`, then copy `out/og-glass.jpg`.

Then give the pages a new asset version tag (`?v=`), as the main README describes.

## The glass

The scene holds three versions of the material (`--mat a | b | c`), rendered from one camera and one exposure for
comparison. The Blender stills use **a**: a strongly blue surface with light scattering inside, so the whole body glows
evenly. **b** is clear optical sapphire lit through from behind (truer optics, but its thick parts go near black and
read as too dark on the page); **c** is b with a silver-blue coat.

The live glass (`hero_build.py`) is now its own, bolder than **a** (1 December 2026, "V3"): dense optical glass
(refractive index 1.6), its blue coming from absorption by the length of glass crossed (density 18) under a light
surface tint, little internal glow (scatter 0.4), lit from behind as well as in front (the studio's back sheets on,
`back` 1), the further strand shown more clearly through the nearer one (`behind` 1.6) and a higher exposure (0.82).
Thin glass stays clear and bright, thick glass and the crossing go deep, and the outline catches the light behind it.
Because the stills are now taken from the live glass, the two cannot drift apart.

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
still (AgX). The live picture was first matched to the Blender still by measurement (mean colour and brightness
percentiles over the sculpture), not by eye alone; since 1 December 2026 the stills are taken from the live picture
instead (`hero_stills.py`).

Motion is one loop on one clock and one orientation: (idle sway + pointer turn) . (the visitor's own turn) . (the hero's
angle). The visitor turns it by dragging on the glass, with no button or mode; see the main README for the details. The
checking hooks on `.hero-media.hero3d` (`state`, `still`, `advance`, `at`, `reach`, `points`, `copy`, `soft`, `glassAt`,
`cross`) are for tests and recordings only.

## The morning over the lake (`dawn/`)

The skies and the city light of the home page's 3D story (`home/sky-*`, `home/city-*`). `dawn/make.sh` renders them all
with Cycles and writes the web files, or only those you name: `./make.sh sky-2 city-lamps`. With `SPP=4 W=512 CW=512
OUT=/tmp/try` it makes a rough try somewhere else in a few minutes.

- `sky.py` is the scene: a real atmosphere with a thin layer of clouds as a volume, lit from below by a sun that is still
  under the horizon. `pano.py` renders the strip the story looks at (100 degrees wide, from -1 to 35 degrees up),
  `sky360.py` the whole sky, as light for the city.
- `city.py` builds the city from `city.json`: the same buildings as in the page, with real facades. The file holds the
  lists `boxes`, `lamps`, `tops` and `NUM` of `home/world.js` and has to be written again if the city there changes.
- `plate.py` renders the city from the opening's view, once lit by the sky and once by its lamps. The place and the angles
  at its top are `EYE` and `VIEW` in `world.js` and belong together.
- `enc.py` turns the renders into pictures. The strengths in `make.sh` (`k=`) and `GAIN` in `world.js` belong together.

## The model as a file

`infinity-sculpture.glb` is the sculpture exported from this scene (16 rings per control point, 64 round the band:
22,528 vertices, smooth normals, the glass material as glTF can carry it), for use elsewhere. The website does not load
it: `hero3d.js` builds the same geometry from the same 22 control points in the browser, which costs no download.
To remake it from the saved scene: `Blender -b blender/infinity-sculpture-export.blend -P blender/export_glb.py --
blender/infinity-sculpture.glb` (checked on 1 December 2026: the same 812,460 bytes). To rebuild that scene after
changing the shape: `Blender -b --factory-startup -P infinity_hero.py -- --sub 16 --nr 64 --save
infinity-sculpture-export.blend`.

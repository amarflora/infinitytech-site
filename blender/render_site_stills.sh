#!/bin/zsh
# The hero's final stills: three framings (wide in two sizes, nearer 4:3, upright), the link-preview picture and a lossless master.
# usage: render_site_stills.sh [output folder]     then copy the .webp and .jpg results into the site's img/ folder
B=${0:A:h}; BL=/Applications/Blender.app/Contents/MacOS/Blender; O=${1:-$B/out}; mkdir -p $O
Q="--samples 1024 --adaptive 0.004 --steady --quality 90 --mat a"
r() { echo "$(date '+%H:%M:%S') $1"; $BL -b --factory-startup -P $B/infinity_hero.py -- --still $O/$1 ${=Q} ${=2} >/dev/null 2>&1; }
r hero-glass-1920.webp "--w 1920 --h 1200"
r hero-glass.webp "--w 2880 --h 1800"
r hero-glass-43.webp "--w 2048 --h 1536"
r hero-glass-portrait.webp "--w 1200 --h 1500 --dist 3.25 --sx 0.04 --sy -0.06"
r og-glass.jpg "--w 1200 --h 630 --dist 3.5 --sx 0 --sy 0 --quality 88"
r hero-glass-master-2880.png "--w 2880 --h 1800"
echo "$(date '+%H:%M:%S') done"; ls -la $O | awk '{print $5, $9}'

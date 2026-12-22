#!/bin/zsh
# Renders the pictures the home page's 3D story is lit with and writes them to home/ (AVIF, and WebP for older browsers;
# the "-s" ones are the middle part for phones). About 25 minutes on an M5 Pro. Needs Blender 5.3, ffmpeg with libaom and cwebp.
#   ./make.sh            everything
#   ./make.sh sky-1 ...  only these: sky-1 sky-2 sky-3 sky-4 city-light city-lamps
#   SPP=4 W=512 CW=512 OUT=/tmp/try ./make.sh   a quick, rough try somewhere else
cd ${0:a:h}; BL=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; FF=${FFMPEG:-ffmpeg}; OUT=${OUT:-../../home}; W=${W:-3072}; CW=${CW:-4096}; mkdir -p out $OUT
run(){ $BL -b --factory-startup -P "$@" 2>&1 | grep -E "RENDERED|Error|Traceback|line " ; }
# the clouds: one field for the first three moments, a calmer one for the last. el, lel: how high the sun stands for the air and for the clouds
C="sx=1500 sy=400 th=1.27 mids=70 bigs=520 soft=.1 ro=.62"; C4="sx=700 sy=1900 th=1.365 mids=80 bigs=520 soft=.12 ro=.6"
S1="el=-3.8 lel=-1.5 sun=1 col=1,.3,.24 den=.14"; S2="el=-2 lel=-1.6 sun=4 col=1,.42,.24 den=.12"; S3="el=-1.2 lel=-1.8 sun=9 col=1,.52,.28 den=.08"; S4="el=-.6 lel=-1.8 sun=18 col=1,.6,.34 den=.055"
sky(){ run pano.py -- ${=2} ${=3} spp=${SPP:-112} W=$W o=$1; file $1 sky "$4" "crop=iw/2:ih" 26 72; }
file(){ # name, kind, how strong (see enc.py; GAIN in world.js takes it back), the part for phones, quality of the AVIF and of the WebP
  run enc.py -- i=$PWD/out/$1.exr o=$PWD/out/$1.ppm m=$2 ${=3}
  $FF -v error -y -i out/$1.ppm out/$1.png; $FF -v error -y -i out/$1.ppm -vf "$4" out/$1-s.png; rm out/$1.ppm
  for x in $1 $1-s; do $FF -v error -y -i out/$x.png -c:v libaom-av1 -still-picture 1 -crf $5 -cpu-used 4 -pix_fmt yuv420p10le -color_range pc -colorspace bt709 -color_primaries bt709 -color_trc iec61966-2-1 $OUT/$x.avif; cwebp -quiet -m 6 -sharp_yuv -q $6 out/$x.png -o $OUT/$x.webp; done; }
for n in ${@:-sky-1 sky-2 sky-3 sky-4 city-light city-lamps}; do for n in ${=n}; do case $n in
  sky-1) sky $n "$C" "$S1" "k=1.6 sat=1.22 deep=.85 shade=.02,.03,.085";;
  sky-2) sky $n "$C" "$S2" "k=.65 sat=1.18 deep=.5 shade=.014,.02,.055";;
  sky-3) sky $n "$C" "$S3" "k=.27 sat=1.15 deep=.3 shade=.008,.012,.034";;
  sky-4) sky $n "$C4" "$S4" "k=.3 sat=1.2 lift=.5";;
  city-light) run sky360.py -- ${=C} ${=S1} spp=32 W=2048 o=around; run plate.py -- mode=sky w=$CW spp=${SPP:-72} sky=around o=$n; file $n city "k=8" "crop=iw*.5305:ih:iw*.3062:0" 30 66;;
  city-lamps) run plate.py -- mode=lights w=$CW spp=${SPP:-128} sky=around o=$n; file $n lamps "k=1" "crop=iw*.5305:ih:iw*.3062:0" 30 66;;
esac; done; done; ls -l $OUT/(sky|city)-*.(avif|webp) | awk '{print $5,$9}'

#!/bin/bash
# join.sh <approved v6 film> <work dir with old/ and new/> <out.mp4>
# First 125 frames: the approved film's own bytes. 126-130: its frames. 131-300: the new 3D half. Sound untouched.
set -e
SRC=$1; W=$2; OUT=$3; mkdir -p "$W/all"
for n in 126 127 128 129 130; do ln -sf "$W/old/f$n.png" "$W/all/f$n.png"; done
for f in "$W"/new/f*.png; do ln -sf "$f" "$W/all/$(basename "$f")"; done
# Each trip through video and PNG darkens the blue by 1-2 levels of 255; put them back so the joins don't show.
up() { echo "lutrgb=r=clip(val+$1\\,0\\,255):g=clip(val+$1\\,0\\,255):b=clip(val+$1\\,0\\,255)"; }
FIX="format=rgb24,split[x][y];[x]crop=720:980:0:0,$(up 2):enable='gte(n,5)'[t];[y]crop=720:300:0:980,$(up 2):enable='between(n,5,84)'[w];[t][w]vstack,$(up 1)"
ffmpeg -v error -y -i "$SRC" -map 0:v -c copy -frames:v 125 "$W/a.mp4"
ffmpeg -v error -y -framerate 30 -start_number 126 -i "$W/all/f%03d.png" -vf "$FIX" -c:v libx264 -crf 19 -pix_fmt yuv420p -r 30 "$W/b.mp4"
printf "file '%s'\nfile '%s'\n" "$W/a.mp4" "$W/b.mp4" > "$W/list.txt"
ffmpeg -v error -y -f concat -safe 0 -i "$W/list.txt" -c copy "$W/v.mp4"
ffmpeg -v error -y -i "$W/v.mp4" -i "$SRC" -map 0:v -map 1:a -c copy -movflags +faststart "$OUT"

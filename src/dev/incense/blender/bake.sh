#!/bin/zsh
# 全部重烘，约 5 分钟：zsh bake.sh <工作目录>（先跑过 python3 prepare.py <工作目录>）。花瓶挪了，桌面、墙板、窗沿上的影子都跟着变，所以整套一起烘
W=$1; O=$W/out/; Q=$W/bare/; mkdir -p $O $Q; export PYTHONDONTWRITEBYTECODE=1 OUT=$O; B=/Applications/Blender.app/Contents/MacOS/Blender
f(){ rm -f $1/raw_*.exr $1/dn_*.exr; }
$B -b --python $W/scene.py -- prep > $O/prep.log 2>&1; grep -E "Error|ATLAS|INCENSE" $O/prep.log
$B -b $O/baked.blend --python $W/catch.py -- x > $O/catch.log 2>&1
for a in incense table props near room; do n=2048; s=160; [ $a = room ] && s=96; [ $a = incense ] && { n=1024; s=512; }
  if [ $a = props ]; then $B -b $O/baked.blend --python $W/bake.py -- props 4096 24 color > $O/pc.log 2>&1; $B -b $O/baked.blend --python $W/bake.py -- props $n $s sky high low lamp > $O/$a.log 2>&1
  else $B -b $O/baked.blend --python $W/bake.py -- $a $n $s color sky high low lamp > $O/$a.log 2>&1; fi; f $O; echo $a $(date +%T) $(grep -c Error $O/$a.log); done
$B -b $O/desk.blend --python $W/bake.py -- desk 1024 256 sky high low lamp > $O/desk.log 2>&1; f $O
OUT=$Q $B -b $O/desk.blend --python $W/bare.py -- x > $Q/bare.log 2>&1; grep -E "BARE|Error" $Q/bare.log
# bare.py 按 scene.OUT 存
export OUT=$Q; for j in desk:256:1024 table:160:2048; do p=(${(s.:.)j}); $B -b $Q/bare.blend --python $W/bake.py -- $p[1] $p[3] $p[2] sky high low lamp > $Q/$p[1].log 2>&1; f $Q; done; ls $O/*.png $Q/*.png | wc -l; echo ALLDONE

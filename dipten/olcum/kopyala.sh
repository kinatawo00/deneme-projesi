#!/bin/sh
# Yarım kalmış kodu denememek için: dosyalar 20 sn durulana kadar bekler, prototip'i verilen klasöre kopyalar. kopyala.sh <klasör>
P=$(cd "$(dirname "$0")/../prototip" && pwd); n=0
while [ $n -lt 12 ] && [ -n "$(find "$P" -name '*.js' -newermt '-20 seconds' -o -name '*.html' -newermt '-20 seconds' | head -1)" ]; do sleep 5; n=$((n+1)); done
mkdir -p "$1" && rm -rf "$1/prototip" && cp -r "$P" "$1/" && ls --time-style=+%T -l "$P" | awk '{print $6}' | sort | tail -1

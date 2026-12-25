#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build/gen
if ! test -f build/gen/felucca_samples.h; then
    python3 -c 'import tools.build as b; b.generate()'
fi
${CC:-cc} -O2 -std=gnu11 -Ibuild/gen -Ifirmware/src -Itests \
    -Wno-int-to-pointer-cast -Wno-unused-function -o build/solstice-test tests/solstice.c -lm
build/solstice-test

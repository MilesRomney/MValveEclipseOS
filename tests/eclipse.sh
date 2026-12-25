#!/bin/sh
set -eu
sh tests/solstice.sh
cc -O1 -w -Ibuild/gen -Ifirmware/src -Itests tests/eclipse.c -lm -o build/eclipse-test
build/eclipse-test
cc -O1 -g -fsanitize=address -w -Ibuild/gen -Ifirmware/src -Itests tests/lcd.c -lm -o build/lcd-test
build/lcd-test >build/lcd-test.bin
node tests/lcd.cjs
node tests/dials.cjs

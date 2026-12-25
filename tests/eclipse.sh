#!/bin/sh
set -eu
sh tests/solstice.sh
cc -O1 -w -Ibuild/gen -Ifirmware/src -Itests tests/eclipse.c -lm -o build/eclipse-test
build/eclipse-test

#!/bin/bash
set -e
cd "$(dirname "$0")"
if [ ! -f bin/server ]; then ./build.sh; fi
exec ./bin/server

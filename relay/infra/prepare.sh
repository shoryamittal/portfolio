#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p infra/build/api
cp api/__init__.py api/db.py api/server.py api/handler.py infra/build/api/
cp api/requirements.txt infra/build/

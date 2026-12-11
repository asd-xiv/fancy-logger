#!/bin/sh

# NAME
#   scene.sh - Serve the browser code of this use case
#
# DESCRIPTION
#   Runs vblocks on this folder, which opens the page. Open DevTools on the
#   Console panel, then save the screenshot as scene.png next to this file.

_SCENE_DIR=$(dirname "$(realpath "$0")")
. "$_SCENE_DIR/../../.capture-terminal/lib.sh"

npx --yes @asd14/vblocks@^8 serve --prefix "$_SCENE_DIR"

#!/bin/sh

# NAME
#   scene.sh - Run the code of this use case from /tmp/app
#
# DESCRIPTION
#   Links /tmp/app to the package root, then runs code.ts through the link,
#   so the stack frames show /tmp/app, not the home folder. The short name
#   keeps each frame within 80 columns. --preserve-symlinks-main keeps the
#   link's path for code.ts. The link points to the package root, so code.ts
#   can import the package by name.

set -eu

_SCENE_DIR=$(dirname "$(realpath "$0")")
. "$_SCENE_DIR/../../.capture-terminal/lib.sh"

_LINK_DIR=/tmp/app

_delete_link() {
  rm -f -- "$_LINK_DIR"
}

ln -sfn "$(realpath "$_SCENE_DIR/../../..")" "$_LINK_DIR"
trap _delete_link EXIT

node --preserve-symlinks-main "$_LINK_DIR/docs/media/07.log-an-error/code.ts"

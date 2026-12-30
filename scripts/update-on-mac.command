#!/bin/bash
# Run on the Mac from this repository. Never discards local changes.
set -euo pipefail
repo_dir="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$repo_dir"
if [ "$(git rev-parse --show-toplevel)" != "$repo_dir" ]; then
  echo "Stopped: run this script from the Parently repository."
  exit 1
fi
if [ "$(git symbolic-ref --quiet --short HEAD || true)" != "main" ]; then
  echo "Stopped: switch to main after saving your current work."
  exit 1
fi
if [ -n "$(git status --porcelain --untracked-files=all)" ]; then
  echo "Stopped: save and commit or move your local changes before updating."
  exit 1
fi
case "$(git remote get-url origin)" in
  https://github.com/alainbad/parently-your-family-hub|https://github.com/alainbad/parently-your-family-hub.git|git@github.com:alainbad/parently-your-family-hub.git) ;;
  *) echo "Stopped: origin does not match the Parently GitHub repository."; exit 1 ;;
esac
git fetch origin refs/heads/main
target="$(git rev-parse FETCH_HEAD)"
if ! git merge-base --is-ancestor HEAD "$target"; then
  echo "Stopped: local main has commits that need review before updating."
  exit 1
fi
if ! git merge --ff-only --no-overwrite-ignore "$target"; then
  echo "Stopped: the update could not be applied without replacing local files."
  exit 1
fi
echo "Parently source is up to date. Follow the iOS build instructions before archiving."

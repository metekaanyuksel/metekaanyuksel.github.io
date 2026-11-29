#!/bin/bash
# Render the Quarto posts, then commit and push everything EXCEPT drafts.
#
# Usage: ./render-website.sh "your commit message"
#
# A post is a draft if its title contains "draft" (any capitalization), e.g.
#   title: "DRAFT: A note on ..."
# in the .qmd (or in the _posts/*.md front matter for posts without a .qmd).
# All of a draft's files are left out of the commit: its .qmd, rendered post, cover
# image, figures, and the copies Jekyll builds into _site/. They stay on disk, so the
# draft still shows up in your local preview. Remove "draft" from the title to publish.

set -e
cd "$(dirname "$0")"

if [ -z "$1" ]; then
  echo "Error: Commit message required."
  echo "Usage: ./render-website.sh \"Your commit message\""
  exit 1
fi

bash render-qmds.sh

# ── Find drafts ─────────────────────────────────────────────────────────────
title_of() {   # print the title: field from a file's YAML front matter
  awk '/^---/{c++; if (c == 2) exit; next} c == 1 && /^title:/ {sub(/^title:[ ]*/, ""); print; exit}' "$1"
}

drafts=()
for f in qmd/*.qmd _posts/*.md; do
  [ -f "$f" ] || continue
  if title_of "$f" | grep -qi 'draft'; then
    name=$(basename "$f"); name="${name%.*}"          # e.g. 2026-11-29-A-note-on-...
    drafts+=("$name")
  fi
done

# Every file belonging to a draft has the post's name in its path, either as is
# (post, .qmd, cover image, _site page) or with special characters turned into "-"
# by Quarto (figures). Match on the name without its date so cover images count too.
patterns=()
for name in ${drafts[@]+"${drafts[@]}"}; do
  bare="${name#[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]-}"
  patterns+=("$bare")
  patterns+=("$(printf '%s' "$bare" | sed 's/[^A-Za-z0-9_-]/-/g')")
done

# ── Stage everything, then take the drafts back out ─────────────────────────
git add -A

if [ ${#patterns[@]} -gt 0 ]; then
  echo "Leaving drafts out of this commit:"
  git diff --cached --name-only -z | while IFS= read -r -d '' path; do
    for p in "${patterns[@]}"; do
      case "$path" in
        *"$p"*) echo "  - $path"; git reset -q -- "$path"; break ;;
      esac
    done
  done
fi

if git diff --cached --quiet; then
  echo "Nothing to commit."
  exit 0
fi

git commit -m "$1"
git push

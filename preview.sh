#!/bin/bash
# Quick local preview: re-render ONLY the .qmd posts that changed, then serve the site.
#
# Usage: ./preview.sh          (open http://localhost:4000, Ctrl-C to stop)
#        ./preview.sh --all    (force re-render of every .qmd first)
#
# A .qmd is re-rendered when it is newer than its _posts/*.md output (or has none yet).
# Jekyll runs with --livereload, so edits to pages/css/js/_posts show up on save.
# After editing a .qmd while the server runs, re-render just that one in another tab:
#   (cd qmd && quarto render "2026-...qmd")

set -e
cd "$(dirname "$0")"

changed=()
for f in qmd/*.qmd; do
  name=$(basename "$f")
  out="_posts/${name%.qmd}.md"
  if [ "$1" = "--all" ] || [ ! -f "$out" ] || [ "$f" -nt "$out" ]; then
    changed+=("$name")
  fi
done

if [ ${#changed[@]} -gt 0 ]; then
  echo "Rendering ${#changed[@]} changed post(s):"
  (
    cd qmd
    for name in "${changed[@]}"; do
      echo "  • $name"
      quarto render "$name" --quiet
    done
    # Clean up intermediates Quarto leaves in qmd/
    find . -maxdepth 1 -name "*.md" -delete
    find . -maxdepth 1 -type d -name "*_files" -exec rm -rf {} + 2>/dev/null || true
  )
else
  echo "No .qmd changes, skipping Quarto."
fi

exec bundle exec jekyll serve --livereload

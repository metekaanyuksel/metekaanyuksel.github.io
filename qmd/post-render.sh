#!/bin/bash
# Quarto post-render hook — runs automatically after `quarto render`.
# For each rendered markdown file it:
#   1. Copies generated figures to assets/posts/
#   2. Fixes figure paths in the rendered markdown to /assets/posts/xxx.png
#   3. Writes a ready-to-serve _posts/ file with Jekyll frontmatter

set -e

REPO="$(cd "$(dirname "$0")/.." && pwd)"
ASSETS="$REPO/assets/posts"
mkdir -p "$ASSETS"

# Read a field from a YAML frontmatter block in a file.
get_field() {
  local field="$1" file="$2"
  awk '/^---/{c++; if(c==2) exit; next} c==1{print}' "$file" \
    | grep -m1 "^${field}:" \
    | sed "s/^${field}: *//; s/^['\"]//; s/['\"]$//"
}

while IFS= read -r md_file; do
  [ -z "$md_file" ] && continue

  base="${md_file%.md}"
  base="${base%.markdown_strict}"
  slug=$(basename "$base")
  qmd_file="${base}.qmd"

  # Skip entries that have no corresponding .qmd (e.g. Quarto intermediates)
  [ ! -f "$qmd_file" ] && continue

  # ── Metadata ──────────────────────────────────────────────────────────────
  date=$(echo "$slug" | grep -oE '^[0-9]{4}-[0-9]{2}-[0-9]{2}' || true)
  title=$(get_field "title" "$qmd_file")
  cover=$(get_field "cover" "$qmd_file")
  categories=$(get_field "categories" "$qmd_file")
  author=$(get_field "author" "$qmd_file")
  cover_opacity=$(get_field "cover_opacity" "$qmd_file")

  [ -z "$categories" ] && categories="musings"
  [ -z "$author" ]     && author="Mete Yuksel"

  # Preserve cover from existing _posts/ file if not set in QMD
  posts_file="$REPO/_posts/${slug}.md"
  if [ -z "$cover" ] && [ -f "$posts_file" ]; then
    cover=$(get_field "cover" "$posts_file")
  fi

  # ── Figures ───────────────────────────────────────────────────────────────
  # Quarto sanitizes special chars in filenames (e.g. & -> -), so the figures
  # directory may not share the exact same name as the output .md file.
  # Search by date prefix to find the right _files directory robustly.
  files_dir=$(find . -maxdepth 1 -type d -name "${date}*_files" 2>/dev/null | head -1)

  if [ -n "$files_dir" ]; then
    files_base=$(basename "$files_dir")
    # Prefix every figure with the post's (Quarto-sanitized) name, so figures from
    # different posts (all called unnamed-chunk-*.png by knitr) never overwrite each other.
    fig_prefix="${files_base%_files}"
    fig_prefix="${fig_prefix%.markdown_strict}"
    find "$files_dir" -type f | while IFS= read -r fig; do
      cp "$fig" "$ASSETS/${fig_prefix}-$(basename "$fig")"
    done
    # Escape dots in the directory name for sed
    files_base_esc=$(printf '%s' "$files_base" | sed 's/\./\\./g')
    # Fix markdown-style image links: ![](dir/subdir/fig.png)
    # Fix HTML img src attributes: src="dir/subdir/fig.png"
    sed -i.bak -E \
      -e "s|\]\(${files_base_esc}/[^/]+/([^)]+)\)|\](/assets/posts/${fig_prefix}-\1)|g" \
      -e "s|src=\"${files_base_esc}/[^/]+/([^\"]+)\"|src=\"/assets/posts/${fig_prefix}-\1\"|g" \
      "$md_file"
    rm -f "${md_file}.bak"
  fi

  # ── Body (strip Quarto frontmatter and duplicate H1 title) ──────────────────
  # Quarto (standalone mode) adds an H1 heading from the title field, but the
  # Jekyll post layout already renders page.title as an <h1>, so we drop it.
  body=$(awk '
    NR==1 && /^---/ { in_fm=1; next }
    in_fm && /^---/ { in_fm=0; next }
    !in_fm          { print }
  ' "$md_file" | awk '
    !checked {
      if (/^[[:space:]]*$/) next
      if (/^# /)            { checked=1; skip_blank=1; next }
      checked=1
    }
    skip_blank && /^[[:space:]]*$/ { next }
    { skip_blank=0; print }
  ')

  # ── Write _posts/ file ────────────────────────────────────────────────────
  {
    printf -- "---\n"
    printf    "layout: post\n"
    printf    'title:  "%s"\n' "$title"
    [ -n "$date" ]       && printf "date:   %s\n" "$date"
    printf    "author: %s\n"       "$author"
    printf    "categories: %s\n"   "$categories"
    [ -n "$cover" ]      && printf 'cover:  "%s"\n' "$cover"
    [ -n "$cover_opacity" ] && printf "cover_opacity: %s\n" "$cover_opacity"
    printf -- "---\n\n"
    printf    "%s\n" "$body"
  } > "$posts_file"

  echo "  → wrote $posts_file"
done <<< "$QUARTO_PROJECT_OUTPUT_FILES"

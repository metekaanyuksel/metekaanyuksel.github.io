#!/bin/bash
# Render all QMD posts to _posts/ with correct Jekyll frontmatter and figure paths.
# The post-render hook in qmd/_quarto.yml handles everything automatically.
set -e

quarto render qmd/

# Clean up rendered intermediates that Quarto leaves in qmd/
find qmd -maxdepth 1 -name "*.md" -delete
find qmd -maxdepth 1 -type d -name "*_files" -exec rm -rf {} + 2>/dev/null || true

echo "All posts rendered."

#!/usr/bin/env bash
set -euo pipefail

STE_KIT_REPO="${STE_KIT_REPO:-mdlamar/ASD-STE100}"

if [[ -z "${BASH_SOURCE[0]:-}" ]]; then
    CACHE_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/asd-ste100"
    if [[ ! -d "$CACHE_DIR/.git" ]]; then
        git clone -q --depth 1 "https://github.com/$STE_KIT_REPO.git" "$CACHE_DIR"
    else
        git -C "$CACHE_DIR" pull -q --ff-only
    fi
    exec "$CACHE_DIR/install.sh" "$@"
fi

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_NAME="ste-writing"
SKILL_SRC="$REPO_DIR/skill/$SKILL_NAME/SKILL.md"
LINT_SRC="$REPO_DIR/scripts/ste-lint.py"
PLUGIN_SRC="$REPO_DIR/plugins/ste-relay.ts"

CONFIG_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/opencode"
SKILL_DEST_DIR="$CONFIG_DIR/skill/$SKILL_NAME"
SKILL_DEST="$SKILL_DEST_DIR/SKILL.md"
PLUGIN_DEST_DIR="$CONFIG_DIR/plugins"
PLUGIN_DEST="$PLUGIN_DEST_DIR/ste-relay.ts"
BIN_DIR="${HOME}/.local/bin"
LINT_DEST="$BIN_DIR/ste-lint"

MODE="link"

usage() {
    cat <<'EOF'
Install the ASD-STE100 anti-slop kit for opencode.

Usage:
  ./install.sh                install (symlink) the skill + linter globally
  ./install.sh --copy         install by copying instead of symlinking
  ./install.sh --uninstall    remove the skill and linter from this machine
  ./install.sh --help         show this help

Installs:
  ~/.config/opencode/skill/ste-writing/SKILL.md   (global opencode skill)
  ~/.local/bin/ste-lint                            (linter, on PATH)
  ~/.config/opencode/plugins/ste-relay.ts          (subagent relay plugin)

The skill is on-demand: it triggers when you ask for writing that does not
sound like AI. When it is active, the relay plugin carries STE down to every
subagent. After installing, quit and restart opencode.
EOF
}

case "${1:-}" in
    --help|-h) usage; exit 0 ;;
    --copy)    MODE="copy" ;;
    --uninstall|-u)
        rm -f "$SKILL_DEST"
        rmdir "$SKILL_DEST_DIR" 2>/dev/null || true
        rm -f "$LINT_DEST"
        rm -f "$PLUGIN_DEST"
        echo "Removed $SKILL_DEST"
        echo "Removed $LINT_DEST"
        echo "Removed $PLUGIN_DEST"
        echo "Restart opencode to unload the skill."
        exit 0
        ;;
esac

if [[ ! -f "$SKILL_SRC" || ! -f "$LINT_SRC" || ! -f "$PLUGIN_SRC" ]]; then
    echo "error: source files not found in $REPO_DIR" >&2
    exit 1
fi

mkdir -p "$SKILL_DEST_DIR" "$BIN_DIR" "$PLUGIN_DEST_DIR"

if [[ "$MODE" == "link" ]]; then
    ln -sfn "$SKILL_SRC" "$SKILL_DEST"
    ln -sfn "$LINT_SRC" "$LINT_DEST"
    ln -sfn "$PLUGIN_SRC" "$PLUGIN_DEST"
    echo "Linked:"
else
    cp "$SKILL_SRC" "$SKILL_DEST"
    cp "$LINT_SRC" "$LINT_DEST"
    chmod +x "$LINT_DEST"
    cp "$PLUGIN_SRC" "$PLUGIN_DEST"
    echo "Copied:"
fi

echo "  $SKILL_SRC  ->  $SKILL_DEST"
echo "  $LINT_SRC   ->  $LINT_DEST"
echo "  $PLUGIN_SRC  ->  $PLUGIN_DEST"
echo
echo "Done. Restart opencode, then ask something like:"
echo "  \"Rewrite this README so it does not sound like AI\""
echo
if [[ "$MODE" == "link" ]]; then
    echo "Note: symlinked, so a 'git pull' in $REPO_DIR updates the install."
fi

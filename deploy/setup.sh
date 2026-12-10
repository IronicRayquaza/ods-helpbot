#!/usr/bin/env bash
# ODS Help Bot: one-shot setup for an Ubuntu server (22.04 or 24.04, ARM64 or x86-64).
#
# Installs, into /opt/ods-helpbot:
#   - Node.js 22 (pinned, checksum verified)
#   - llama.cpp's llama-server b9014 (pinned, checksum verified)
#   - Qwen3.5-4B Q4_K_M, the same GGUF ODS uses (pinned, checksum verified)
#   - this repo, in app/
# and runs two systemd services that start at boot and restart on failure:
#   ods-helpbot-llama  the model, on 127.0.0.1:8080 only
#   ods-helpbot        the bot
#
# Run as root:  sudo bash setup.sh
# Run it again at any time to update the bot to the latest commit and restart it.
set -euo pipefail

ROOT=/opt/ods-helpbot
ENV_FILE=/etc/ods-helpbot.env
REPO=https://github.com/IronicRayquaza/ods-helpbot.git
SVC_USER=helpbot

NODE_VERSION=22.23.1
LLAMA_TAG=b9014
MODEL_FILE=Qwen3.5-4B-Q4_K_M.gguf
MODEL_URL=https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf
MODEL_SHA=00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4
MODEL_SIZE=2740937888

die() { echo "ERROR: $*" >&2; exit 1; }
say() { echo; echo "==> $*"; }

[ "$(id -u)" -eq 0 ] || die "run as root: sudo bash setup.sh"

case "$(uname -m)" in
  aarch64)
    NODE_ARCH=arm64
    NODE_SHA=0294e8b915ab75f92c7513d2fcb830ae06e10684e6c603e99a87dbf8835389c1
    LLAMA_ASSET=llama-${LLAMA_TAG}-bin-ubuntu-arm64.tar.gz
    LLAMA_SHA=871275b82a6a767724f39adb16dca327c716ba27e7ec97dc3c39cd9251ef872c
    ;;
  x86_64)
    NODE_ARCH=x64
    NODE_SHA=9749e988f437343b7fa832c69ded82a312e41a03116d766797ac14f6f9eee578
    LLAMA_ASSET=llama-${LLAMA_TAG}-bin-ubuntu-x64.tar.gz
    LLAMA_SHA=a413f4044aa247977e9b604cd9b2fe1b834769c9cfc1be586055afec448c364a
    ;;
  *) die "unsupported CPU architecture: $(uname -m)" ;;
esac

# check_sha FILE EXPECTED: exit with an error when the file's SHA-256 differs.
check_sha() {
  local got
  got=$(sha256sum "$1" | cut -d' ' -f1)
  [ "$got" = "$2" ] || die "checksum mismatch for $1 (got $got, expected $2)"
}

say "Installing packages"
apt-get update -q
apt-get install -y -q curl ca-certificates git xz-utils libgomp1

say "Creating user and folders"
id -u "$SVC_USER" >/dev/null 2>&1 || useradd --system --home-dir "$ROOT" --shell /usr/sbin/nologin "$SVC_USER"
mkdir -p "$ROOT/downloads" "$ROOT/models"

say "Node.js $NODE_VERSION ($NODE_ARCH)"
if [ ! -x "$ROOT/node/bin/node" ] || [ "$("$ROOT/node/bin/node" -v)" != "v$NODE_VERSION" ]; then
  tarball="$ROOT/downloads/node-v$NODE_VERSION-linux-$NODE_ARCH.tar.xz"
  curl -fL --retry 3 -o "$tarball" "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-linux-$NODE_ARCH.tar.xz"
  check_sha "$tarball" "$NODE_SHA"
  rm -rf "$ROOT/node" && mkdir -p "$ROOT/node"
  tar -xJf "$tarball" -C "$ROOT/node" --strip-components=1
fi
"$ROOT/node/bin/node" -v

say "llama.cpp $LLAMA_TAG"
if [ ! -x "$ROOT/llama/llama-server" ]; then
  tarball="$ROOT/downloads/$LLAMA_ASSET"
  curl -fL --retry 3 -o "$tarball" "https://github.com/ggml-org/llama.cpp/releases/download/$LLAMA_TAG/$LLAMA_ASSET"
  check_sha "$tarball" "$LLAMA_SHA"
  rm -rf "$ROOT/llama" && mkdir -p "$ROOT/llama"
  tar -xzf "$tarball" -C "$ROOT/llama" --strip-components=1
fi
LD_LIBRARY_PATH="$ROOT/llama" "$ROOT/llama/llama-server" --version

say "Model $MODEL_FILE (2.7 GB; resumes if interrupted)"
model="$ROOT/models/$MODEL_FILE"
if [ ! -f "$model.ok" ]; then
  if [ ! -f "$model" ] || [ "$(stat -c %s "$model")" != "$MODEL_SIZE" ]; then
    curl -fL --retry 5 -C - -o "$model" "$MODEL_URL"
  fi
  check_sha "$model" "$MODEL_SHA"
  touch "$model.ok"
fi

say "Bot code"
if [ -d "$ROOT/app/.git" ]; then
  # The repo belongs to the service user; tell git that root may update it.
  git -c safe.directory="$ROOT/app" -C "$ROOT/app" pull --ff-only
else
  git clone --depth 1 "$REPO" "$ROOT/app"
fi
(cd "$ROOT/app" && "$ROOT/node/bin/node" --test >/dev/null) || die "the bot's tests failed; not starting it"
echo "tests pass"

say "Settings file $ENV_FILE"
if [ ! -f "$ENV_FILE" ]; then
  sed -e 's#^MODEL_KEY_FILE=.*#MODEL_KEY_FILE=#' -e 's#^WAIT_MINUTES=.*#WAIT_MINUTES=10#' "$ROOT/app/.env.example" > "$ENV_FILE"
  echo "created from .env.example; fill in DISCORD_TOKEN, WATCH_CHANNELS and MOD_ROLES"
fi
chown root:"$SVC_USER" "$ENV_FILE"
chmod 640 "$ENV_FILE"
chown -R "$SVC_USER":"$SVC_USER" "$ROOT"

say "systemd services"
cat > /etc/systemd/system/ods-helpbot-llama.service <<EOF
[Unit]
Description=ODS Help Bot model (llama-server, Qwen3.5-4B)
After=network.target

[Service]
User=$SVC_USER
Environment=LD_LIBRARY_PATH=$ROOT/llama
ExecStart=$ROOT/llama/llama-server -m $model --host 127.0.0.1 --port 8080 -c 4096 -np 1 --reasoning off
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/systemd/system/ods-helpbot.service <<EOF
[Unit]
Description=ODS Help Bot (Discord)
After=network-online.target ods-helpbot-llama.service
Wants=network-online.target ods-helpbot-llama.service

[Service]
User=$SVC_USER
WorkingDirectory=$ROOT/app
ExecStart=$ROOT/node/bin/node $ROOT/app/bot.js $ENV_FILE
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable ods-helpbot-llama.service ods-helpbot.service
systemctl restart ods-helpbot-llama.service

say "Waiting for the model to load"
for _ in $(seq 1 60); do
  if curl -fs http://127.0.0.1:8080/health >/dev/null; then break; fi
  sleep 2
done
curl -fs http://127.0.0.1:8080/health >/dev/null || die "llama-server did not become healthy; see: journalctl -u ods-helpbot-llama -n 50"
echo "model ready"

if grep -q '^DISCORD_TOKEN=paste-the-bot-token-here' "$ENV_FILE"; then
  echo
  echo "Almost done. Put your settings in $ENV_FILE:"
  echo "  sudo nano $ENV_FILE"
  echo "then start the bot:"
  echo "  sudo systemctl restart ods-helpbot"
  echo "  journalctl -u ods-helpbot -f"
  exit 0
fi

systemctl restart ods-helpbot.service
echo
echo "Bot started. Follow its log with: journalctl -u ods-helpbot -f"

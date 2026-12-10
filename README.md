# ODS Help Bot

A Discord bot for the [ODS](https://github.com/Osmantic/ODS) server that steps in when someone asks for help and no person has answered yet. It points them to the right channel, gives a short answer written from the ODS docs, and links the exact doc section. A local **Qwen3.5-4B** model, running in ODS, only decides *which* topic a message is about. **Every word the bot posts comes from `answers.json`**, so it never invents commands or advice.

Made for the ODS Weekly Dev Jam. Built inside **ODS Portal**, with all the bot code written by **Qwen3.5-4B** running locally on a laptop.

## What it does

- **Waits for people first.** A question in a watched channel starts a timer (`WAIT_MINUTES`, 10 by default). If a mod posts, someone replies to or mentions the asker, or the asker says "nvm", "fixed" or "works now", the bot stays out of it.
- **Answers known problems.** When the timer runs out, it replies to the question with the topic's answer, *"Start a support thread in #channel…"*, a link to the exact section of the ODS docs, and *"A mod will follow up when one is around."*
- **Doesn't guess.** If no topic fits, or the model is not sure (confidence below 0.85), it gives the safe reply instead: *"Please open a support thread related to this. A mod will follow up when one is around."* plus a [How to ODS](https://ironicrayquaza.github.io/how-to-ods/) search for the error line in the message. The question is also written to `unanswered.log`, a to-do list of answers to add.
- **Welcomes new members.** When Discord posts its "joined the server" message, the bot waits the same time and, if nobody has said hello, replies with the welcome text: which channel is for what, the repo link and the first step.
- **Stays quiet otherwise.** Greetings, thanks and chit-chat get no reply. It never pings anyone, never answers bots or mods, and answers a person at most once per `COOLDOWN_MINUTES`.
- **Mod commands:** `!helpbot off`, `!helpbot on`, `!helpbot status` (mod roles only).
- **Keeps running.** It reconnects when Discord drops the connection or stops answering heartbeats. If the model is down, it falls back to keyword matching and stays quiet when no keyword matches.

## How a message is handled

1. **Filter:** only watched channels, not bots or mods, at least 15 characters, not a reply or mention (those are conversations), not on cooldown, bot not paused.
2. **Classify:** the message and the topic list go to the local model with a JSON schema that only allows a topic id, `chatter` or `none`, at temperature 0. The bot reads the model's own confidence in the id it picked.
3. **Wait:** anything that is not `chatter` waits for a human answer.
4. **Reply:** the pre-written answer, or the safe reply.

## Setup

You need Node.js 22 or newer (no npm packages) and an OpenAI-compatible model server that supports `response_format` JSON schemas and `logprobs`, such as llama.cpp's `llama-server`. ODS Desktop already runs one on `127.0.0.1:8080`.

1. **Discord:** at discord.com/developers/applications create an application, open **Bot**, click **Reset Token**, turn on **Message Content Intent**, and turn off **Public Bot** (set **Installation → Install Link** to *None* first). Invite it with `https://discord.com/oauth2/authorize?client_id=<APP_ID>&scope=bot&permissions=68608` (View Channels, Send Messages, Read Message History). The avatar is in [`assets/`](assets/).
2. **Settings:** copy [`.env.example`](.env.example) to a file **outside this folder** and fill it in. Turn on Developer Mode in Discord to copy channel and role ids. Put the channel that receives Discord's join messages in `WATCH_CHANNELS`, and every staff role in `MOD_ROLES`. The bot can also read the same names from environment variables when no file is given (`MODEL_KEY` instead of `MODEL_KEY_FILE`).
3. **Answers:** edit [`answers.json`](answers.json). Each topic has an `id`, an `about` line (what the model reads, so describe the problem), `keywords` (fallback when the model is down; use specific phrases), the `answer`, a `link` relative to `DOCS_URL`, and an optional `channel` id for the support thread. A topic with the id `welcome` is used for new members. The channel ids in the file are from the test server.

## Run it

```
node bot.js C:\path\to\your.env
```

It prints `connected as …, watching N channel(s), M topics` and then one line per decision (`message … is port-in-use (model)`, `… is none (model-unsure)`, `replied to …`). Run only one copy per token, or every question gets two replies.

## Deploy on a Linux server (runs 24/7)

[`deploy/setup.sh`](deploy/setup.sh) turns a fresh Ubuntu 22.04 or 24.04 server (ARM64 or x86-64) into a running bot. It installs Node.js 22, llama.cpp's `llama-server` and the same Qwen3.5-4B GGUF that ODS uses (all pinned and checksum-verified), clones this repo, and runs two systemd services that start at boot and restart on failure: `ods-helpbot-llama` (the model, on `127.0.0.1` only) and `ods-helpbot`. The server needs about 4 GB of free RAM and 6 GB of disk, and no open inbound ports.

On the server:

```
curl -fsSL -o setup.sh https://raw.githubusercontent.com/IronicRayquaza/ods-helpbot/main/deploy/setup.sh
sudo bash setup.sh
sudo nano /etc/ods-helpbot.env        # token, channel ids, role ids
sudo systemctl restart ods-helpbot
journalctl -u ods-helpbot -f          # the bot's log
```

The settings file is created from `.env.example` on the first run and is readable only by root and the bot. To update the bot later, run `sudo bash setup.sh` again: it pulls the latest commit, runs the tests and restarts. Change `answers.json` in the repo, not on the server. Stop any other copy of the bot first, or questions get two replies.

## Tests

```
node --test
```

47 tests, one file per module, using fake sockets, fake timers and fake `fetch`, so they never touch Discord or the model.

## Files

| File | What it does |
|---|---|
| `bot.js` | Wiring: reads settings and answers, handles messages, checks the wait list every 30 s |
| `config.js` | Reads the env file into settings |
| `guard.js` | Which messages could be new questions; `!helpbot` commands |
| `intents.js` | Builds the model request (topic list, JSON schema, logprobs) and reads its answer |
| `confidence.js` | The model's confidence in the topic id it picked |
| `classify.js` | Asks the model, applies the confidence rule, falls back to keywords |
| `waitlist.js` | The list of questions waiting for an answer |
| `cancel.js` | When a waiting question no longer needs the bot |
| `reply.js` | Builds the reply text, the doc link and the search link |
| `rest.js` | Sends a message through the Discord REST API, with one retry on rate limits |
| `packets.js` | Discord gateway packets: identify, heartbeat, events, close codes |
| `gateway.js` | Keeps the gateway connection open, reconnects when needed |
| `answers.json` | Every word the bot can say |
| `deploy/setup.sh` | Sets up a Linux server: Node, llama-server, the model, two systemd services |
| `*.test.js` | Tests (`node --test`) |

## How it was made

- The bot code was written by Qwen3.5-4B (Q4_K_M) inside ODS Portal, running locally on an RTX 3050 4 GB laptop.
- The prompts, with what Portal did after each one, including failed attempts and fixes, are in [PROMPTS.md](PROMPTS.md).
- Each module has a test the model wrote and ran itself in the Portal sandbox, except the two below.
- Added outside Portal rather than written by the model: the content of `gateway.test.js` (Prompt 15) and `heartbeat.test.js` (Prompt 22), which Qwen copied in; the text of `answers.json`, written from the ODS docs; the avatar; and the repo files (this README, `NOTICE`, `.gitignore`, `.gitattributes`, `.env.example`, `deploy/setup.sh`).

## Credits and license

- Code: [Apache License 2.0](LICENSE), as required by the ODS Weekly Dev Jam. See [NOTICE](NOTICE).
- Answers: summaries of the [Osmantic/ODS](https://github.com/Osmantic/ODS) docs (Apache-2.0); each topic links to its source section.

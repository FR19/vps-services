# blog-service (Go)

Serves the blog from `blog/` in the private [vps-content](https://github.com/FR19/vps-content) repo
to the frontend. In the cluster a `git-sync` sidecar keeps `BLOG_DIR` up to date; the service
notices each new revision within a couple of seconds. No restart is needed.

The service decides what each reader may see, at the moment they ask:

- **Drafts** (`draft: true`) are never shown.
- **Scheduled posts** (`publish_at` in the future) don't exist until that time: 404, left out of
  every list. Their series page shows them as teasers: title, part and date only.
- **Private posts** (`access: private`) need their own password. They never appear in the public
  list or a series. A hidden list of them needs the password in `blog/_private.yaml`.

It is cluster-internal. Only the frontend calls it.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/posts` | Released public posts, newest first |
| GET | `/posts/{slug}` | One post with its Markdown body and series navigation. 404 if it doesn't exist for this reader; 403 `{"locked": true}` for a private post without a valid token (nothing else, not even the title) |
| POST | `/posts/{slug}/unlock` | Body `{"password": "..."}`. Returns `{"token", "expires"}` |
| GET | `/series/{slug}` | Released parts in reading order, plus `upcoming` teasers |
| GET | `/private` | The hidden list of private posts (titles only). Needs an index token |
| POST | `/private/unlock` | Password from `_private.yaml`. Returns an index token |
| GET | `/images/{path}` | Files under `blog/images/` (png, jpg, gif, webp). A folder named after a post follows that post's rules |
| GET | `/health` | Liveness |
| GET | `/ready` | 200 once the blog folder has loaded, 503 before |

### Request headers (set by the frontend)

| Header | Meaning |
|--------|---------|
| `X-Client-IP` | The reader's IP, for the password rate limit |
| `X-Unlock-Token` | A token from an unlock call |
| `X-Preview-Token` | The author's preview token: shows drafts, scheduled and private posts |

## Security

- The `password` field is never part of any response; it's only compared, in constant time.
- Unlock tokens are HMAC-signed with `TOKEN_KEY`, last 30 days, and cover the scope's current
  password: changing a post's password locks out everyone who unlocked it before.
- 10 wrong passwords per IP per 15 minutes, across all posts and the hidden list. Then 429
  with `Retry-After`. Correct passwords don't count.
- **Unknown front matter keys are an error**, so a typo like `publish-at` or `acess` can't
  publish a scheduled or private post early. A file that fails to parse is skipped and logged;
  the rest of the blog keeps working.

## Files

```
blog/
  _private.yaml          password for the hidden list (optional)
  _template.md           files and folders starting with _ are never read
  ctf/                   folders are only for organising: any depth, any names
    nahamcon-2021-the-list.md
  pwn-from-scratch/
    pwn-01-what-is-a-binary.md
  images/<slug>/...      images, by post slug
```

- A post's URL is `/blog/<slug>`, where the slug is the file name. **The folder isn't part of
  the URL**, so moving a file between folders never breaks a link.
- Slugs must be unique across all folders. If two files share one, both are skipped and logged.
- The folder doesn't decide the series: `series:` in the front matter does.
- `images/`, and anything starting with `_` or `.`, is never read as posts. Symlinks are ignored.

## Front matter

```yaml
---
title: "Part title: subtitle"   # required
slug: same-as-file-name         # optional; must match the file name
date: 2027-02-01                # shown on the post; defaults to publish_at's date
publish_at: 2027-02-01T19:00:00+07:00  # optional; needs a time zone
description: One or two sentences for the list and search engines.
series: PWN from scratch        # optional; groups posts
part: 3                         # optional; reading order inside the series
tags: [pwn, stack-overflow]
draft: false
access: private                 # optional; public (default) or private
password: correct-horse         # required when access is private
# CTF write-ups also use: event, category, difficulty, points, solves, author
---
```

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `8080` | Listen port |
| `BLOG_DIR` | `/content/blog` | The blog folder |
| `TOKEN_KEY` | (required) | 32+ bytes. Signs unlock tokens. Changing it logs everyone out |
| `PREVIEW_TOKEN` | (off) | 24+ characters. Enables author preview |

## Development

```bash
go test -race ./...
# check that every real post parses (go test runs in the package dir)
BLOG_DIR="$PWD/../../../content/blog" go test ./internal/content -run RealContent -v
# run against local content
TOKEN_KEY=$(openssl rand -hex 32) PREVIEW_TOKEN=$(openssl rand -hex 16) \
  BLOG_DIR=../../../content/blog PORT=8090 go run .
curl -s localhost:8090/posts | jq '.posts[].slug'
```

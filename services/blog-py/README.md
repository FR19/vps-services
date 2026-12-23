# Blog Service (Python/FastAPI)

A Python/FastAPI microservice that serves blog posts from markdown files.

## Features

- Serve blog posts from markdown files
- Support for frontmatter metadata
- Pagination
- Tag filtering
- JWT authentication with optional auth
- Draft post protection
- Reading time calculation
- Markdown to HTML conversion

## Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | None | Service info |
| GET | `/health` | None | Health check |
| GET | `/blog/posts` | Optional | List posts (paginated) |
| GET | `/blog/posts/{slug}` | Optional | Get single post |
| GET | `/blog/tags` | Optional | List all tags |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `JWT_ISSUER` | https://auth.localhost/ | JWT issuer URL |
| `JWT_AUDIENCE` | vps-blog-api | Expected audience |
| `JWT_JWKS_URL` | https://auth.localhost/jwks/ | JWKS endpoint |
| `PORT` | 8080 | Service port |
| `CONTENT_DIR` | /content/blog | Content directory |

## Post Schema

```yaml
---
title: How to Set Up k3s on a VPS
slug: how-to-setup-k3s-vps
date: 2024-01-15
tags: [kubernetes, vps, devops]
draft: false
description: A complete guide to setting up k3s on a VPS for homelab or production.
author: Fakhrur Razi
image: https://example.com/image.jpg
---

# How to Set Up k3s on a VPS

k3s is a lightweight Kubernetes distribution...

## Installation

Run the following command...

```bash
curl -sfL https://get.k3s.io | sh -
```
```

## Frontmatter Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `title` | string | Yes | Post title |
| `slug` | string | Yes | URL-friendly identifier |
| `date` | date | Yes | Publication date |
| `tags` | list | No | Post tags |
| `draft` | boolean | No | Hide from public |
| `description` | string | No | Post summary |
| `author` | string | No | Post author |
| `image` | URL | No | Featured image |
| `reading_time` | int | No | Reading time (minutes) |

## Authorization

- Public access: Read published posts
- `blog:read` scope: No special access (same as public)
- `blog:write` scope: View draft posts

## Local Development

```bash
# Install dependencies
pip install -r requirements.txt

# Run service
python -m app.main

# Or with uvicorn
uvicorn app.main:app --reload

# Run tests
pytest
```

## Building Docker Image

```bash
docker build -t blog-service:latest .
```
# cv-service (Go)

Serves the public CV from `cv.yaml` in the [vps-content](https://github.com/FR19/vps-content) repo.
In the cluster a `git-sync` sidecar keeps `CV_DIR` up to date; the service re-reads the file
whenever git-sync publishes a new revision. No restart is needed.

## Endpoints

| Method | Path        | Description |
|--------|-------------|-------------|
| GET    | `/cv`       | CV as JSON. Sends `ETag` and `Cache-Control: max-age=60`, and supports `If-None-Match`. |
| GET    | `/cv/photo` | The image named by `basic_info.photo` |
| GET    | `/health`   | Liveness: the process is up |
| GET    | `/ready`    | Readiness: 200 once a valid CV has been loaded, 503 before |

All endpoints are public. The CV contains no private data.

## Behaviour

- **Strict parsing.** Unknown YAML keys and invalid values are rejected: bad ranks, non-`https` links, photo paths.
- **Last good version wins.** If a newly synced `cv.yaml` is invalid, the previous version keeps being served and the error is logged.
- **Change detection.** The service follows git-sync's symlink swap and compares the resolved path, size and mtime on each request.

## Environment

| Variable | Default       | Description |
|----------|---------------|-------------|
| `PORT`   | `8080`        | Listen port |
| `CV_DIR` | `/content/cv` | Directory containing `cv.yaml` (+ photo) |

## Development

```bash
go test -race ./...
# validate the real content file (go test runs in the package dir, hence the absolute path)
CV_FILE="$PWD/../../../content/cv/cv.yaml" go test ./internal/models -run RealContent -v
# run against local content
CV_DIR=../../../content/cv go run .
curl -s localhost:8080/cv | jq .basic_info
```

The schema lives in `internal/models/cv.go`.

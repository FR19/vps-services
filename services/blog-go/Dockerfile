FROM golang:1.23-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/blog-service .

# Distroless static: no shell, no package manager, runs as non-root (uid 65532).
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=builder /out/blog-service /blog-service
ENV BLOG_DIR=/content/blog
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/blog-service"]

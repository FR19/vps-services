FROM golang:1.23-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/cv-service .

# Distroless static: no shell, no package manager, runs as non-root (uid 65532).
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=builder /out/cv-service /cv-service
ENV CV_DIR=/content/cv
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/cv-service"]

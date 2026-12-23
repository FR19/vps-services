// cv-service serves the public CV (content/cv/cv.yaml, synced by git-sync) as JSON.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/fakhrur/vps/cv-service/internal/handler"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	port := getEnv("PORT", "8080")
	cvDir := getEnv("CV_DIR", "/content/cv")

	cv := handler.NewCVHandler(cvDir, log)

	// The CV is public, so no auth middleware. internal/auth stays available
	// for future endpoints that need Authentik tokens.
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", cv.HandleHealth)
	mux.HandleFunc("GET /ready", cv.HandleReady)
	mux.HandleFunc("GET /cv", cv.HandleGetCV)
	mux.HandleFunc("GET /cv/photo", cv.HandlePhoto)

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           securityHeaders(mux),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Info("cv-service starting", "port", port, "cv_dir", cvDir)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("server failed", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Error("shutdown failed", "err", err)
	}
	log.Info("cv-service stopped")
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		next.ServeHTTP(w, r)
	})
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

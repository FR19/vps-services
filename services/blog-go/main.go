// blog-service serves the blog (content/blog, synced by git-sync) as JSON to the frontend.
// It decides what each reader may see: drafts, scheduled posts and private posts.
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

	"github.com/fakhrur/vps/blog-service/internal/access"
	"github.com/fakhrur/vps/blog-service/internal/content"
	"github.com/fakhrur/vps/blog-service/internal/handler"
)

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	port := getEnv("PORT", "8080")
	dir := getEnv("BLOG_DIR", "/content/blog")

	// TOKEN_KEY signs unlock tokens for private posts. Changing it logs everyone out.
	signer, err := access.NewSigner([]byte(os.Getenv("TOKEN_KEY")), 30*24*time.Hour)
	if err != nil {
		log.Error("TOKEN_KEY is missing or too short (need 32+ bytes)", "err", err)
		os.Exit(1)
	}
	preview := os.Getenv("PREVIEW_TOKEN")
	if preview != "" && len(preview) < 24 {
		log.Error("PREVIEW_TOKEN is too short (need 24+ characters)")
		os.Exit(1)
	}

	store := content.NewStore(dir, log)
	if _, err := store.Get(); err != nil {
		log.Warn("blog not loaded yet (waiting for git-sync)", "dir", dir, "err", err)
	}

	h := handler.New(store, signer, access.NewLimiter(10, 15*time.Minute), preview, log)
	mux := http.NewServeMux()
	h.Routes(mux)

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
		log.Info("blog-service starting", "port", port, "blog_dir", dir, "preview", preview != "")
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
	log.Info("blog-service stopped")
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

// Package handler serves the CV over HTTP.
package handler

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"

	"github.com/fakhrur/vps/cv-service/internal/models"
)

// fileStamp identifies one version of a file on disk. git-sync publishes each
// revision in a new directory and swaps a symlink, so the resolved path counts too.
type fileStamp struct {
	path    string
	size    int64
	modTime time.Time
}

func stampOf(path string) (fileStamp, error) {
	resolved, err := filepath.EvalSymlinks(path)
	if err != nil {
		return fileStamp{}, err
	}
	info, err := os.Stat(resolved)
	if err != nil {
		return fileStamp{}, err
	}
	if info.IsDir() {
		return fileStamp{}, fmt.Errorf("%s is a directory", path)
	}
	return fileStamp{path: resolved, size: info.Size(), modTime: info.ModTime()}, nil
}

// snapshot is one successfully parsed version of cv.yaml (+ its portraits).
type snapshot struct {
	cv     *models.CV
	body   []byte // pre-encoded JSON
	etag   string
	cvAt   fileStamp
	named  []fileStamp // every portrait cv.yaml names (zero if missing), to notice changes
	served []fileStamp // portraits that exist, aligned with cv.BasicInfo.Portraits
}

// CVHandler serves cv.yaml from a directory kept up to date by git-sync.
//
// cv.yaml and the portraits are re-read whenever any of them changes. If a new
// cv.yaml fails to parse, the last good version keeps being served.
type CVHandler struct {
	dir string
	log *slog.Logger

	mu      sync.Mutex
	current *snapshot
}

func NewCVHandler(dir string, log *slog.Logger) *CVHandler {
	return &CVHandler{dir: dir, log: log}
}

// photoPaths lists the portraits cv.yaml names: the main photo first, then the others.
func (h *CVHandler) photoPaths(cv *models.CV) []string {
	if cv.BasicInfo.Photo == "" {
		return nil
	}
	names := append([]string{cv.BasicInfo.Photo}, cv.BasicInfo.Photos...)
	paths := make([]string, len(names))
	for i, n := range names {
		// ParseCV rejects names with separators; Base is defence in depth.
		paths[i] = filepath.Join(h.dir, filepath.Base(n))
	}
	return paths
}

func stampsOf(paths []string) []fileStamp {
	stamps := make([]fileStamp, len(paths))
	for i, p := range paths {
		stamps[i], _ = stampOf(p) // zero stamp if missing
	}
	return stamps
}

func sameStamps(a, b []fileStamp) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func (h *CVHandler) load() (*snapshot, error) {
	cvAt, err := stampOf(filepath.Join(h.dir, "cv.yaml"))
	if err != nil {
		return h.fallback(fmt.Errorf("cv.yaml: %w", err))
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	if s := h.current; s != nil && s.cvAt == cvAt && sameStamps(stampsOf(h.photoPaths(s.cv)), s.named) {
		return s, nil
	}

	data, err := os.ReadFile(cvAt.path)
	if err != nil {
		return h.keepLocked(fmt.Errorf("read cv.yaml: %w", err))
	}
	cv, err := models.ParseCV(data)
	if err != nil {
		return h.keepLocked(err)
	}

	// Each portrait's version lets clients cache /cv/photo?i=<i>&v=<version> forever:
	// a new photo means a new URL. Missing portraits are left out of the rotation.
	paths := h.photoPaths(cv)
	named := stampsOf(paths)
	var served []fileStamp
	for k, st := range named {
		if st.path == "" {
			h.log.Warn("portrait missing", "file", filepath.Base(paths[k]))
			continue
		}
		v, err := hashFile(st.path)
		if err != nil {
			h.log.Warn("portrait unreadable", "file", filepath.Base(paths[k]), "err", err)
			continue
		}
		if k == 0 {
			cv.BasicInfo.PhotoVersion = v
		}
		served = append(served, st)
		cv.BasicInfo.Portraits = append(cv.BasicInfo.Portraits, models.Portrait{Version: v})
	}
	if len(named) > 0 && named[0].path == "" {
		// The main photo is missing: nothing may be served as "the" photo.
		served, cv.BasicInfo.Portraits = nil, nil
	}

	var body bytes.Buffer
	if err := json.NewEncoder(&body).Encode(cv); err != nil {
		return h.keepLocked(fmt.Errorf("encode cv: %w", err))
	}
	sum := sha256.Sum256(body.Bytes())

	h.current = &snapshot{
		cv:     cv,
		body:   body.Bytes(),
		etag:   `"` + hex.EncodeToString(sum[:8]) + `"`,
		cvAt:   cvAt,
		named:  named,
		served: served,
	}
	h.log.Info("cv loaded", "path", cvAt.path, "etag", h.current.etag, "portraits", len(served))
	return h.current, nil
}

func hashFile(path string) (string, error) {
	f, err := os.Open(path)
	if err != nil {
		return "", err
	}
	defer f.Close()
	sum := sha256.New()
	if _, err := io.Copy(sum, f); err != nil {
		return "", err
	}
	return hex.EncodeToString(sum.Sum(nil)[:6]), nil
}

func (h *CVHandler) fallback(err error) (*snapshot, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.keepLocked(err)
}

// keepLocked logs err and returns the last good snapshot, if any.
func (h *CVHandler) keepLocked(err error) (*snapshot, error) {
	if h.current != nil {
		h.log.Warn("cv reload failed, serving last good version", "err", err)
		return h.current, nil
	}
	return nil, err
}

// HandleGetCV serves GET /cv.
func (h *CVHandler) HandleGetCV(w http.ResponseWriter, r *http.Request) {
	s, err := h.load()
	if err != nil {
		h.log.Error("cv unavailable", "err", err)
		writeError(w, http.StatusServiceUnavailable, "CV is not available yet")
		return
	}

	w.Header().Set("ETag", s.etag)
	w.Header().Set("Cache-Control", "public, max-age=60")
	if r.Header.Get("If-None-Match") == s.etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(s.body)
}

// HandlePhoto serves GET /cv/photo?i=<i>: portrait i of basic_info.portraits (default 0,
// the main photo). Requests carrying that portrait's current ?v=<version> may be cached forever.
func (h *CVHandler) HandlePhoto(w http.ResponseWriter, r *http.Request) {
	s, err := h.load()
	if err != nil {
		writeError(w, http.StatusNotFound, "photo not found")
		return
	}
	i := 0
	if q := r.URL.Query().Get("i"); q != "" {
		if i, err = strconv.Atoi(q); err != nil {
			writeError(w, http.StatusBadRequest, "i must be a number")
			return
		}
	}
	if i < 0 || i >= len(s.served) {
		writeError(w, http.StatusNotFound, "photo not found")
		return
	}
	st := s.served[i]
	f, err := os.Open(st.path)
	if err != nil {
		writeError(w, http.StatusNotFound, "photo not found")
		return
	}
	defer f.Close()

	if v := r.URL.Query().Get("v"); v != "" && v == s.cv.BasicInfo.Portraits[i].Version {
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	} else {
		w.Header().Set("Cache-Control", "public, max-age=300")
	}
	http.ServeContent(w, r, filepath.Base(st.path), st.modTime, f)
}

// HandleHealth serves GET /health (liveness).
func (h *CVHandler) HandleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "cv-service"})
}

// HandleReady serves GET /ready: 200 once a valid CV has been loaded.
func (h *CVHandler) HandleReady(w http.ResponseWriter, _ *http.Request) {
	if _, err := h.load(); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "not_ready", "error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

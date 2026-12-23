package handler

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func cvYAML(headline string) string {
	return "basic_info: {first_name: Ada, last_name: Lovelace, headline: " + headline + ", photo: photo.png}\n"
}

func newTestHandler(t *testing.T) (*CVHandler, string) {
	t.Helper()
	dir := t.TempDir()
	return NewCVHandler(dir, slog.New(slog.NewTextHandler(io.Discard, nil))), dir
}

func write(t *testing.T, path, content string, mtime time.Time) {
	t.Helper()
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Chtimes(path, mtime, mtime); err != nil {
		t.Fatal(err)
	}
}

func getHeadline(t *testing.T, h *CVHandler) (int, string) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.HandleGetCV(rec, httptest.NewRequest(http.MethodGet, "/cv", nil))
	if rec.Code != http.StatusOK {
		return rec.Code, ""
	}
	var body struct {
		BasicInfo struct {
			Headline string `json:"headline"`
		} `json:"basic_info"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	return rec.Code, body.BasicInfo.Headline
}

func TestGetCV_NotReadyThenReloadsAndKeepsLastGood(t *testing.T) {
	h, dir := newTestHandler(t)
	path := filepath.Join(dir, "cv.yaml")
	t0 := time.Now().Add(-time.Hour)

	if code, _ := getHeadline(t, h); code != http.StatusServiceUnavailable {
		t.Fatalf("missing file: want 503, got %d", code)
	}

	write(t, path, cvYAML("First"), t0)
	if _, got := getHeadline(t, h); got != "First" {
		t.Fatalf("want First, got %q", got)
	}

	write(t, path, cvYAML("Second"), t0.Add(time.Minute))
	if _, got := getHeadline(t, h); got != "Second" {
		t.Fatalf("file changed: want Second, got %q", got)
	}

	write(t, path, "basic_info: [broken", t0.Add(2*time.Minute))
	if code, got := getHeadline(t, h); code != http.StatusOK || got != "Second" {
		t.Fatalf("broken yaml: want last good (200, Second), got (%d, %q)", code, got)
	}
}

// git-sync publishes each revision in a new directory and atomically swaps a symlink.
func TestGetCV_FollowsSymlinkSwap(t *testing.T) {
	root := t.TempDir()
	t0 := time.Now().Add(-time.Hour)
	for _, rev := range []string{"rev1", "rev2"} {
		if err := os.MkdirAll(filepath.Join(root, rev, "cv"), 0o755); err != nil {
			t.Fatal(err)
		}
		// Same size and mtime: only the resolved path differs.
		write(t, filepath.Join(root, rev, "cv", "cv.yaml"), cvYAML(rev), t0)
	}
	link := filepath.Join(root, "current")
	if err := os.Symlink(filepath.Join(root, "rev1"), link); err != nil {
		t.Fatal(err)
	}
	h := NewCVHandler(filepath.Join(link, "cv"), slog.New(slog.NewTextHandler(io.Discard, nil)))

	if _, got := getHeadline(t, h); got != "rev1" {
		t.Fatalf("want rev1, got %q", got)
	}
	tmp := filepath.Join(root, "current.tmp")
	if err := os.Symlink(filepath.Join(root, "rev2"), tmp); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(tmp, link); err != nil {
		t.Fatal(err)
	}
	if _, got := getHeadline(t, h); got != "rev2" {
		t.Fatalf("after symlink swap: want rev2, got %q", got)
	}
}

func TestGetCV_ETag(t *testing.T) {
	h, dir := newTestHandler(t)
	write(t, filepath.Join(dir, "cv.yaml"), cvYAML("X"), time.Now())

	rec := httptest.NewRecorder()
	h.HandleGetCV(rec, httptest.NewRequest(http.MethodGet, "/cv", nil))
	etag := rec.Header().Get("ETag")
	if etag == "" {
		t.Fatal("missing ETag")
	}

	req := httptest.NewRequest(http.MethodGet, "/cv", nil)
	req.Header.Set("If-None-Match", etag)
	rec = httptest.NewRecorder()
	h.HandleGetCV(rec, req)
	if rec.Code != http.StatusNotModified {
		t.Fatalf("want 304, got %d", rec.Code)
	}
}

func TestPhoto(t *testing.T) {
	h, dir := newTestHandler(t)
	write(t, filepath.Join(dir, "cv.yaml"), cvYAML("X"), time.Now())

	rec := httptest.NewRecorder()
	h.HandlePhoto(rec, httptest.NewRequest(http.MethodGet, "/cv/photo", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("photo missing on disk: want 404, got %d", rec.Code)
	}

	png := "\x89PNG\r\n\x1a\nfake"
	write(t, filepath.Join(dir, "photo.png"), png, time.Now())
	rec = httptest.NewRecorder()
	h.HandlePhoto(rec, httptest.NewRequest(http.MethodGet, "/cv/photo", nil))
	if rec.Code != http.StatusOK || rec.Body.String() != png {
		t.Fatalf("want 200 with photo bytes, got %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "image/png" {
		t.Errorf("want image/png, got %q", ct)
	}
}

func TestReady(t *testing.T) {
	h, dir := newTestHandler(t)
	rec := httptest.NewRecorder()
	h.HandleReady(rec, httptest.NewRequest(http.MethodGet, "/ready", nil))
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("no cv: want 503, got %d", rec.Code)
	}
	write(t, filepath.Join(dir, "cv.yaml"), cvYAML("X"), time.Now())
	rec = httptest.NewRecorder()
	h.HandleReady(rec, httptest.NewRequest(http.MethodGet, "/ready", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("with cv: want 200, got %d", rec.Code)
	}
}

func photoVersion(t *testing.T, h *CVHandler) string {
	t.Helper()
	rec := httptest.NewRecorder()
	h.HandleGetCV(rec, httptest.NewRequest(http.MethodGet, "/cv", nil))
	var body struct {
		BasicInfo struct {
			PhotoVersion string `json:"photo_version"`
		} `json:"basic_info"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	return body.BasicInfo.PhotoVersion
}

// Replacing only the photo (cv.yaml untouched) must produce a new version, so
// clients that cached /cv/photo?v=<old> fetch the new image.
func TestPhotoVersion_ChangesWithPhoto(t *testing.T) {
	h, dir := newTestHandler(t)
	t0 := time.Now().Add(-time.Hour)
	write(t, filepath.Join(dir, "cv.yaml"), cvYAML("X"), t0)

	if v := photoVersion(t, h); v != "" {
		t.Fatalf("no photo on disk: want empty version, got %q", v)
	}

	write(t, filepath.Join(dir, "photo.png"), "old-photo", t0)
	v1 := photoVersion(t, h)
	if v1 == "" {
		t.Fatal("want a version once the photo exists")
	}

	write(t, filepath.Join(dir, "photo.png"), "new-photo", t0.Add(time.Minute))
	v2 := photoVersion(t, h)
	if v2 == "" || v2 == v1 {
		t.Fatalf("photo replaced: want a new version, got %q then %q", v1, v2)
	}

	cases := map[string]string{
		"/cv/photo?v=" + v2: "public, max-age=31536000, immutable",
		"/cv/photo?v=" + v1: "public, max-age=300", // stale version: short cache only
		"/cv/photo":         "public, max-age=300",
	}
	for url, want := range cases {
		rec := httptest.NewRecorder()
		h.HandlePhoto(rec, httptest.NewRequest(http.MethodGet, url, nil))
		if rec.Body.String() != "new-photo" {
			t.Errorf("%s: served %q", url, rec.Body.String())
		}
		if got := rec.Header().Get("Cache-Control"); got != want {
			t.Errorf("%s: Cache-Control %q, want %q", url, got, want)
		}
	}
}

// Several portraits: each is served by index, a missing one drops out of the
// rotation, and adding it later is noticed without touching cv.yaml.
func TestPortraits(t *testing.T) {
	h, dir := newTestHandler(t)
	t0 := time.Now().Add(-time.Hour)
	write(t, filepath.Join(dir, "cv.yaml"),
		"basic_info: {first_name: Ada, last_name: Lovelace, headline: X, photo: main.png, photos: [b.png, c.png]}\n", t0)
	write(t, filepath.Join(dir, "main.png"), "main", t0)
	write(t, filepath.Join(dir, "c.png"), "c", t0) // b.png is missing

	portraits := func() []string {
		rec := httptest.NewRecorder()
		h.HandleGetCV(rec, httptest.NewRequest(http.MethodGet, "/cv", nil))
		var body struct {
			BasicInfo struct {
				Portraits []struct{ Version string } `json:"portraits"`
			} `json:"basic_info"`
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
			t.Fatal(err)
		}
		var vs []string
		for _, p := range body.BasicInfo.Portraits {
			vs = append(vs, p.Version)
		}
		return vs
	}
	serve := func(q string) (int, string) {
		rec := httptest.NewRecorder()
		h.HandlePhoto(rec, httptest.NewRequest(http.MethodGet, "/cv/photo"+q, nil))
		return rec.Code, rec.Body.String()
	}

	if got := portraits(); len(got) != 2 {
		t.Fatalf("b.png missing: want 2 portraits, got %v", got)
	}
	for q, want := range map[string]string{"": "main", "?i=0": "main", "?i=1": "c"} {
		if code, body := serve(q); code != http.StatusOK || body != want {
			t.Errorf("%q: got %d %q, want %q", q, code, body, want)
		}
	}
	for _, q := range []string{"?i=2", "?i=-1", "?i=x"} {
		if code, _ := serve(q); code == http.StatusOK {
			t.Errorf("%q: want an error, got 200", q)
		}
	}

	write(t, filepath.Join(dir, "b.png"), "b", t0)
	if got := portraits(); len(got) != 3 {
		t.Fatalf("b.png added: want 3 portraits, got %v", got)
	}
	if code, body := serve("?i=1"); code != http.StatusOK || body != "b" {
		t.Errorf("after adding b.png, i=1: got %d %q", code, body)
	}
}

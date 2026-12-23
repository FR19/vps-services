// Package handler serves the blog API. It is cluster-internal: only the frontend calls
// it, so the frontend passes on who the reader is through these headers:
//
//	X-Client-IP      the reader's IP, for rate-limiting password attempts
//	X-Unlock-Token   a token from an unlock call, for a private post or the hidden list
//	X-Preview-Token  the author's preview token: shows drafts, scheduled and private posts
package handler

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/fakhrur/vps/blog-service/internal/access"
	"github.com/fakhrur/vps/blog-service/internal/content"
)

type Handler struct {
	store   *content.Store
	signer  *access.Signer
	limiter *access.Limiter
	preview string // "" disables preview
	log     *slog.Logger
	Now     func() time.Time
}

func New(store *content.Store, signer *access.Signer, limiter *access.Limiter, previewToken string, log *slog.Logger) *Handler {
	return &Handler{store: store, signer: signer, limiter: limiter, preview: previewToken, log: log, Now: time.Now}
}

// Routes registers every endpoint.
func (h *Handler) Routes(mux *http.ServeMux) {
	mux.HandleFunc("GET /health", h.health)
	mux.HandleFunc("GET /ready", h.ready)
	mux.HandleFunc("GET /posts", h.listPosts)
	mux.HandleFunc("GET /posts/{slug}", h.getPost)
	mux.HandleFunc("POST /posts/{slug}/unlock", h.unlockPost)
	mux.HandleFunc("GET /series/{slug}", h.getSeries)
	mux.HandleFunc("GET /private", h.listPrivate)
	mux.HandleFunc("POST /private/unlock", h.unlockIndex)
	mux.HandleFunc("GET /images/{path...}", h.image)
}

// ---- response types (the password is never part of any of them) ----

type summary struct {
	Slug           string     `json:"slug"`
	Title          string     `json:"title"`
	Description    string     `json:"description,omitempty"`
	Date           string     `json:"date"`
	PublishAt      *time.Time `json:"publishAt,omitempty"`
	Author         string     `json:"author"`
	Series         string     `json:"series,omitempty"`
	SeriesSlug     string     `json:"seriesSlug,omitempty"`
	Part           int        `json:"part,omitempty"`
	Event          string     `json:"event,omitempty"`
	Category       string     `json:"category,omitempty"`
	Difficulty     string     `json:"difficulty,omitempty"`
	Points         int        `json:"points,omitempty"`
	Solves         int        `json:"solves,omitempty"`
	Tags           []string   `json:"tags"`
	ReadingMinutes int        `json:"readingMinutes"`
	Private        bool       `json:"private,omitempty"`
	Status         string     `json:"status"`
}

type link struct {
	Slug  string `json:"slug"`
	Title string `json:"title"`
	Part  int    `json:"part,omitempty"`
}

type seriesNav struct {
	Name  string `json:"name"`
	Slug  string `json:"slug"`
	Part  int    `json:"part,omitempty"`
	Total int    `json:"total"`
	Prev  *link  `json:"prev,omitempty"`
	Next  *link  `json:"next,omitempty"`
}

type postResponse struct {
	summary
	Body      string     `json:"body"`
	SeriesNav *seriesNav `json:"seriesNav,omitempty"`
}

type teaser struct {
	Title     string    `json:"title"`
	Part      int       `json:"part,omitempty"`
	PublishAt time.Time `json:"publishAt"`
}

type seriesResponse struct {
	Name     string    `json:"name"`
	Slug     string    `json:"slug"`
	Total    int       `json:"total"`
	Posts    []summary `json:"posts"`
	Upcoming []teaser  `json:"upcoming"`
}

type unlockResponse struct {
	Token   string    `json:"token"`
	Expires time.Time `json:"expires"`
}

func summarize(p *content.Post, now time.Time) summary {
	s := summary{
		Slug: p.Slug, Title: p.Title, Description: p.Description, Date: p.Date, Author: p.Author,
		Series: p.Series, SeriesSlug: p.SeriesSlug, Part: p.Part, Event: p.Event,
		Category: p.Category, Difficulty: p.Difficulty, Points: p.Points, Solves: p.Solves,
		Tags: p.Tags, ReadingMinutes: p.ReadingMinutes, Private: p.Private(), Status: p.Status(now),
	}
	if s.Tags == nil {
		s.Tags = []string{}
	}
	if !p.PublishTime.IsZero() {
		t := p.PublishTime
		s.PublishAt = &t
	}
	return s
}

func summaries(posts []*content.Post, now time.Time) []summary {
	out := make([]summary, 0, len(posts))
	for _, p := range posts {
		out = append(out, summarize(p, now))
	}
	return out
}

// ---- endpoints ----

func (h *Handler) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// ready is true once the blog folder has loaded (git-sync has cloned the repo).
func (h *Handler) ready(w http.ResponseWriter, _ *http.Request) {
	if _, err := h.store.Get(); err != nil {
		writeError(w, http.StatusServiceUnavailable, "content not loaded yet")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
}

func (h *Handler) listPosts(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"posts": summaries(snap.PublicPosts(v), v.Now)})
}

func (h *Handler) getPost(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	p := snap.BySlug[r.PathValue("slug")]
	if p == nil || !v.Exists(p) {
		writeError(w, http.StatusNotFound, "post not found")
		return
	}
	if p.Private() && !v.Preview && !h.signer.Valid(r.Header.Get("X-Unlock-Token"), "post:"+p.Slug, p.Password, v.Now) {
		// Nothing about the post, not even its title, until the password is given.
		writeJSON(w, http.StatusForbidden, map[string]any{"error": "password required", "locked": true})
		return
	}
	resp := postResponse{summary: summarize(p, v.Now), Body: p.Body}
	if !p.Private() {
		if ser := snap.SeriesBySlug(p.SeriesSlug, v); ser != nil {
			nav := &seriesNav{Name: ser.Name, Slug: ser.Slug, Part: p.Part, Total: ser.Total}
			prev, next := ser.Neighbours(p.Slug)
			if prev != nil {
				nav.Prev = &link{Slug: prev.Slug, Title: prev.Title, Part: prev.Part}
			}
			if next != nil {
				nav.Next = &link{Slug: next.Slug, Title: next.Title, Part: next.Part}
			}
			resp.SeriesNav = nav
		}
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) getSeries(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	ser := snap.SeriesBySlug(r.PathValue("slug"), v)
	if ser == nil {
		writeError(w, http.StatusNotFound, "series not found")
		return
	}
	resp := seriesResponse{Name: ser.Name, Slug: ser.Slug, Total: ser.Total, Posts: summaries(ser.Posts, v.Now), Upcoming: []teaser{}}
	for _, t := range ser.Upcoming {
		resp.Upcoming = append(resp.Upcoming, teaser{Title: t.Title, Part: t.Part, PublishAt: t.PublishAt})
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) listPrivate(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	if snap.IndexPassword == "" {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	if !v.Preview && !h.signer.Valid(r.Header.Get("X-Unlock-Token"), "index", snap.IndexPassword, v.Now) {
		writeJSON(w, http.StatusForbidden, map[string]any{"error": "password required", "locked": true})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"posts": summaries(snap.PrivatePosts(v), v.Now)})
}

func (h *Handler) unlockPost(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	p := snap.BySlug[r.PathValue("slug")]
	if p == nil || !p.Private() || !p.Released(v.Now) {
		writeError(w, http.StatusNotFound, "post not found")
		return
	}
	h.unlock(w, r, "post:"+p.Slug, p.Password, v.Now)
}

func (h *Handler) unlockIndex(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	if snap.IndexPassword == "" {
		writeError(w, http.StatusNotFound, "not found")
		return
	}
	h.unlock(w, r, "index", snap.IndexPassword, v.Now)
}

func (h *Handler) unlock(w http.ResponseWriter, r *http.Request, scope, password string, now time.Time) {
	ip := clientIP(r)
	if ok, retry := h.limiter.Allow(ip, now); !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(retry.Seconds())+1))
		writeError(w, http.StatusTooManyRequests, "too many wrong passwords, try again later")
		return
	}
	var body struct {
		Password string `json:"password"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "send {\"password\": \"...\"}")
		return
	}
	if !access.PasswordMatches(body.Password, password) {
		h.limiter.Fail(ip, now)
		h.log.Info("wrong password", "scope", scope, "ip", ip)
		writeError(w, http.StatusUnauthorized, "wrong password")
		return
	}
	token, expires := h.signer.Issue(scope, password, now)
	writeJSON(w, http.StatusOK, unlockResponse{Token: token, Expires: expires})
}

var imageTypes = map[string]string{
	".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
}

// image serves blog/images/<slug>/<file>. Images in a folder named after a post follow
// that post's rules: hidden until it's released, and behind its password if private.
func (h *Handler) image(w http.ResponseWriter, r *http.Request) {
	snap, v, ok := h.begin(w, r)
	if !ok {
		return
	}
	rel := r.PathValue("path")
	clean := path.Clean("/" + rel)[1:]
	ctype := imageTypes[strings.ToLower(path.Ext(clean))]
	if clean != rel || ctype == "" || strings.HasPrefix(clean, ".") || strings.Contains(clean, "/.") {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	if first, _, found := strings.Cut(clean, "/"); found {
		if p := snap.BySlug[first]; p != nil {
			if !v.Exists(p) || p.Private() && !v.Preview && !h.signer.Valid(r.Header.Get("X-Unlock-Token"), "post:"+p.Slug, p.Password, v.Now) {
				writeError(w, http.StatusNotFound, "image not found")
				return
			}
		}
	}
	root, err := filepath.EvalSymlinks(filepath.Join(h.store.Dir(), "images"))
	if err != nil {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	file, err := filepath.EvalSymlinks(filepath.Join(root, filepath.FromSlash(clean)))
	if err != nil || !strings.HasPrefix(file, root+string(filepath.Separator)) {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	f, err := os.Open(file)
	if err != nil {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() {
		writeError(w, http.StatusNotFound, "image not found")
		return
	}
	w.Header().Set("Content-Type", ctype)
	http.ServeContent(w, r, "", info.ModTime(), f)
}

// ---- helpers ----

// begin loads the current snapshot and works out who is asking.
func (h *Handler) begin(w http.ResponseWriter, r *http.Request) (*content.Snapshot, content.Viewer, bool) {
	snap, err := h.store.Get()
	if err != nil {
		h.log.Error("content unavailable", "err", err)
		writeError(w, http.StatusServiceUnavailable, "content not loaded yet")
		return nil, content.Viewer{}, false
	}
	return snap, content.Viewer{Now: h.Now(), Preview: h.isPreview(r)}, true
}

func (h *Handler) isPreview(r *http.Request) bool {
	got := r.Header.Get("X-Preview-Token")
	if h.preview == "" || got == "" {
		return false
	}
	a, b := sha256.Sum256([]byte(got)), sha256.Sum256([]byte(h.preview))
	return subtle.ConstantTimeCompare(a[:], b[:]) == 1
}

// clientIP prefers X-Client-IP, which the frontend sets from Traefik's X-Real-Ip.
// Only the frontend can reach this service, so the header can be trusted.
func clientIP(r *http.Request) string {
	if ip := strings.TrimSpace(r.Header.Get("X-Client-IP")); net.ParseIP(ip) != nil {
		return ip
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil && !errors.Is(err, http.ErrHandlerTimeout) {
		return
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

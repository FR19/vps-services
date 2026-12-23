package handler

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/fakhrur/vps/blog-service/internal/access"
	"github.com/fakhrur/vps/blog-service/internal/content"
)

const (
	previewToken  = "preview-token-0123456789abcdef"
	postPassword  = "hunter2-post"
	indexPassword = "open-sesame-index"
)

var now = time.Date(2027, 1, 15, 12, 0, 0, 0, time.UTC)

type env struct {
	t   *testing.T
	srv *httptest.Server
	h   *Handler
	all strings.Builder // every response body, to check no password ever leaks
}

func setup(t *testing.T) *env {
	t.Helper()
	dir := t.TempDir()
	files := map[string]string{
		"pub.md":              "---\ntitle: \"Public: a post\"\ndate: 2021-01-01\nseries: PWN from scratch\npart: 1\ntags: [pwn]\n---\nPublic body\n",
		"next.md":             "---\ntitle: Next part\ndate: 2021-01-08\nseries: PWN from scratch\npart: 2\n---\nNext body\n",
		"soon.md":             "---\ntitle: Soon part\nseries: PWN from scratch\npart: 3\npublish_at: 2027-02-01T19:00:00+07:00\ndescription: secret description\n---\nSoon body\n",
		"draft.md":            "---\ntitle: Draft\ndate: 2021-01-01\ndraft: true\n---\nDraft body\n",
		"secret.md":           "---\ntitle: Secret title\ndate: 2021-01-01\naccess: private\npassword: " + postPassword + "\n---\nSecret body\n",
		"_private.yaml":       "password: " + indexPassword + "\n",
		"images/pub/a.png":    "PNGDATA",
		"images/secret/b.png": "SECRETPNG",
		"images/soon/c.png":   "SOONPNG",
		"images/pub/x.svg":    "<svg/>",
	}
	for name, body := range files {
		p := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	signer, err := access.NewSigner([]byte(strings.Repeat("k", 32)), time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	h := New(content.NewStore(dir, log), signer, access.NewLimiter(3, 15*time.Minute), previewToken, log)
	h.Now = func() time.Time { return now }
	mux := http.NewServeMux()
	h.Routes(mux)
	e := &env{t: t, srv: httptest.NewServer(mux), h: h}
	t.Cleanup(func() {
		e.srv.Close()
		for _, pw := range []string{postPassword, indexPassword} {
			if strings.Contains(e.all.String(), pw) {
				t.Errorf("a response contained the password %q", pw)
			}
		}
	})
	return e
}

func (e *env) do(method, path, body string, headers map[string]string) (int, string) {
	e.t.Helper()
	req, _ := http.NewRequest(method, e.srv.URL+path, strings.NewReader(body))
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		e.t.Fatal(err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	e.all.Write(b)
	return res.StatusCode, string(b)
}

func (e *env) get(path string, headers map[string]string) (int, string) {
	return e.do("GET", path, "", headers)
}

func (e *env) unlock(path, password, ip string) (int, string) {
	return e.do("POST", path, `{"password":"`+password+`"}`, map[string]string{"X-Client-IP": ip})
}

func token(t *testing.T, body string) string {
	var r struct{ Token string }
	if err := json.Unmarshal([]byte(body), &r); err != nil || r.Token == "" {
		t.Fatalf("no token in %s", body)
	}
	return r.Token
}

func TestListShowsOnlyReleasedPublicPosts(t *testing.T) {
	e := setup(t)
	code, body := e.get("/posts", nil)
	if code != 200 {
		t.Fatalf("status %d", code)
	}
	for _, want := range []string{`"slug":"pub"`, `"slug":"next"`, `"seriesSlug":"pwn-from-scratch"`, `"status":"published"`} {
		if !strings.Contains(body, want) {
			t.Errorf("list is missing %s", want)
		}
	}
	for _, hidden := range []string{"soon", "draft", "Secret", "secret"} {
		if strings.Contains(body, hidden) {
			t.Errorf("list must not mention %q: %s", hidden, body)
		}
	}
}

func TestScheduledPostAppearsAtItsTime(t *testing.T) {
	e := setup(t)
	if code, _ := e.get("/posts/soon", nil); code != 404 {
		t.Errorf("before publish_at: %d, want 404", code)
	}
	if code, _ := e.get("/images/soon/c.png", nil); code != 404 {
		t.Errorf("image before publish_at: %d, want 404", code)
	}
	e.h.Now = func() time.Time { return time.Date(2027, 2, 1, 12, 0, 0, 0, time.UTC) } // 19:00 +07:00
	if code, body := e.get("/posts/soon", nil); code != 200 || !strings.Contains(body, "Soon body") {
		t.Errorf("at publish_at: %d %s", code, body)
	}
}

func TestDraftHiddenExceptInPreview(t *testing.T) {
	e := setup(t)
	if code, _ := e.get("/posts/draft", nil); code != 404 {
		t.Errorf("draft: %d, want 404", code)
	}
	if code, _ := e.get("/posts/draft", map[string]string{"X-Preview-Token": "wrong-token-0123456789abcdef"}); code != 404 {
		t.Errorf("draft with a wrong preview token: %d, want 404", code)
	}
	pv := map[string]string{"X-Preview-Token": previewToken}
	if code, body := e.get("/posts/draft", pv); code != 200 || !strings.Contains(body, `"status":"draft"`) {
		t.Errorf("draft in preview: %d %s", code, body)
	}
	if code, body := e.get("/posts/secret", pv); code != 200 || !strings.Contains(body, "Secret body") {
		t.Errorf("private post in preview: %d", code)
	}
}

func TestSeries(t *testing.T) {
	e := setup(t)
	code, body := e.get("/series/pwn-from-scratch", nil)
	if code != 200 {
		t.Fatalf("status %d", code)
	}
	var s seriesResponse
	if err := json.Unmarshal([]byte(body), &s); err != nil {
		t.Fatal(err)
	}
	if len(s.Posts) != 2 || s.Posts[0].Slug != "pub" || s.Total != 3 || len(s.Upcoming) != 1 || s.Upcoming[0].Title != "Soon part" || s.Upcoming[0].Part != 3 {
		t.Errorf("series = %+v", s)
	}
	if strings.Contains(body, "secret description") || strings.Contains(body, "Soon body") {
		t.Error("teasers must only show title, part and date")
	}
	_, post := e.get("/posts/pub", nil)
	if !strings.Contains(post, `"next":{"slug":"next","title":"Next part","part":2}`) || !strings.Contains(post, `"total":3`) || strings.Contains(post, `"prev"`) {
		t.Errorf("series nav = %s", post)
	}
	if code, _ := e.get("/series/nope", nil); code != 404 {
		t.Errorf("unknown series: %d", code)
	}
}

func TestPrivatePost(t *testing.T) {
	e := setup(t)
	code, body := e.get("/posts/secret", nil)
	if code != 403 || strings.Contains(body, "Secret title") || strings.Contains(body, "Secret body") {
		t.Fatalf("locked post: %d %s (must not reveal the title)", code, body)
	}
	if code, _ := e.get("/images/secret/b.png", nil); code != 404 {
		t.Errorf("private image without token: %d", code)
	}
	if code, _ := e.unlock("/posts/secret/unlock", "wrong", "1.1.1.1"); code != 401 {
		t.Errorf("wrong password: %d", code)
	}
	code, body = e.unlock("/posts/secret/unlock", postPassword, "1.1.1.1")
	if code != 200 {
		t.Fatalf("right password: %d %s", code, body)
	}
	tok := map[string]string{"X-Unlock-Token": token(t, body)}
	if code, body := e.get("/posts/secret", tok); code != 200 || !strings.Contains(body, "Secret body") || !strings.Contains(body, `"private":true`) {
		t.Errorf("unlocked: %d %s", code, body)
	}
	if code, body := e.get("/images/secret/b.png", tok); code != 200 || body != "SECRETPNG" {
		t.Errorf("private image with token: %d", code)
	}
	// A post token doesn't open the hidden list.
	if code, _ := e.get("/private", tok); code != 403 {
		t.Errorf("post token on the hidden list: %d, want 403", code)
	}
	// Unlocking a public or missing post is a 404, so it can't be used to probe.
	if code, _ := e.unlock("/posts/pub/unlock", "x", "1.1.1.1"); code != 404 {
		t.Errorf("unlock public post: %d", code)
	}
}

func TestPrivateIndex(t *testing.T) {
	e := setup(t)
	if code, body := e.get("/private", nil); code != 403 || strings.Contains(body, "Secret title") {
		t.Fatalf("locked index: %d %s", code, body)
	}
	code, body := e.unlock("/private/unlock", indexPassword, "2.2.2.2")
	if code != 200 {
		t.Fatalf("unlock index: %d", code)
	}
	code, body = e.get("/private", map[string]string{"X-Unlock-Token": token(t, body)})
	if code != 200 || !strings.Contains(body, "Secret title") || strings.Contains(body, "Secret body") || strings.Contains(body, `"slug":"pub"`) {
		t.Errorf("index: %d %s", code, body)
	}
}

func TestPasswordAttemptsAreRateLimited(t *testing.T) {
	e := setup(t)
	for i := 0; i < 3; i++ {
		if code, _ := e.unlock("/posts/secret/unlock", "wrong", "3.3.3.3"); code != 401 {
			t.Fatalf("attempt %d: %d", i+1, code)
		}
	}
	if code, _ := e.unlock("/posts/secret/unlock", postPassword, "3.3.3.3"); code != 429 {
		t.Errorf("after 3 failures even the right password must wait: %d", code)
	}
	if code, _ := e.unlock("/private/unlock", indexPassword, "3.3.3.3"); code != 429 {
		t.Errorf("the limit covers the hidden list too: %d", code)
	}
	if code, _ := e.unlock("/posts/secret/unlock", postPassword, "4.4.4.4"); code != 200 {
		t.Errorf("another reader: %d", code)
	}
}

func TestPasswordChangeLocksAgain(t *testing.T) {
	e := setup(t)
	_, body := e.unlock("/posts/secret/unlock", postPassword, "5.5.5.5")
	tok := map[string]string{"X-Unlock-Token": token(t, body)}
	file := filepath.Join(e.h.store.Dir(), "secret.md")
	raw, _ := os.ReadFile(file)
	os.WriteFile(file, []byte(strings.Replace(string(raw), postPassword, "new-password", 1)), 0o644)
	e.h.store.CheckEvery = 0
	if code, _ := e.get("/posts/secret", tok); code != 403 {
		t.Errorf("old token after a password change: %d, want 403", code)
	}
}

func TestImages(t *testing.T) {
	e := setup(t)
	if code, body := e.get("/images/pub/a.png", nil); code != 200 || body != "PNGDATA" {
		t.Errorf("public image: %d", code)
	}
	for _, p := range []string{"/images/pub/x.svg", "/images/pub/../secret/b.png", "/images/pub/missing.png", "/images/..%2fsecret.md", "/images/pub/.hidden.png"} {
		if code, _ := e.get(p, nil); code != 404 {
			t.Errorf("%s: %d, want 404", p, code)
		}
	}
}

func TestReady(t *testing.T) {
	e := setup(t)
	if code, _ := e.get("/ready", nil); code != 200 {
		t.Errorf("ready: %d", code)
	}
}

package content

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func post(t *testing.T, stem, front string) *Post {
	t.Helper()
	p, err := ParsePost(stem, []byte("---\n"+front+"\n---\n\nHello world.\n"))
	if err != nil {
		t.Fatalf("ParsePost(%s): %v", stem, err)
	}
	return p
}

func TestParsePostRejects(t *testing.T) {
	cases := map[string]string{
		"slug mismatch":        "title: A\nslug: other\ndate: 2021-01-01",
		"no title":             "date: 2021-01-01",
		"no date":              "title: A",
		"bad date":             "title: A\ndate: 01/02/2021",
		"publish_at no zone":   "title: A\npublish_at: 2027-02-01T19:00:00",
		"private, no password": "title: A\ndate: 2021-01-01\naccess: private",
		"unknown access":       "title: A\ndate: 2021-01-01\naccess: friends",
		"typo in publish_at":   "title: A\ndate: 2021-01-01\npublish-at: 2027-02-01T19:00:00+07:00",
		"typo in access":       "title: A\ndate: 2021-01-01\nacess: private\npassword: p",
		"negative part":        "title: A\ndate: 2021-01-01\npart: -1",
	}
	for name, front := range cases {
		if _, err := ParsePost("a", []byte("---\n"+front+"\n---\nbody\n")); err == nil {
			t.Errorf("%s: expected an error", name)
		}
	}
	if _, err := ParsePost("a", []byte("no front matter")); err == nil {
		t.Error("missing front matter: expected an error")
	}
	if _, err := ParsePost("series", []byte("---\ntitle: A\ndate: 2021-01-01\n---\n")); err == nil {
		t.Error("reserved slug: expected an error")
	}
	if _, err := ParsePost("Bad_Slug", []byte("---\ntitle: A\ndate: 2021-01-01\n---\n")); err == nil {
		t.Error("bad slug: expected an error")
	}
}

func TestParsePostFields(t *testing.T) {
	p, err := ParsePost("a", []byte("\ufeff---\r\ntitle: \"A: b\"\r\ndate: 2021-03-14\r\nseries: NahamCon CTF 2021\r\ntags: [pwn, rop]\r\n---\r\n\r\nBody\r\n"))
	if err != nil {
		t.Fatal(err)
	}
	if p.Title != "A: b" || p.SeriesSlug != "nahamcon-ctf-2021" || len(p.Tags) != 2 || p.Body != "Body\n" || p.Access != AccessPublic || p.Author == "" {
		t.Errorf("unexpected post: %+v", p)
	}
	s := post(t, "s", "title: S\npublish_at: 2027-02-01T19:00:00+07:00")
	if s.Date != "2027-02-01" || s.PublishTime.IsZero() {
		t.Errorf("date should default to publish_at: %q", s.Date)
	}
}

func TestReadingMinutesSkipsCode(t *testing.T) {
	words := strings.Repeat("word ", 440)
	code := "```\n" + strings.Repeat("code ", 5000) + "\n```\n"
	if got := readingMinutes(words + "\n" + code); got != 2 {
		t.Errorf("readingMinutes = %d, want 2", got)
	}
	if got := readingMinutes(""); got != 1 {
		t.Errorf("empty post = %d, want 1", got)
	}
}

func TestSlugify(t *testing.T) {
	for in, want := range map[string]string{"NahamCon CTF 2021": "nahamcon-ctf-2021", "PWN: from scratch!": "pwn-from-scratch", "": ""} {
		if got := Slugify(in); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", in, got, want)
		}
	}
}

var now = time.Date(2027, 1, 15, 12, 0, 0, 0, time.UTC)

func snapshot(posts ...*Post) *Snapshot {
	s := &Snapshot{BySlug: map[string]*Post{}}
	for _, p := range posts {
		s.Posts = append(s.Posts, p)
		s.BySlug[p.Slug] = p
	}
	return s
}

func slugs(ps []*Post) string {
	var out []string
	for _, p := range ps {
		out = append(out, p.Slug)
	}
	return strings.Join(out, ",")
}

func TestVisibility(t *testing.T) {
	pub := post(t, "pub", "title: P\ndate: 2021-01-01")
	draft := post(t, "draft", "title: D\ndate: 2021-01-01\ndraft: true")
	sched := post(t, "sched", "title: S\npublish_at: 2027-02-01T19:00:00+07:00")
	due := post(t, "due", "title: S\npublish_at: 2027-01-15T12:00:00Z") // exactly now: released
	priv := post(t, "priv", "title: X\ndate: 2021-01-01\naccess: private\npassword: hunter2")
	privLater := post(t, "privlater", "title: X\npublish_at: 2027-03-01T00:00:00Z\naccess: private\npassword: p")
	s := snapshot(pub, draft, sched, due, priv, privLater)

	reader := Viewer{Now: now}
	if got := slugs(s.PublicPosts(reader)); got != "pub,due" {
		t.Errorf("public list = %s", got)
	}
	if got := slugs(s.PrivatePosts(reader)); got != "priv" {
		t.Errorf("private list = %s", got)
	}
	for p, want := range map[*Post]bool{pub: true, draft: false, sched: false, due: true, priv: true, privLater: false} {
		if reader.Exists(p) != want {
			t.Errorf("Exists(%s) = %v", p.Slug, !want)
		}
	}
	author := Viewer{Now: now, Preview: true}
	if got := slugs(s.PublicPosts(author)); got != "pub,draft,sched,due" {
		t.Errorf("preview list = %s", got)
	}
	if sched.Status(now) != StatusScheduled || draft.Status(now) != StatusDraft || due.Status(now) != StatusPublished {
		t.Error("wrong status")
	}
}

func TestSeries(t *testing.T) {
	s := snapshot(
		post(t, "p3", "title: Three\nseries: PWN from scratch\npart: 3\npublish_at: 2027-02-01T00:00:00Z"),
		post(t, "p2", "title: Two\nseries: PWN from scratch\npart: 2\ndate: 2027-01-08"),
		post(t, "p1", "title: One\nseries: PWN from scratch\npart: 1\ndate: 2027-01-01"),
		post(t, "p4", "title: Four\nseries: PWN from scratch\npart: 4\npublish_at: 2027-02-08T00:00:00Z"),
		post(t, "pd", "title: Draft\nseries: PWN from scratch\npart: 5\ndate: 2027-01-01\ndraft: true"),
		post(t, "px", "title: Secret\nseries: PWN from scratch\ndate: 2027-01-01\naccess: private\npassword: p"),
	)
	ser := s.SeriesBySlug("pwn-from-scratch", Viewer{Now: now})
	if ser == nil {
		t.Fatal("series not found")
	}
	if got := slugs(ser.Posts); got != "p1,p2" {
		t.Errorf("released parts = %s", got)
	}
	if len(ser.Upcoming) != 2 || ser.Upcoming[0].Title != "Three" || ser.Upcoming[1].Part != 4 {
		t.Errorf("upcoming = %+v", ser.Upcoming)
	}
	if ser.Total != 4 {
		t.Errorf("total = %d, want 4 (drafts and private posts don't count)", ser.Total)
	}
	if prev, next := ser.Neighbours("p1"); prev != nil || next == nil || next.Slug != "p2" {
		t.Errorf("neighbours of p1: %v %v", prev, next)
	}
	if s.SeriesBySlug("nope", Viewer{Now: now}) != nil || s.SeriesBySlug("", Viewer{Now: now}) != nil {
		t.Error("unknown series should be nil")
	}
	// A series with only a draft doesn't exist for readers.
	only := snapshot(post(t, "d", "title: D\nseries: Hidden\ndate: 2021-01-01\ndraft: true"))
	if only.SeriesBySlug("hidden", Viewer{Now: now}) != nil {
		t.Error("draft-only series should be hidden")
	}
}

func TestStoreReloadsAndSkipsBadFiles(t *testing.T) {
	dir := t.TempDir()
	write := func(name, s string) {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(s), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("a.md", "---\ntitle: A\ndate: 2021-01-01\n---\nbody\n")
	write("broken.md", "no front matter")
	write("_notes.md", "ignored")
	store := NewStore(dir, discard())
	store.CheckEvery = 0
	snap, err := store.Get()
	if err != nil {
		t.Fatal(err)
	}
	if len(snap.Posts) != 1 || len(snap.Problems) != 1 || snap.IndexPassword != "" {
		t.Fatalf("posts=%d problems=%v", len(snap.Posts), snap.Problems)
	}
	write("b.md", "---\ntitle: B\ndate: 2021-02-01\n---\nbody\n")
	write(PrivateIndexFile, "password: open-sesame\n")
	snap, _ = store.Get()
	if slugs(snap.Posts) != "b,a" || snap.IndexPassword != "open-sesame" {
		t.Errorf("after reload: %s, index=%q", slugs(snap.Posts), snap.IndexPassword)
	}
}

func TestLoadReadsSubfolders(t *testing.T) {
	dir := t.TempDir()
	write := func(name, s string) {
		p := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(s), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	post := func(title, date string) string { return "---\ntitle: " + title + "\ndate: " + date + "\n---\nbody\n" }
	write("top.md", post("Top", "2021-01-01"))
	write("ctf/nahamcon/the-list.md", post("The List", "2021-03-14"))
	write("pwn-from-scratch/pwn-01.md", "---\ntitle: One\ndate: 2027-01-01\nseries: PWN from scratch\npart: 1\n---\nbody\n")
	write("images/top/notes.md", post("Not a post", "2021-01-01"))       // images/ is never read
	write("_drafts/idea.md", post("Idea", "2021-01-01"))                 // "_" folders are skipped
	write(".git/HEAD.md", post("Git", "2021-01-01"))                     // so are dot folders
	write("pwn-from-scratch/_outline.md", post("Outline", "2021-01-01")) // and "_" files
	write("a/dup.md", post("Dup A", "2021-01-01"))
	write("b/dup.md", post("Dup B", "2021-01-01"))
	write("_private.yaml", "password: pw\n")

	snap, err := Load(dir)
	if err != nil {
		t.Fatal(err)
	}
	if got := slugs(snap.Posts); got != "pwn-01,the-list,top" {
		t.Errorf("posts = %s", got)
	}
	if snap.BySlug["the-list"].File != "ctf/nahamcon/the-list.md" {
		t.Errorf("File = %q", snap.BySlug["the-list"].File)
	}
	if len(snap.Problems) != 1 || !strings.Contains(snap.Problems[0], "a/dup.md, b/dup.md") || snap.BySlug["dup"] != nil {
		t.Errorf("duplicate slugs must both be skipped and reported: %v", snap.Problems)
	}
	if snap.IndexPassword != "pw" {
		t.Error("_private.yaml at the top must still be read")
	}
	if snap.SeriesBySlug("pwn-from-scratch", Viewer{Now: now}) == nil {
		t.Error("series comes from front matter, wherever the file is")
	}

	// A change deep in a subfolder triggers a reload.
	store := NewStore(dir, discard())
	store.CheckEvery = 0
	if _, err := store.Get(); err != nil {
		t.Fatal(err)
	}
	write("pwn-from-scratch/pwn-02.md", "---\ntitle: Two\ndate: 2027-01-08\nseries: PWN from scratch\npart: 2\n---\nbody\n")
	snap, _ = store.Get()
	if snap.BySlug["pwn-02"] == nil {
		t.Error("new file in a subfolder was not picked up")
	}
}

func TestStoreWaitsForContent(t *testing.T) {
	if _, err := NewStore(filepath.Join(t.TempDir(), "missing"), discard()).Get(); err == nil {
		t.Error("expected an error before the folder exists")
	}
}

// TestRealContent loads the actual posts from the content repo, if it's checked out
// next to this one (BLOG_DIR overrides the path). Every post must load.
func TestRealContent(t *testing.T) {
	dir := os.Getenv("BLOG_DIR")
	if dir == "" {
		dir = "../../../../../content/blog"
	}
	if _, err := os.Stat(dir); err != nil {
		t.Skip("content repo not found at", dir)
	}
	snap, err := Load(dir)
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range snap.Problems {
		t.Error(p)
	}
	t.Logf("%d posts loaded from %s", len(snap.Posts), dir)
}

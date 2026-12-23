// Package content loads blog posts (Markdown with YAML front matter) and decides
// who may see them: drafts, scheduled releases and password-protected posts.
package content

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"regexp"
	"strings"
	"time"
	"unicode"

	"gopkg.in/yaml.v3"
)

// Access levels.
const (
	AccessPublic  = "public"
	AccessPrivate = "private"
)

// Meta is a post's front matter. Password never leaves the service: it has no JSON tag
// on any response type, and the handler only ever compares against it.
type Meta struct {
	Title       string   `yaml:"title"`
	Slug        string   `yaml:"slug"`
	Date        string   `yaml:"date"`
	Description string   `yaml:"description"`
	Author      string   `yaml:"author"`
	Series      string   `yaml:"series"`
	Part        int      `yaml:"part"`
	Event       string   `yaml:"event"`
	Category    string   `yaml:"category"`
	Difficulty  string   `yaml:"difficulty"`
	Points      int      `yaml:"points"`
	Solves      int      `yaml:"solves"`
	Tags        []string `yaml:"tags"`
	Draft       bool     `yaml:"draft"`
	PublishAt   string   `yaml:"publish_at"`
	Access      string   `yaml:"access"`
	Password    string   `yaml:"password"`
}

// Post is one parsed post.
type Post struct {
	Meta
	SeriesSlug     string
	PublishTime    time.Time // zero: released as soon as it isn't a draft
	DateTime       time.Time // the date shown on the post
	Body           string    // Markdown without the front matter
	File           string    // path under the blog folder, e.g. "pwn-from-scratch/pwn-01.md"
	ReadingMinutes int
}

var slugRe = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)

// reserved slugs are pages of their own under /blog/, so a post can't use them.
var reserved = map[string]bool{"images": true, "series": true, "private": true, "feed": true, "rss": true}

// ParsePost parses one file. stem is the file name without ".md"; the slug must match it,
// so a URL always maps to exactly one file.
func ParsePost(stem string, raw []byte) (*Post, error) {
	front, body, err := splitFrontMatter(raw)
	if err != nil {
		return nil, err
	}
	// Unknown keys are an error: a typo such as "publish-at" or "acess" would otherwise
	// be ignored and publish a scheduled or private post straight away.
	var m Meta
	dec := yaml.NewDecoder(bytes.NewReader(front))
	dec.KnownFields(true)
	if err := dec.Decode(&m); err != nil && !errors.Is(err, io.EOF) {
		return nil, fmt.Errorf("front matter: %w", err)
	}
	p := &Post{Meta: m, Body: body}
	if err := p.normalize(stem); err != nil {
		return nil, err
	}
	return p, nil
}

func splitFrontMatter(raw []byte) ([]byte, string, error) {
	raw = bytes.TrimPrefix(raw, []byte("\ufeff"))
	raw = bytes.ReplaceAll(raw, []byte("\r\n"), []byte("\n"))
	if !bytes.HasPrefix(raw, []byte("---\n")) {
		return nil, "", errors.New("missing front matter (file must start with ---)")
	}
	rest := raw[4:]
	end := bytes.Index(rest, []byte("\n---\n"))
	if end < 0 {
		if bytes.HasSuffix(rest, []byte("\n---")) {
			return rest[:len(rest)-4], "", nil
		}
		return nil, "", errors.New("front matter is not closed with ---")
	}
	return rest[:end], strings.TrimLeft(string(rest[end+5:]), "\n"), nil
}

func (p *Post) normalize(stem string) error {
	p.Title = strings.TrimSpace(p.Title)
	if p.Title == "" {
		return errors.New("title is required")
	}
	if p.Slug == "" {
		p.Slug = stem
	}
	if p.Slug != stem {
		return fmt.Errorf("slug %q must match the file name %q", p.Slug, stem+".md")
	}
	if !slugRe.MatchString(p.Slug) {
		return fmt.Errorf("slug %q: use lowercase letters, digits and single hyphens", p.Slug)
	}
	if reserved[p.Slug] {
		return fmt.Errorf("slug %q is reserved for a page of the blog", p.Slug)
	}

	if p.PublishAt != "" {
		t, err := time.Parse(time.RFC3339, p.PublishAt)
		if err != nil {
			return fmt.Errorf("publish_at %q: use a full time with a zone, e.g. 2027-02-01T19:00:00+07:00", p.PublishAt)
		}
		p.PublishTime = t
	}
	switch {
	case p.Date != "":
		t, err := time.Parse("2006-01-02", p.Date)
		if err != nil {
			return fmt.Errorf("date %q: use YYYY-MM-DD", p.Date)
		}
		p.DateTime = t
	case !p.PublishTime.IsZero():
		p.DateTime = p.PublishTime
		p.Date = p.PublishTime.Format("2006-01-02")
	default:
		return errors.New("date (or publish_at) is required")
	}

	switch p.Access {
	case "", AccessPublic:
		p.Access = AccessPublic
	case AccessPrivate:
		if p.Password == "" {
			return errors.New("access: private needs a password")
		}
	default:
		return fmt.Errorf("access %q: use public or private", p.Access)
	}

	if p.Part < 0 {
		return errors.New("part must be 1 or more")
	}
	p.Series = strings.TrimSpace(p.Series)
	p.SeriesSlug = Slugify(p.Series)
	if p.Author == "" {
		p.Author = "Fakhrur Razi"
	}
	p.ReadingMinutes = readingMinutes(p.Body)
	return nil
}

// Released reports whether the post is out at time now: not a draft, and its
// publish_at (if any) has passed. Private posts can be released too; they still need
// their password.
func (p *Post) Released(now time.Time) bool {
	return !p.Draft && (p.PublishTime.IsZero() || !now.Before(p.PublishTime))
}

// Scheduled reports whether the post is ready but waiting for its publish_at.
func (p *Post) Scheduled(now time.Time) bool {
	return !p.Draft && !p.PublishTime.IsZero() && now.Before(p.PublishTime)
}

// Private reports whether the post needs a password.
func (p *Post) Private() bool { return p.Access == AccessPrivate }

// Slugify turns a series name into a URL segment: "NahamCon CTF 2021" -> "nahamcon-ctf-2021".
func Slugify(s string) string {
	var b strings.Builder
	dash := false
	for _, r := range strings.ToLower(s) {
		switch {
		case r < unicode.MaxASCII && (unicode.IsLetter(r) || unicode.IsDigit(r)):
			b.WriteRune(r)
			dash = false
		case b.Len() > 0 && !dash:
			b.WriteByte('-')
			dash = true
		}
	}
	return strings.TrimSuffix(b.String(), "-")
}

// readingMinutes estimates reading time at 220 words a minute, leaving out code blocks
// (people skim them) but counting at least one minute.
func readingMinutes(body string) int {
	words := 0
	inCode := false
	for _, line := range strings.Split(body, "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "```") {
			inCode = !inCode
			continue
		}
		if !inCode {
			words += len(strings.Fields(line))
		}
	}
	return max(1, (words+219)/220)
}

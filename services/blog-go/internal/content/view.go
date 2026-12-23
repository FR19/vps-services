package content

import (
	"sort"
	"time"
)

// Viewer is who is asking. Preview is the author with the preview token: they see
// drafts, scheduled and private posts too, without passwords.
type Viewer struct {
	Now     time.Time
	Preview bool
}

// Status of a post, as shown to an author in preview.
const (
	StatusPublished = "published"
	StatusScheduled = "scheduled"
	StatusDraft     = "draft"
)

func (p *Post) Status(now time.Time) string {
	switch {
	case p.Draft:
		return StatusDraft
	case p.Scheduled(now):
		return StatusScheduled
	default:
		return StatusPublished
	}
}

// Exists reports whether the post exists for this viewer at all. A post that doesn't
// is answered with 404, the same as a slug that was never there.
func (v Viewer) Exists(p *Post) bool {
	return v.Preview || p.Released(v.Now)
}

// Listed reports whether the post appears in the public list, series pages, RSS and
// the sitemap. Private posts never do; they have their own hidden list.
func (v Viewer) Listed(p *Post) bool {
	return v.Exists(p) && !p.Private()
}

// PublicPosts returns the posts in the public list, newest first.
func (s *Snapshot) PublicPosts(v Viewer) []*Post {
	var out []*Post
	for _, p := range s.Posts {
		if v.Listed(p) {
			out = append(out, p)
		}
	}
	return out
}

// PrivatePosts returns released private posts for the hidden list, newest first.
func (s *Snapshot) PrivatePosts(v Viewer) []*Post {
	var out []*Post
	for _, p := range s.Posts {
		if p.Private() && v.Exists(p) {
			out = append(out, p)
		}
	}
	return out
}

// Teaser is an upcoming part: only its title, part number and release time are public.
type Teaser struct {
	Title     string
	Part      int
	PublishAt time.Time
}

// Series is one series as a reader sees it.
type Series struct {
	Name     string
	Slug     string
	Posts    []*Post  // in reading order
	Upcoming []Teaser // scheduled parts, soonest first
	Total    int      // released + scheduled parts, for "Part N of M"
}

// SeriesBySlug returns the series, or nil if this viewer can see nothing in it.
func (s *Snapshot) SeriesBySlug(slug string, v Viewer) *Series {
	var ser *Series
	for _, p := range s.Posts {
		if p.SeriesSlug != slug || slug == "" || p.Private() || p.Draft && !v.Preview {
			continue
		}
		if ser == nil {
			ser = &Series{Name: p.Series, Slug: slug}
		}
		ser.Total++
		switch {
		case v.Listed(p):
			ser.Posts = append(ser.Posts, p)
		case p.Scheduled(v.Now):
			ser.Upcoming = append(ser.Upcoming, Teaser{Title: p.Title, Part: p.Part, PublishAt: p.PublishTime})
		}
	}
	if ser == nil || len(ser.Posts) == 0 && len(ser.Upcoming) == 0 {
		return nil
	}
	sortReadingOrder(ser.Posts)
	sort.SliceStable(ser.Upcoming, func(i, j int) bool {
		a, b := ser.Upcoming[i], ser.Upcoming[j]
		if !a.PublishAt.Equal(b.PublishAt) {
			return a.PublishAt.Before(b.PublishAt)
		}
		return a.Part < b.Part
	})
	return ser
}

// sortReadingOrder puts numbered parts first in order, then the rest oldest first.
func sortReadingOrder(posts []*Post) {
	sort.SliceStable(posts, func(i, j int) bool {
		a, b := posts[i], posts[j]
		if (a.Part > 0) != (b.Part > 0) {
			return a.Part > 0
		}
		if a.Part != b.Part {
			return a.Part < b.Part
		}
		if !a.DateTime.Equal(b.DateTime) {
			return a.DateTime.Before(b.DateTime)
		}
		return a.Slug < b.Slug
	})
}

// Neighbours returns the previous and next post in the post's series (nil at the ends).
func (ser *Series) Neighbours(slug string) (prev, next *Post) {
	for i, p := range ser.Posts {
		if p.Slug != slug {
			continue
		}
		if i > 0 {
			prev = ser.Posts[i-1]
		}
		if i+1 < len(ser.Posts) {
			next = ser.Posts[i+1]
		}
		return prev, next
	}
	return nil, nil
}

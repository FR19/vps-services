package content

import (
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"gopkg.in/yaml.v3"
)

// PrivateIndexFile holds the password for the hidden list of private posts.
const PrivateIndexFile = "_private.yaml"

// Snapshot is one loaded version of the blog folder. It is never changed after loading.
type Snapshot struct {
	Posts         []*Post          // newest first (by date, then slug)
	BySlug        map[string]*Post //
	IndexPassword string           // "" when _private.yaml is missing: the hidden list is off
	Problems      []string         // files that were skipped, with the reason
	LoadedAt      time.Time
}

// Store keeps the blog folder loaded. git-sync publishes every revision in a new
// directory behind a symlink; the store notices when the folder's contents change
// (checked at most every CheckEvery) and reloads. Files that fail to parse are skipped
// and reported; the rest of the blog keeps working.
type Store struct {
	dir        string
	log        *slog.Logger
	CheckEvery time.Duration

	mu        sync.Mutex
	current   *Snapshot
	stamp     string
	checkedAt time.Time
}

func NewStore(dir string, log *slog.Logger) *Store {
	return &Store{dir: dir, log: log, CheckEvery: 2 * time.Second}
}

// Get returns the current snapshot, reloading first if the folder changed.
// It returns an error only if nothing has ever loaded (e.g. git-sync hasn't cloned yet).
func (s *Store) Get() (*Snapshot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	if s.current != nil && now.Sub(s.checkedAt) < s.CheckEvery {
		return s.current, nil
	}
	s.checkedAt = now
	stamp, err := s.fingerprint()
	if err != nil {
		if s.current != nil {
			s.log.Warn("blog folder unreadable, serving last good version", "err", err)
			return s.current, nil
		}
		return nil, err
	}
	if s.current != nil && stamp == s.stamp {
		return s.current, nil
	}
	snap, err := Load(s.dir)
	if err != nil {
		if s.current != nil {
			s.log.Warn("reload failed, serving last good version", "err", err)
			return s.current, nil
		}
		return nil, err
	}
	for _, p := range snap.Problems {
		s.log.Warn("post skipped", "problem", p)
	}
	s.log.Info("blog loaded", "posts", len(snap.Posts), "skipped", len(snap.Problems), "private_index", snap.IndexPassword != "")
	s.current, s.stamp = snap, stamp
	return snap, nil
}

// fingerprint changes whenever a post file is added, removed or modified in any folder,
// including when git-sync points the symlink at a new revision.
func (s *Store) fingerprint() (string, error) {
	resolved, err := filepath.EvalSymlinks(s.dir)
	if err != nil {
		return "", err
	}
	var b strings.Builder
	b.WriteString(resolved)
	err = walkPosts(resolved, func(rel string, d fs.DirEntry) {
		if info, err := d.Info(); err == nil {
			fmt.Fprintf(&b, "|%s:%d:%d", rel, info.Size(), info.ModTime().UnixNano())
		}
	})
	return b.String(), err
}

// walkPosts calls fn for every *.md file under dir, in any subfolder, plus _private.yaml at
// the top. It skips images/, anything starting with "_" or "." (the template, notes, .git),
// and symlinks.
func walkPosts(dir string, fn func(rel string, d fs.DirEntry)) error {
	return filepath.WalkDir(dir, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if path == dir {
			return nil
		}
		rel, _ := filepath.Rel(dir, path)
		rel = filepath.ToSlash(rel)
		name := d.Name()
		if d.IsDir() {
			if rel == "images" || strings.HasPrefix(name, "_") || strings.HasPrefix(name, ".") {
				return filepath.SkipDir
			}
			return nil
		}
		if d.Type()&fs.ModeSymlink != 0 {
			return nil
		}
		if rel == PrivateIndexFile || strings.HasSuffix(name, ".md") && !strings.HasPrefix(name, "_") && !strings.HasPrefix(name, ".") {
			fn(rel, d)
		}
		return nil
	})
}

// Load reads every *.md file under dir, in any subfolder (see walkPosts), plus
// _private.yaml. Folders are only for organising files: a post's URL is its slug, so slugs
// must be unique across all folders. Files that share one are all skipped.
func Load(dir string) (*Snapshot, error) {
	if _, err := os.Stat(dir); err != nil {
		return nil, err
	}
	snap := &Snapshot{BySlug: map[string]*Post{}, LoadedAt: time.Now()}
	files := map[string][]string{} // slug -> files that claim it
	parsed := map[string]*Post{}   // file -> post
	err := walkPosts(dir, func(rel string, _ fs.DirEntry) {
		if rel == PrivateIndexFile {
			return
		}
		raw, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(rel)))
		if err != nil {
			snap.Problems = append(snap.Problems, fmt.Sprintf("%s: %v", rel, err))
			return
		}
		p, err := ParsePost(strings.TrimSuffix(path.Base(rel), ".md"), raw)
		if err != nil {
			snap.Problems = append(snap.Problems, fmt.Sprintf("%s: %v", rel, err))
			return
		}
		p.File = rel
		parsed[rel] = p
		files[p.Slug] = append(files[p.Slug], rel)
	})
	if err != nil {
		return nil, err
	}
	for slug, paths := range files {
		if len(paths) > 1 {
			sort.Strings(paths)
			snap.Problems = append(snap.Problems, fmt.Sprintf("%s: slug %q is used by more than one file, so none of them is published", strings.Join(paths, ", "), slug))
			continue
		}
		p := parsed[paths[0]]
		snap.Posts = append(snap.Posts, p)
		snap.BySlug[p.Slug] = p
	}
	sort.Strings(snap.Problems)
	sort.SliceStable(snap.Posts, func(i, j int) bool {
		a, b := snap.Posts[i], snap.Posts[j]
		if !a.DateTime.Equal(b.DateTime) {
			return a.DateTime.After(b.DateTime)
		}
		return a.Slug < b.Slug
	})

	pw, err := readIndexPassword(filepath.Join(dir, PrivateIndexFile))
	if err != nil {
		snap.Problems = append(snap.Problems, fmt.Sprintf("%s: %v (hidden list is off)", PrivateIndexFile, err))
	}
	snap.IndexPassword = pw
	return snap, nil
}

func readIndexPassword(path string) (string, error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	var cfg struct {
		Password string `yaml:"password"`
	}
	if err := yaml.Unmarshal(raw, &cfg); err != nil {
		return "", err
	}
	if cfg.Password == "" {
		return "", errors.New("password is empty")
	}
	return cfg.Password, nil
}

// Dir is the blog folder the store reads.
func (s *Store) Dir() string { return s.dir }

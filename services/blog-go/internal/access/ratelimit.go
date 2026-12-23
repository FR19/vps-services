package access

import (
	"sync"
	"time"
)

// Limiter allows Max failed password attempts per key (the client IP) in each Window.
// Only failures count, so a reader who types the right password is never slowed down.
// State is in memory: the service runs as one replica, and a restart only resets it.
type Limiter struct {
	Max    int
	Window time.Duration

	mu      sync.Mutex
	entries map[string]*window
}

type window struct {
	start    time.Time
	failures int
}

func NewLimiter(max int, w time.Duration) *Limiter {
	return &Limiter{Max: max, Window: w, entries: map[string]*window{}}
}

// Allow reports whether key may try a password now. If not, retry is how long to wait.
func (l *Limiter) Allow(key string, now time.Time) (ok bool, retry time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	e := l.entries[key]
	if e == nil || now.Sub(e.start) >= l.Window {
		return true, 0
	}
	if e.failures < l.Max {
		return true, 0
	}
	return false, e.start.Add(l.Window).Sub(now)
}

// Fail records a wrong password for key.
func (l *Limiter) Fail(key string, now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	e := l.entries[key]
	if e == nil || now.Sub(e.start) >= l.Window {
		e = &window{start: now}
		l.entries[key] = e
	}
	e.failures++
	if len(l.entries) > 10000 { // keep memory bounded: drop expired windows
		for k, v := range l.entries {
			if now.Sub(v.start) >= l.Window {
				delete(l.entries, k)
			}
		}
	}
}

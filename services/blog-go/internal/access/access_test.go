package access

import (
	"strings"
	"testing"
	"time"
)

var t0 = time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)

func signer(t *testing.T) *Signer {
	s, err := NewSigner([]byte(strings.Repeat("k", 32)), time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestSignerRejectsShortKey(t *testing.T) {
	if _, err := NewSigner([]byte("short"), time.Hour); err == nil {
		t.Error("expected an error")
	}
}

func TestToken(t *testing.T) {
	s := signer(t)
	tok, exp := s.Issue("post:a", "pw", t0)
	if !exp.Equal(t0.Add(time.Hour)) {
		t.Errorf("expires = %v", exp)
	}
	checks := []struct {
		name  string
		token string
		scope string
		pw    string
		at    time.Time
		want  bool
	}{
		{"valid", tok, "post:a", "pw", t0.Add(59 * time.Minute), true},
		{"expired", tok, "post:a", "pw", t0.Add(time.Hour), false},
		{"other post", tok, "post:b", "pw", t0, false},
		{"password changed", tok, "post:a", "new", t0, false},
		{"empty", "", "post:a", "pw", t0, false},
		{"garbage", "v1.x.y.z", "post:a", "pw", t0, false},
		{"tampered expiry", strings.Replace(tok, ".", ".", 1)[:len(tok)-1] + "A", "post:a", "pw", t0, false},
	}
	for _, c := range checks {
		if got := s.Valid(c.token, c.scope, c.pw, c.at); got != c.want {
			t.Errorf("%s: Valid = %v, want %v", c.name, got, c.want)
		}
	}
	other, _ := NewSigner([]byte(strings.Repeat("z", 32)), time.Hour)
	if other.Valid(tok, "post:a", "pw", t0) {
		t.Error("a token from another key must not be valid")
	}
	// Changing the expiry invalidates the signature.
	parts := strings.Split(tok, ".")
	parts[2] = "9999999999"
	if s.Valid(strings.Join(parts, "."), "post:a", "pw", t0) {
		t.Error("extended expiry must not be valid")
	}
}

func TestPasswordMatches(t *testing.T) {
	if !PasswordMatches("hunter2", "hunter2") || PasswordMatches("hunter", "hunter2") || PasswordMatches("", "") {
		t.Error("PasswordMatches is wrong")
	}
}

func TestLimiter(t *testing.T) {
	l := NewLimiter(3, time.Minute)
	for i := 0; i < 3; i++ {
		if ok, _ := l.Allow("1.2.3.4", t0); !ok {
			t.Fatalf("attempt %d blocked", i+1)
		}
		l.Fail("1.2.3.4", t0)
	}
	ok, retry := l.Allow("1.2.3.4", t0.Add(10*time.Second))
	if ok || retry != 50*time.Second {
		t.Errorf("4th attempt: ok=%v retry=%v", ok, retry)
	}
	if ok, _ := l.Allow("5.6.7.8", t0); !ok {
		t.Error("another IP must not be blocked")
	}
	if ok, _ := l.Allow("1.2.3.4", t0.Add(time.Minute)); !ok {
		t.Error("should be allowed again after the window")
	}
}

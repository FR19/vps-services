// Package access issues and checks unlock tokens for password-protected posts, and
// rate-limits password attempts.
package access

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"strconv"
	"strings"
	"time"
)

// Signer issues tokens that prove a reader entered the right password for one scope:
// "post:<slug>" for a post, or "index" for the hidden list.
//
// A token is "v1.<scope>.<expiry>.<signature>". The signature covers the scope, the
// expiry and the scope's current password, so changing a password in the Markdown
// cancels every token issued for the old one.
type Signer struct {
	key []byte
	TTL time.Duration
}

// MinKeyLen is the shortest signing key accepted (bytes).
const MinKeyLen = 32

func NewSigner(key []byte, ttl time.Duration) (*Signer, error) {
	if len(key) < MinKeyLen {
		return nil, errors.New("token key must be at least 32 bytes")
	}
	return &Signer{key: key, TTL: ttl}, nil
}

// PasswordMatches compares in constant time (hashing first, so lengths don't leak).
func PasswordMatches(given, want string) bool {
	if want == "" {
		return false
	}
	a := sha256.Sum256([]byte(given))
	b := sha256.Sum256([]byte(want))
	return subtle.ConstantTimeCompare(a[:], b[:]) == 1
}

// Issue returns a token for scope, valid until now+TTL.
func (s *Signer) Issue(scope, password string, now time.Time) (token string, expires time.Time) {
	expires = now.Add(s.TTL).Truncate(time.Second)
	exp := strconv.FormatInt(expires.Unix(), 10)
	enc := base64.RawURLEncoding.EncodeToString([]byte(scope))
	return "v1." + enc + "." + exp + "." + s.sign(scope, exp, password), expires
}

// Valid reports whether token unlocks scope, given the scope's current password.
func (s *Signer) Valid(token, scope, password string, now time.Time) bool {
	if token == "" || password == "" {
		return false
	}
	parts := strings.Split(token, ".")
	if len(parts) != 4 || parts[0] != "v1" {
		return false
	}
	gotScope, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil || string(gotScope) != scope {
		return false
	}
	exp, err := strconv.ParseInt(parts[2], 10, 64)
	if err != nil || !now.Before(time.Unix(exp, 0)) {
		return false
	}
	want := s.sign(scope, parts[2], password)
	return hmac.Equal([]byte(parts[3]), []byte(want))
}

func (s *Signer) sign(scope, exp, password string) string {
	pw := hmac.New(sha256.New, s.key)
	pw.Write([]byte("password\x00" + password))
	m := hmac.New(sha256.New, s.key)
	m.Write([]byte("v1\x00" + scope + "\x00" + exp + "\x00"))
	m.Write(pw.Sum(nil))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

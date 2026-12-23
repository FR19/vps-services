package models

import (
	"os"
	"strings"
	"testing"
)

const validCV = `
basic_info:
  first_name: Ada
  last_name: Lovelace
  headline: Engineer
  photo: photo.png
summary: |
  Hello.
links:
  - {label: GitHub, url: "https://github.com/x", icon: github}
experience:
  - company: Acme
    roles:
      - {title: Lead, start_date: "2022-01", current: true}
      - {title: Eng, start_date: "2021-01", end_date: "2021-12"}
awards:
  - year: 2020
    items:
      - {title: CTF, rank: 1}
      - {title: Other CTF, rank: finalist}
`

func TestParseCV_Valid(t *testing.T) {
	cv, err := ParseCV([]byte(validCV))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cv.Summary != "Hello." {
		t.Errorf("summary not trimmed: %q", cv.Summary)
	}
	if got := cv.Awards[0].Items[0].Rank; got != "1" {
		t.Errorf("numeric rank should decode as \"1\", got %q", got)
	}
	if len(cv.Experience[0].Roles) != 2 {
		t.Errorf("expected 2 roles, got %d", len(cv.Experience[0].Roles))
	}
}

func TestParseCV_Invalid(t *testing.T) {
	cases := map[string]struct{ yaml, wantErr string }{
		"unknown field (typo)": {
			yaml:    "basic_info: {first_name: A, last_name: B}\nsumary: oops\n",
			wantErr: "field sumary not found",
		},
		"missing name": {
			yaml:    "basic_info: {first_name: A}\n",
			wantErr: "first_name and last_name are required",
		},
		"bad rank": {
			yaml:    "basic_info: {first_name: A, last_name: B}\nawards: [{year: 2020, items: [{title: X, rank: 4}]}]\n",
			wantErr: `invalid rank "4"`,
		},
		"photo path traversal": {
			yaml:    "basic_info: {first_name: A, last_name: B, photo: ../../etc/passwd}\n",
			wantErr: "plain file name",
		},
		"non-https link": {
			yaml:    "basic_info: {first_name: A, last_name: B}\nlinks: [{label: X, url: 'javascript:alert(1)'}]\n",
			wantErr: "must start with https://",
		},
		"current role with end date": {
			yaml:    "basic_info: {first_name: A, last_name: B}\nexperience: [{company: C, roles: [{title: T, start_date: '2020', current: true, end_date: '2021'}]}]\n",
			wantErr: "current role cannot have end_date",
		},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := ParseCV([]byte(tc.yaml))
			if err == nil || !strings.Contains(err.Error(), tc.wantErr) {
				t.Fatalf("want error containing %q, got %v", tc.wantErr, err)
			}
		})
	}
}

// TestParseCV_RealContent validates the real content repo file when
// CV_FILE is set, e.g. CV_FILE=../../../../content/cv/cv.yaml go test ./...
func TestParseCV_RealContent(t *testing.T) {
	path := os.Getenv("CV_FILE")
	if path == "" {
		t.Skip("CV_FILE not set")
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	cv, err := ParseCV(data)
	if err != nil {
		t.Fatalf("real cv.yaml is invalid: %v", err)
	}
	t.Logf("ok: %d companies, %d engagements, %d award years, %d links",
		len(cv.Experience), len(cv.Engagements), len(cv.Awards), len(cv.Links))
}

func TestValidate_Photos(t *testing.T) {
	base := "basic_info: {first_name: A, last_name: B, "
	if _, err := ParseCV([]byte(base + "photo: a.png, photos: [b.png]}\n")); err != nil {
		t.Errorf("valid photos rejected: %v", err)
	}
	for name, y := range map[string]string{
		"path in photos":       base + "photo: a.png, photos: [../x.png]}\n",
		"photos without photo": base + "photos: [b.png]}\n",
	} {
		if _, err := ParseCV([]byte(y)); err == nil {
			t.Errorf("%s: want an error", name)
		}
	}
}

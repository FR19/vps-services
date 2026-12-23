// Package models defines the CV schema shared by content/cv/cv.yaml (input)
// and the /cv JSON API (output).
package models

import (
	"bytes"
	"errors"
	"fmt"
	"strings"

	"gopkg.in/yaml.v3"
)

type CV struct {
	BasicInfo      BasicInfo       `yaml:"basic_info" json:"basic_info"`
	Summary        string          `yaml:"summary" json:"summary"`
	Links          []Link          `yaml:"links" json:"links"`
	Experience     []Company       `yaml:"experience" json:"experience"`
	Engagements    []Engagement    `yaml:"engagements" json:"engagements"`
	Awards         []AwardYear     `yaml:"awards" json:"awards"`
	Certifications []Certification `yaml:"certifications" json:"certifications"`
	Skills         []SkillGroup    `yaml:"skills" json:"skills"`
	Projects       []Project       `yaml:"projects" json:"projects"`
	Education      []Education     `yaml:"education" json:"education"`
	Languages      []Language      `yaml:"languages" json:"languages"`
}

type BasicInfo struct {
	FirstName string   `yaml:"first_name" json:"first_name"`
	LastName  string   `yaml:"last_name" json:"last_name"`
	Headline  string   `yaml:"headline" json:"headline"`
	Roles     []string `yaml:"roles" json:"roles"`
	Location  string   `yaml:"location" json:"location"`
	// Photo is a file name inside the CV directory, served at /cv/photo.
	Photo string `yaml:"photo" json:"photo,omitempty"`
	// PhotoVersion is a short hash of the photo file, set by the service (not YAML).
	PhotoVersion string `yaml:"-" json:"photo_version,omitempty"`
	// Photos are more portraits (file names in the CV directory) shown in rotation after Photo.
	Photos []string `yaml:"photos" json:"-"`
	// Portraits lists every portrait that exists on disk, Photo first, set by the service.
	// Portrait i is served at /cv/photo?i=<i>.
	Portraits []Portrait `yaml:"-" json:"portraits,omitempty"`
}

// Portrait is one servable portrait. Version is a short hash of the file: it changes with the file.
type Portrait struct {
	Version string `json:"version"`
}

type Link struct {
	Label string `yaml:"label" json:"label"`
	URL   string `yaml:"url" json:"url"`
	Icon  string `yaml:"icon" json:"icon"`
}

type Company struct {
	Company  string `yaml:"company" json:"company"`
	Location string `yaml:"location" json:"location,omitempty"`
	Roles    []Role `yaml:"roles" json:"roles"`
}

type Role struct {
	Title      string   `yaml:"title" json:"title"`
	StartDate  string   `yaml:"start_date" json:"start_date"`
	EndDate    string   `yaml:"end_date" json:"end_date,omitempty"`
	Current    bool     `yaml:"current" json:"current"`
	Highlights []string `yaml:"highlights" json:"highlights"`
}

type Engagement struct {
	Sector  string   `yaml:"sector" json:"sector"`
	Type    string   `yaml:"type" json:"type"`
	Scope   []string `yaml:"scope" json:"scope"`
	Summary string   `yaml:"summary" json:"summary"`
	Via     string   `yaml:"via" json:"via,omitempty"`
}

type AwardYear struct {
	Year  int     `yaml:"year" json:"year"`
	Items []Award `yaml:"items" json:"items"`
}

// Rank is "1", "2", "3" for podium finishes, or "finalist" / "honorable".
type Rank string

var validRanks = map[Rank]bool{"1": true, "2": true, "3": true, "finalist": true, "honorable": true}

type Award struct {
	Title string `yaml:"title" json:"title"`
	Rank  Rank   `yaml:"rank" json:"rank"`
	// Writeup is an optional blog tag linking to related write-ups.
	Writeup string `yaml:"writeup" json:"writeup,omitempty"`
}

type Certification struct {
	Name       string `yaml:"name" json:"name"`
	Short      string `yaml:"short" json:"short,omitempty"`
	Issuer     string `yaml:"issuer" json:"issuer"`
	Date       string `yaml:"date" json:"date"`
	Credential string `yaml:"credential" json:"credential,omitempty"`
	URL        string `yaml:"url" json:"url,omitempty"`
}

type SkillGroup struct {
	Group string   `yaml:"group" json:"group"`
	Items []string `yaml:"items" json:"items"`
}

type Project struct {
	Name         string   `yaml:"name" json:"name"`
	Description  string   `yaml:"description" json:"description"`
	Technologies []string `yaml:"technologies" json:"technologies"`
	Link         string   `yaml:"link" json:"link,omitempty"`
	Repo         string   `yaml:"repo" json:"repo,omitempty"`
}

type Education struct {
	School    string `yaml:"school" json:"school"`
	Degree    string `yaml:"degree" json:"degree"`
	Field     string `yaml:"field" json:"field"`
	StartDate string `yaml:"start_date" json:"start_date,omitempty"`
	EndDate   string `yaml:"end_date" json:"end_date,omitempty"`
}

type Language struct {
	Name  string `yaml:"name" json:"name"`
	Level string `yaml:"level" json:"level"`
}

// ParseCV decodes and validates CV YAML. Unknown keys are rejected so that
// typos in the content repo surface as errors instead of silently vanishing.
func ParseCV(data []byte) (*CV, error) {
	dec := yaml.NewDecoder(bytes.NewReader(data))
	dec.KnownFields(true)

	var cv CV
	if err := dec.Decode(&cv); err != nil {
		return nil, fmt.Errorf("decode cv yaml: %w", err)
	}
	if err := cv.Validate(); err != nil {
		return nil, err
	}
	cv.normalize()
	return &cv, nil
}

// Validate checks the fields the frontend relies on.
func (cv *CV) Validate() error {
	var errs []error
	if cv.BasicInfo.FirstName == "" || cv.BasicInfo.LastName == "" {
		errs = append(errs, errors.New("basic_info.first_name and last_name are required"))
	}
	if strings.ContainsAny(cv.BasicInfo.Photo, `/\`) {
		errs = append(errs, errors.New("basic_info.photo must be a plain file name"))
	}
	for i, p := range cv.BasicInfo.Photos {
		if p == "" || strings.ContainsAny(p, `/\`) {
			errs = append(errs, fmt.Errorf("basic_info.photos[%d] must be a plain file name", i))
		}
	}
	if len(cv.BasicInfo.Photos) > 0 && cv.BasicInfo.Photo == "" {
		errs = append(errs, errors.New("basic_info.photos needs basic_info.photo (the main portrait)"))
	}
	for i, l := range cv.Links {
		if !strings.HasPrefix(l.URL, "https://") {
			errs = append(errs, fmt.Errorf("links[%d] (%s): url must start with https://", i, l.Label))
		}
	}
	for i, c := range cv.Experience {
		if len(c.Roles) == 0 {
			errs = append(errs, fmt.Errorf("experience[%d] (%s): at least one role is required", i, c.Company))
		}
		for j, r := range c.Roles {
			if r.StartDate == "" {
				errs = append(errs, fmt.Errorf("experience[%d].roles[%d]: start_date is required", i, j))
			}
			if r.Current && r.EndDate != "" {
				errs = append(errs, fmt.Errorf("experience[%d].roles[%d]: current role cannot have end_date", i, j))
			}
		}
	}
	for _, y := range cv.Awards {
		for j, a := range y.Items {
			if !validRanks[a.Rank] {
				errs = append(errs, fmt.Errorf("awards[%d].items[%d] (%s): invalid rank %q", y.Year, j, a.Title, a.Rank))
			}
		}
	}
	return errors.Join(errs...)
}

// normalize trims the trailing newlines YAML block scalars leave behind.
func (cv *CV) normalize() {
	cv.Summary = strings.TrimSpace(cv.Summary)
	for i := range cv.Projects {
		cv.Projects[i].Description = strings.TrimSpace(cv.Projects[i].Description)
	}
}

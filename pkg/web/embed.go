package web

import (
	"embed"
	"io/fs"
)

//go:embed static
var embeddedFiles embed.FS

// MustStaticFS returns the game assets embedded in the server binary.
func MustStaticFS() fs.FS {
	files, err := fs.Sub(embeddedFiles, "static")
	if err != nil {
		panic(err)
	}
	return files
}

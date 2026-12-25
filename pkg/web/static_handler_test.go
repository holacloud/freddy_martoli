package web

import (
	"compress/gzip"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEmbeddedGame(t *testing.T) {
	handler := StaticHandler()
	for _, tc := range []struct{ path, contentType, content string }{
		{"/", "text/html", "Freddy Martoli"},
		{"/js/game.js", "javascript", "AlienClase1"},
		{"/css/style.css", "text/css", "Pixelify"},
		{"/js/freddySprite.js", "javascript", "FreddySprite"},
		{"/js/freddyCapasV2.js", "javascript", "FREDDY_LAYERS_V2"},
		{"/js/freddyAnchors.js", "javascript", "FREDDY_ANCHORS"},
		{"/js/inventario.js", "javascript", "Inventario"},
		{"/js/equipoVisual.js", "javascript", "EquipoVisual"},
		{"/js/alienClase1.js", "javascript", "AlienClase1"},
		{"/js/nivel1.js", "javascript", "Nivel1Visual"},
		{"/js/nivel1Datos.js", "javascript", "Nivel1Datos"},
		{"/js/gorilaMecatronico.js", "javascript", "GorilaMecatronico"},
		{"/js/salidaNave.js", "javascript", "SalidaNave"},
		{"/js/efectos.js", "javascript", "Efectos"},
		{"/js/sonido.js", "javascript", "Sonido"},
		{"/audio/medusa.mp3", "audio/mpeg", "ID3"},
		{"/audio/muerte.mp3", "audio/mpeg", "ID3"},
		{"/audio/lava.mp3", "audio/mpeg", "ID3"},
		{"/effects/llamarada.png", "image/png", "PNG"},
		{"/levels/nivel1/espacio.png", "image/png", "PNG"},
		{"/levels/nivel1/nubes.png", "image/png", "PNG"},
		{"/levels/nivel1/montanas.png", "image/png", "PNG"},
		{"/levels/nivel1/mesetas.png", "image/png", "PNG"},
		{"/levels/nivel1/rocas.png", "image/png", "PNG"},
		{"/levels/nivel1/primer-plano.png", "image/png", "PNG"},
		{"/levels/nivel1/cueva.png", "image/png", "PNG"},
		{"/levels/nivel1/suelo.png", "image/png", "PNG"},
		{"/levels/nivel1/superficie.png", "image/png", "PNG"},
		{"/levels/nivel1/lava.png", "image/png", "PNG"},
		{"/levels/nivel1/nave-salida.png", "image/png", "PNG"},
		{"/sprites/alien-clase-1.png", "image/png", "PNG"},
		{"/sprites/gorila-mecatronico.png", "image/png", "PNG"},
		{"/sprites/freddy-2d-0.png", "image/png", "PNG"},
		{"/sprites/freddy-2d-1.png", "image/png", "PNG"},
		{"/sprites/freddy-2d-2.png", "image/png", "PNG"},
		{"/sprites/freddy-2d-equipo.png", "image/png", "PNG"},
		{"/sprites/freddy-capas-v2-0.png", "image/png", "PNG"},
		{"/sprites/freddy-capas-v2-6.png", "image/png", "PNG"},
		{"/equipo/navaja.svg", "image/svg+xml", "<svg"},
		{"/equipo/pistola.png", "image/png", "PNG"},
		{"/equipo/espada.png", "image/png", "PNG"},
		{"/equipo/jetpack.png", "image/png", "PNG"},
		{"/equipo/llama.png", "image/png", "PNG"},
		{"/fonts/pixelify-sans-latin.woff2", "font/woff2", "wOF2"},
	} {
		t.Run(tc.path, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tc.path, nil)
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, req)
			if rec.Code != http.StatusOK || !strings.Contains(rec.Header().Get("Content-Type"), tc.contentType) || !strings.Contains(rec.Body.String(), tc.content) {
				t.Fatalf("%s: status=%d type=%q", tc.path, rec.Code, rec.Header().Get("Content-Type"))
			}
		})
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/missing.js", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("missing asset: got %d", rec.Code)
	}
}

func TestGameUsesOnlyThe2DCharacter(t *testing.T) {
	handler := StaticHandler()
	page := httptest.NewRecorder()
	handler.ServeHTTP(page, httptest.NewRequest(http.MethodGet, "/", nil))
	for _, obsolete := range []string{"visualToggle", "visualStyle", "GLTFLoader", "freddyAvatar.js"} {
		if strings.Contains(page.Body.String(), obsolete) {
			t.Errorf("the game page still references %q", obsolete)
		}
	}
	for _, obsolete := range []string{"/js/freddyAvatar.js", "/models/freddy.glb"} {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, obsolete, nil))
		if rec.Code != http.StatusNotFound {
			t.Errorf("%s: expected 404, got %d", obsolete, rec.Code)
		}
	}
}

func TestCompressedGame(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/js/game.js", nil)
	req.Header.Set("Accept-Encoding", "gzip")
	rec := httptest.NewRecorder()
	StaticHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || rec.Header().Get("Content-Encoding") != "gzip" {
		t.Fatalf("unexpected response: %d %v", rec.Code, rec.Header())
	}
	zr, err := gzip.NewReader(rec.Body)
	if err != nil {
		t.Fatal(err)
	}
	defer zr.Close()
	body, err := io.ReadAll(zr)
	if err != nil || !strings.Contains(string(body), "AlienClase1") {
		t.Fatalf("invalid compressed asset: %v", err)
	}
}

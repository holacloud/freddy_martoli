package main

import (
	"context"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"freddy/pkg/web"
	"github.com/fulldump/goconfig"
)

type Config struct {
	Addr string `usage:"Address to listen on"`
}

func main() {
	config := &Config{Addr: ":8080"}
	goconfig.Read(config)
	server := &http.Server{
		Addr:              config.Addr,
		Handler:           web.StaticHandler(),
		ReadHeaderTimeout: 10 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		log.Println("Shutting down server gracefully")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			log.Printf("Server shutdown error: %v", err)
		}
	}()
	log.Println("Freddy Martoli server started on", config.Addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

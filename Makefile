.PHONY: build run dev test clean install

build:
	go build -o bin/server ./cmd/server

run: build
	./bin/server

dev:
	go run ./cmd/server

test:
	go test ./...
	node --test test/js/*.test.js

install:
	go mod download

clean:
	rm -rf bin/

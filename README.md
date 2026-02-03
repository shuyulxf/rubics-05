# Flight-Collision-Tracker (Go, Kafka, WebSockets)

This project is a distributed flight tracking and collision detection system built in Go. It ingests real-time data from OpenSky, publishes it to Kafka, detects potential flight collisions, and streams updates to a React frontend via WebSockets.


How to run:

Prereq: 
- Go 1.21+
- Docker + Docker Compose

docker-compose up -d

1. Run the ingestor (go run cmd/ingestor/main.go)
2. Run the consumer (go run cmd/consumer/main.go)
3. Run the WebSocket server (go run cmd/wsserver/main.go)


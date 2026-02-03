package main

import (
    "context"
    "encoding/json"
    "log"
    "math"
    "net/http"
    "os"
    "os/signal"
    "sync"
    "syscall"
    "time"
    "github.com/gorilla/websocket"
    "github.com/segmentio/kafka-go"
    "regexp"
    "strings"
    "unicode"
)

// --- Flight Data Types and Cache ---

type FlightUpdate struct {
    ICAO24    string  `json:"icao24"`
    Callsign  string  `json:"callsign"`
    Origin    string  `json:"origin_country"`
    Latitude  float64 `json:"lat"`
    Longitude float64 `json:"lon"`
    Altitude  float64 `json:"alt_m"`
    Velocity  float64 `json:"velocity"`
    Heading   float64 `json:"heading"`
    VertRate  float64 `json:"vertical_rate"`
    Timestamp int64   `json:"timestamp"`
}

type CollisionAlert struct {
    FlightA   FlightUpdate `json:"flight_a"`
    FlightB   FlightUpdate `json:"flight_b"`
    Distance  float64      `json:"distance_nm"`
    AltDiff   float64      `json:"altitude_diff_ft"`
    Timestamp int64        `json:"timestamp"`
}

type WebSocketMessage struct {
    Type      string           `json:"type"`
    Flights   []FlightUpdate   `json:"flights,omitempty"`
    Collision *CollisionAlert  `json:"collision,omitempty"`
}

var (
    flightCache = make(map[string]FlightUpdate)
    cacheMutex  = &sync.RWMutex{}
)

var (
    changedFlights   = make(map[string]FlightUpdate)
    changedFlightsMu sync.Mutex
)

// --- WebSocket Server ---

var (
    upgrader  = websocket.Upgrader{
        ReadBufferSize:  1024,
        WriteBufferSize: 1024,
        CheckOrigin:     func(r *http.Request) bool { return true },
    }
    clients   = make(map[*websocket.Conn]bool)
    clientsMu sync.Mutex
)

func handleWebSocket(w http.ResponseWriter, r *http.Request) {
    conn, err := upgrader.Upgrade(w, r, nil)
    if err != nil {
        log.Printf("WebSocket upgrade failed: %v", err)
        return
    }
    defer conn.Close()

    clientsMu.Lock()
    clients[conn] = true
    clientsMu.Unlock()
    log.Printf("New client connected: %s", conn.RemoteAddr())

    // Send initial data to new client
    cacheMutex.RLock()
    if len(flightCache) > 0 {
        initialFlights := make([]FlightUpdate, 0, len(flightCache))
        for _, flight := range flightCache {
            initialFlights = append(initialFlights, flight)
        }
        
        msg := WebSocketMessage{
            Type:    "batch_update",
            Flights: initialFlights,
        }
        
        if data, err := json.Marshal(msg); err == nil {
            conn.WriteMessage(websocket.TextMessage, data)
        }
    }
    cacheMutex.RUnlock()

    // Keep connection alive and handle disconnection
    for {
        if _, _, err := conn.NextReader(); err != nil {
            clientsMu.Lock()
            delete(clients, conn)
            clientsMu.Unlock()
            log.Printf("Client disconnected: %s", conn.RemoteAddr())
            break
        }
    }
}

func broadcastToClients(message WebSocketMessage) {
    data, err := json.Marshal(message)
    if err != nil {
        log.Printf("JSON marshal error: %v", err)
        return
    }

    clientsMu.Lock()
    defer clientsMu.Unlock()
    
    for client := range clients {
        if err := client.WriteMessage(websocket.TextMessage, data); err != nil {
            log.Printf("WebSocket write error: %v", err)
            client.Close()
            delete(clients, client)
        }
    }
}

func sendChangedFlightUpdates() {
    changedFlightsMu.Lock()
    if len(changedFlights) == 0 {
        changedFlightsMu.Unlock()
        return
    }

    updates := make([]FlightUpdate, 0, len(changedFlights))
    for _, f := range changedFlights {
        updates = append(updates, f)
    }
    changedFlights = make(map[string]FlightUpdate) // reset buffer
    changedFlightsMu.Unlock()

    log.Printf("Broadcasting %d flight updates to %d clients", len(updates), len(clients))
    
    message := WebSocketMessage{
        Type:    "flight_update",
        Flights: updates,
    }
    
    broadcastToClients(message)
}

func startWebSocketServer() {
    // Start the batch update sender
    go func() {
        ticker := time.NewTicker(1 * time.Second)
        defer ticker.Stop()

        for range ticker.C {
            sendChangedFlightUpdates()
        }
    }()

    http.HandleFunc("/ws", handleWebSocket)
    
    // Add a health check endpoint
    http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
        cacheMutex.RLock()
        count := len(flightCache)
        cacheMutex.RUnlock()
        
        clientsMu.Lock()
        clientCount := len(clients)
        clientsMu.Unlock()
        
        w.Header().Set("Content-Type", "application/json")
        json.NewEncoder(w).Encode(map[string]interface{}{
            "status": "ok",
            "flights_tracked": count,
            "connected_clients": clientCount,
        })
    })
    
    log.Println("WebSocket server starting on :8080")
    log.Fatal(http.ListenAndServe(":8080", nil))
}

// --- Kafka Consumer ---

const (
    cacheCleanupInterval = 5 * time.Minute
    flightMaxAge         = 15 * time.Minute
)

func startKafkaConsumer(ctx context.Context, broker, topic string) {
    log.Printf("Connecting to Kafka broker: %s, topic: %s", broker, topic)
    
    conn, err := kafka.DialLeader(ctx, "tcp", broker, topic, 0)
    if err != nil {
        log.Fatalf("Failed to connect to Kafka: %v", err)
    }

    partitions, err := conn.ReadPartitions()
    if err != nil {
        log.Fatalf("Failed to get partitions: %v", err)
    }
    log.Printf("Found %d partitions for topic %s", len(partitions), topic)
    conn.Close()

    for _, partition := range partitions {
        log.Printf("Starting reader for partition %d", partition.ID)
        go readPartition(ctx, broker, topic, partition.ID)
    }
}

func readPartition(ctx context.Context, broker, topic string, partition int) {
    r := kafka.NewReader(kafka.ReaderConfig{
        Brokers:     []string{broker},
        Topic:       topic,
        Partition:   partition,
        MinBytes:    1e3,
        MaxBytes:    10e6,
        StartOffset: kafka.LastOffset,
        MaxWait:     1 * time.Second,
    })
    defer r.Close()

    log.Printf("Partition %d reader started", partition)

    for {
        select {
        case <-ctx.Done():
            return
        default:
            m, err := r.ReadMessage(ctx)
            if err != nil {
                if ctx.Err() != nil {
                    return
                }
                log.Printf("Partition %d read error: %v", partition, err)
                time.Sleep(1 * time.Second)
                continue
            }
            
            raw := cleanJSON(m.Value)

            var update FlightUpdate
            if err := json.Unmarshal(raw, &update); err != nil {
                log.Printf("Unmarshal error after cleaning: %v; raw=%q", err, string(raw))
                continue
            }

            if !isValidCoordinate(update.Latitude, update.Longitude) {
                log.Printf("Invalid coordinates for flight %s: lat=%f, lon=%f", update.ICAO24, update.Latitude, update.Longitude)
                continue
            }

            changed := false

            cacheMutex.Lock()
            prev, exists := flightCache[update.ICAO24]
            if !exists ||
                prev.Latitude != update.Latitude ||
                prev.Longitude != update.Longitude ||
                prev.Heading != update.Heading ||
                prev.Altitude != update.Altitude {

                flightCache[update.ICAO24] = update
                changed = true
            }
            cacheMutex.Unlock()

            if changed {
                changedFlightsMu.Lock()
                changedFlights[update.ICAO24] = update
                changedFlightsMu.Unlock()
                
                // Check for collisions with this updated flight
                checkCollisions(update)
            }
        }
    }
}


func checkCollisions(update FlightUpdate) {
    cacheMutex.RLock()
    defer cacheMutex.RUnlock()
    
    for id, otherFlight := range flightCache {
        if id == update.ICAO24 {
            continue
        }
        
        if isPotentialCollision(update, otherFlight) {
            distance := calculateDistance(update.Latitude, update.Longitude, 
                                         otherFlight.Latitude, otherFlight.Longitude)
            
            // Convert vertical distance to kilometers for consistent units
            altDiffKm := math.Abs(update.Altitude - otherFlight.Altitude) / 1000.0
            
            alert := CollisionAlert{
                FlightA:   update,
                FlightB:   otherFlight,
                Distance:  distance, 
                AltDiff:   altDiffKm * 1000.0, 
                Timestamp: time.Now().Unix(),
            }
            
            message := WebSocketMessage{
                Type:      "collision_alert",
                Collision: &alert,
            }
            
            log.Printf("COLLISION DETECTED: Flight %s (%.6f, %.6f) and Flight %s (%.6f, %.6f) - Horizontal distance: %.2f km, Vertical distance: %.2f km",
                update.ICAO24, update.Latitude, update.Longitude,
                otherFlight.ICAO24, otherFlight.Latitude, otherFlight.Longitude,
                distance, altDiffKm)
            
            broadcastToClients(message)
        }
    }
}

func isPotentialCollision(a, b FlightUpdate) bool {
    // Quick coordinate difference check before expensive Haversine calculation
    latDiff := math.Abs(a.Latitude - b.Latitude)
    lonDiff := math.Abs(a.Longitude - b.Longitude)
    
    // Skip Haversine if coordinate differences are too large (roughly > 8km)
    if latDiff > 0.072 || lonDiff > 0.072 {
        return false
    }
    
    // Check vertical separation first (cheaper calculation)
    verticalDistanceM := math.Abs(a.Altitude - b.Altitude)
    if verticalDistanceM > 3000.0 {
        return false
    }
    
    // Calculate precise horizontal distance using Haversine formula
    horizontalDistanceKm := calculateDistance(a.Latitude, a.Longitude, b.Latitude, b.Longitude)
    return horizontalDistanceKm <= 8.0
}

// Helper function to calculate distance between two points using Haversine formula
func calculateDistance(lat1, lon1, lat2, lon2 float64) float64 {
    const earthRadiusKm = 6371.0
    
    // Convert degrees to radians
    lat1Rad := lat1 * math.Pi / 180.0
    lon1Rad := lon1 * math.Pi / 180.0
    lat2Rad := lat2 * math.Pi / 180.0
    lon2Rad := lon2 * math.Pi / 180.0
    
    // Haversine formula for great-circle distance
    dLat := lat2Rad - lat1Rad
    dLon := lon2Rad - lon1Rad
    a := math.Sin(dLat/2)*math.Sin(dLat/2) + 
         math.Cos(lat1Rad)*math.Cos(lat2Rad)*
         math.Sin(dLon/2)*math.Sin(dLon/2)
    c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
    
    return earthRadiusKm * c
}

func isValidCoordinate(lat, lon float64) bool {
	return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180
}

func cleanupStaleFlights(ctx context.Context) {
    ticker := time.NewTicker(cacheCleanupInterval)
    defer ticker.Stop()

    for {
        select {
        case <-ctx.Done():
            return
        case <-ticker.C:
            now := time.Now().Unix()
            removed := 0
            cacheMutex.Lock()
            for id, flight := range flightCache {
                if now-flight.Timestamp > int64(flightMaxAge.Seconds()) {
                    delete(flightCache, id)
                    removed++
                }
            }
            cacheMutex.Unlock()
            if removed > 0 {
                log.Printf("Cleaned up %d stale flights. Cache size: %d", removed, len(flightCache))
            }
        }
    }
}

func cleanJSON(raw []byte) []byte {
    // 1) Drop any leading BOM or Unicode‑space (e.g. NBSP U+00A0)
    s := string(raw)
    s = strings.TrimLeftFunc(s, func(r rune) bool {
        return unicode.IsSpace(r) || r == '\ufeff' || r == '\u00a0'
    })

    // 2) Normalize the timestamp field if someone accidentally wrapped it in quotes
    //    This regex matches "timestamp": optional spaces, then an optional ', an optional ", digits, optional ", optional '
    //    and rewrites it to "timestamp":<digits>
    tsRe := regexp.MustCompile(`"timestamp"\s*:\s*'?"?(\d+)'?"?`)
    s = tsRe.ReplaceAllString(s, `"timestamp":$1`)

    return []byte(s)
}

// --- Main ---

func main() {
    broker := os.Getenv("KAFKA_BROKER")
    if broker == "" {
        broker = "localhost:9092"
    }
    topic := os.Getenv("KAFKA_TOPIC")
    if topic == "" {
        topic = "flight_updates"
    }

    log.Printf("Starting WebSocket server with Kafka broker: %s, topic: %s", broker, topic)

    ctx, cancel := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
    defer cancel()

    go cleanupStaleFlights(ctx)
    go startWebSocketServer()
    go startKafkaConsumer(ctx, broker, topic)

    <-ctx.Done()
    log.Println("Shutting down")
}
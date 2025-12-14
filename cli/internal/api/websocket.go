package api

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// WSMessage represents a WebSocket message
type WSMessage struct {
	Type    string          `json:"type"`
	Channel string          `json:"channel,omitempty"`
	Event   string          `json:"event,omitempty"`
	Data    json.RawMessage `json:"data,omitempty"`
}

// WSClient handles WebSocket connections for real-time updates
type WSClient struct {
	baseURL     string
	conn        *websocket.Conn
	mu          sync.Mutex
	handlers    map[string]func(json.RawMessage)
	cookies     []*http.Cookie
	connected   bool
	done        chan struct{}
	reconnect   bool
}

// NewWSClient creates a new WebSocket client
func NewWSClient(baseURL string, cookies []*http.Cookie) *WSClient {
	return &WSClient{
		baseURL:   baseURL,
		handlers:  make(map[string]func(json.RawMessage)),
		cookies:   cookies,
		done:      make(chan struct{}),
		reconnect: true,
	}
}

// Connect establishes the WebSocket connection
func (ws *WSClient) Connect() error {
	u, err := url.Parse(ws.baseURL)
	if err != nil {
		return fmt.Errorf("invalid URL: %w", err)
	}

	// Convert http/https to ws/wss
	if u.Scheme == "http" {
		u.Scheme = "ws"
	} else if u.Scheme == "https" {
		u.Scheme = "wss"
	}
	u.Path = "/api/realtime"

	// Add cookies to request header
	header := http.Header{}
	for _, cookie := range ws.cookies {
		header.Add("Cookie", cookie.String())
	}

	dialer := websocket.Dialer{
		HandshakeTimeout: 10 * time.Second,
	}

	conn, _, err := dialer.Dial(u.String(), header)
	if err != nil {
		return fmt.Errorf("failed to connect: %w", err)
	}

	ws.mu.Lock()
	ws.conn = conn
	ws.connected = true
	ws.mu.Unlock()

	go ws.readLoop()

	return nil
}

// Subscribe subscribes to a channel
func (ws *WSClient) Subscribe(channel string) error {
	msg := WSMessage{
		Type:    "subscribe",
		Channel: channel,
	}

	return ws.send(msg)
}

// OnEvent registers an event handler
func (ws *WSClient) OnEvent(event string, handler func(json.RawMessage)) {
	ws.mu.Lock()
	ws.handlers[event] = handler
	ws.mu.Unlock()
}

func (ws *WSClient) send(msg WSMessage) error {
	ws.mu.Lock()
	defer ws.mu.Unlock()

	if ws.conn == nil {
		return fmt.Errorf("not connected")
	}

	return ws.conn.WriteJSON(msg)
}

func (ws *WSClient) readLoop() {
	defer func() {
		ws.mu.Lock()
		ws.connected = false
		if ws.conn != nil {
			ws.conn.Close()
		}
		ws.mu.Unlock()

		// Attempt reconnection if enabled
		if ws.reconnect {
			go ws.reconnectWithBackoff()
		}
	}()

	for {
		var msg WSMessage
		err := ws.conn.ReadJSON(&msg)
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error: %v", err)
			}
			return
		}

		// Handle incoming messages
		if msg.Type == "event" && msg.Event != "" {
			ws.mu.Lock()
			handler, exists := ws.handlers[msg.Event]
			ws.mu.Unlock()

			if exists {
				go handler(msg.Data)
			}
		}
	}
}

func (ws *WSClient) reconnectWithBackoff() {
	backoff := 1 * time.Second
	maxBackoff := 30 * time.Second

	for ws.reconnect {
		select {
		case <-ws.done:
			return
		case <-time.After(backoff):
			err := ws.Connect()
			if err == nil {
				return // Successfully reconnected
			}

			// Exponential backoff
			backoff *= 2
			if backoff > maxBackoff {
				backoff = maxBackoff
			}
		}
	}
}

// Close closes the WebSocket connection
func (ws *WSClient) Close() {
	ws.mu.Lock()
	ws.reconnect = false
	if ws.conn != nil {
		ws.conn.Close()
	}
	ws.mu.Unlock()

	close(ws.done)
}

// IsConnected returns whether the WebSocket is connected
func (ws *WSClient) IsConnected() bool {
	ws.mu.Lock()
	defer ws.mu.Unlock()
	return ws.connected
}

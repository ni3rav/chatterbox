package api

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/url"
	"time"
)

// Message represents a chat message
type Message struct {
	ID        string `json:"id"`
	Sender    string `json:"sender"`
	Text      string `json:"text"`
	Timestamp int64  `json:"timestamp"`
	RoomID    string `json:"roomId"`
	Token     string `json:"token,omitempty"`
}

// Client is the HTTP client for the Chatterbox API
type Client struct {
	baseURL    string
	httpClient *http.Client
}

// NewClient creates a new API client
func NewClient(baseURL string) (*Client, error) {
	jar, err := cookiejar.New(nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create cookie jar: %w", err)
	}

	return &Client{
		baseURL: baseURL,
		httpClient: &http.Client{
			Jar:     jar,
			Timeout: 30 * time.Second,
		},
	}, nil
}

// CreateRoom creates a new chat room
func (c *Client) CreateRoom() (string, error) {
	resp, err := c.httpClient.Post(c.baseURL+"/api/rooms/create", "application/json", nil)
	if err != nil {
		return "", fmt.Errorf("failed to create room: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("failed to create room: %s (status: %d)", body, resp.StatusCode)
	}

	var result struct {
		RoomID string `json:"roomId"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", fmt.Errorf("failed to decode response: %w", err)
	}

	return result.RoomID, nil
}

// JoinRoom joins an existing chat room
func (c *Client) JoinRoom(roomID string) error {
	u, _ := url.Parse(c.baseURL + "/api/rooms/join")
	q := u.Query()
	q.Set("roomId", roomID)
	u.RawQuery = q.Encode()

	resp, err := c.httpClient.Post(u.String(), "application/json", nil)
	if err != nil {
		return fmt.Errorf("failed to join room: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return fmt.Errorf("room not found")
	}
	if resp.StatusCode == http.StatusConflict {
		return fmt.Errorf("room is full (max 2 participants)")
	}
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("failed to join room: %s (status: %d)", body, resp.StatusCode)
	}

	return nil
}

// GetTTL gets the remaining TTL for a room
func (c *Client) GetTTL(roomID string) (int, error) {
	u, _ := url.Parse(c.baseURL + "/api/rooms/ttl")
	q := u.Query()
	q.Set("roomId", roomID)
	u.RawQuery = q.Encode()

	resp, err := c.httpClient.Get(u.String())
	if err != nil {
		return 0, fmt.Errorf("failed to get TTL: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return 0, fmt.Errorf("failed to get TTL: %s (status: %d)", body, resp.StatusCode)
	}

	var result struct {
		TTL int `json:"ttl"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return 0, fmt.Errorf("failed to decode response: %w", err)
	}

	return result.TTL, nil
}

// DestroyRoom destroys a chat room
func (c *Client) DestroyRoom(roomID string) error {
	u, _ := url.Parse(c.baseURL + "/api/rooms")
	q := u.Query()
	q.Set("roomId", roomID)
	u.RawQuery = q.Encode()

	req, err := http.NewRequest(http.MethodDelete, u.String(), nil)
	if err != nil {
		return fmt.Errorf("failed to create request: %w", err)
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("failed to destroy room: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusNoContent {
		body, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("failed to destroy room: %s (status: %d)", body, resp.StatusCode)
	}

	return nil
}

// SendMessage sends a message to a room
func (c *Client) SendMessage(roomID, sender, text string) error {
	u, _ := url.Parse(c.baseURL + "/api/messages")
	q := u.Query()
	q.Set("roomId", roomID)
	u.RawQuery = q.Encode()

	payload := map[string]string{
		"sender": sender,
		"text":   text,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("failed to marshal message: %w", err)
	}

	resp, err := c.httpClient.Post(u.String(), "application/json", bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("failed to send message: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusNoContent {
		respBody, _ := io.ReadAll(resp.Body)
		return fmt.Errorf("failed to send message: %s (status: %d)", respBody, resp.StatusCode)
	}

	return nil
}

// GetMessages retrieves messages from a room
func (c *Client) GetMessages(roomID string) ([]Message, error) {
	u, _ := url.Parse(c.baseURL + "/api/messages")
	q := u.Query()
	q.Set("roomId", roomID)
	u.RawQuery = q.Encode()

	resp, err := c.httpClient.Get(u.String())
	if err != nil {
		return nil, fmt.Errorf("failed to get messages: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("failed to get messages: %s (status: %d)", body, resp.StatusCode)
	}

	var messages []Message
	if err := json.NewDecoder(resp.Body).Decode(&messages); err != nil {
		return nil, fmt.Errorf("failed to decode messages: %w", err)
	}

	return messages, nil
}

// GetCookies returns the cookies for the base URL (useful for WebSocket auth)
func (c *Client) GetCookies() []*http.Cookie {
	u, _ := url.Parse(c.baseURL)
	return c.httpClient.Jar.Cookies(u)
}

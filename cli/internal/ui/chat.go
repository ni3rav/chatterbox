package ui

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/charmbracelet/bubbletea"
	"github.com/charmbracelet/lipgloss"
	"github.com/ni3rav/chatterbox-cli/internal/api"
)

var (
	// Styles
	titleStyle = lipgloss.NewStyle().
			Bold(true).
			Foreground(lipgloss.Color("#7D56F4")).
			MarginBottom(1)

	infoStyle = lipgloss.NewStyle().
			Foreground(lipgloss.Color("#FAFAFA")).
			Background(lipgloss.Color("#7D56F4")).
			Padding(0, 1)

	warningStyle = lipgloss.NewStyle().
			Foreground(lipgloss.Color("#FAFAFA")).
			Background(lipgloss.Color("#FF5733")).
			Padding(0, 1)

	messageBoxStyle = lipgloss.NewStyle().
			Border(lipgloss.RoundedBorder()).
			BorderForeground(lipgloss.Color("#874BFD")).
			Padding(1, 2).
			MarginBottom(1)

	inputBoxStyle = lipgloss.NewStyle().
			Border(lipgloss.NormalBorder()).
			BorderForeground(lipgloss.Color("#04B575")).
			Padding(0, 1)

	senderStyle = lipgloss.NewStyle().
			Bold(true).
			Foreground(lipgloss.Color("#04B575"))

	mySenderStyle = lipgloss.NewStyle().
			Bold(true).
			Foreground(lipgloss.Color("#FF79C6"))

	timestampStyle = lipgloss.NewStyle().
			Foreground(lipgloss.Color("#626262"))

	helpStyle = lipgloss.NewStyle().
			Foreground(lipgloss.Color("#626262")).
			MarginTop(1)
)

type tickMsg time.Time
type newMessageMsg api.Message
type roomDestroyedMsg struct{}

type model struct {
	roomID      string
	sender      string
	baseURL     string
	client      *api.Client
	wsClient    *api.WSClient
	messages    []api.Message
	input       string
	ttl         int
	width       int
	height      int
	err         error
	quitting    bool
	scrollPos   int
}

func initialModel(roomID, sender, baseURL string, client *api.Client) model {
	return model{
		roomID:   roomID,
		sender:   sender,
		baseURL:  baseURL,
		client:   client,
		messages: []api.Message{},
		input:    "",
		width:    80,
		height:   24,
	}
}

func (m model) Init() tea.Cmd {
	return tea.Batch(
		fetchInitialMessages(m.client, m.roomID),
		tickCmd(),
	)
}

func (m model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	switch msg := msg.(type) {
	case tea.WindowSizeMsg:
		m.width = msg.Width
		m.height = msg.Height
		return m, nil

	case tea.KeyMsg:
		switch msg.String() {
		case "ctrl+c", "esc":
			m.quitting = true
			if m.wsClient != nil {
				m.wsClient.Close()
			}
			return m, tea.Quit

		case "enter":
			if strings.TrimSpace(m.input) != "" {
				text := m.input
				m.input = ""
				return m, sendMessage(m.client, m.roomID, m.sender, text)
			}

		case "backspace":
			if len(m.input) > 0 {
				m.input = m.input[:len(m.input)-1]
			}

		case "up":
			if m.scrollPos > 0 {
				m.scrollPos--
			}

		case "down":
			maxScroll := len(m.messages) - 1
			if m.scrollPos < maxScroll {
				m.scrollPos++
			}

		default:
			// Add character to input
			if len(msg.String()) == 1 {
				m.input += msg.String()
			}
		}

	case tickMsg:
		return m, tea.Batch(
			tickCmd(),
			fetchTTL(m.client, m.roomID),
			fetchInitialMessages(m.client, m.roomID), // Refresh messages periodically
		)

	case newMessageMsg:
		m.messages = append(m.messages, api.Message(msg))
		// Auto-scroll to bottom when new message arrives
		m.scrollPos = len(m.messages) - 1
		return m, nil

	case roomDestroyedMsg:
		m.err = fmt.Errorf("room has been destroyed")
		m.quitting = true
		if m.wsClient != nil {
			m.wsClient.Close()
		}
		return m, tea.Quit

	case []api.Message:
		m.messages = msg
		if len(m.messages) > 0 {
			m.scrollPos = len(m.messages) - 1
		}
		return m, nil

	case int:
		m.ttl = msg
		return m, nil

	case error:
		m.err = msg
		return m, nil
	}

	return m, nil
}

func (m model) View() string {
	if m.quitting {
		return "Goodbye! 👋\n"
	}

	var b strings.Builder

	// Header
	title := titleStyle.Render("🗨️  Chatterbox CLI")
	b.WriteString(title + "\n")

	// Room info
	ttlMinutes := m.ttl / 60
	ttlSeconds := m.ttl % 60
	var ttlDisplay string
	if m.ttl > 0 {
		ttlDisplay = infoStyle.Render(fmt.Sprintf("Room: %s | TTL: %dm %ds", m.roomID, ttlMinutes, ttlSeconds))
	} else {
		ttlDisplay = warningStyle.Render(fmt.Sprintf("Room: %s | EXPIRED", m.roomID))
	}
	b.WriteString(ttlDisplay + "\n\n")

	// Messages area
	messagesHeight := m.height - 12 // Reserve space for header, input, and help
	if messagesHeight < 5 {
		messagesHeight = 5
	}

	b.WriteString(m.renderMessages(messagesHeight))
	b.WriteString("\n")

	// Input area
	inputLabel := "Message: "
	input := inputBoxStyle.Width(m.width - len(inputLabel) - 4).Render(m.input + "█")
	b.WriteString(inputLabel + input + "\n")

	// Help text
	help := helpStyle.Render("↑/↓: scroll | Enter: send | Ctrl+C: quit")
	b.WriteString(help)

	// Error display
	if m.err != nil {
		b.WriteString("\n\n" + warningStyle.Render(fmt.Sprintf("Error: %s", m.err)))
	}

	return b.String()
}

func (m model) renderMessages(maxHeight int) string {
	if len(m.messages) == 0 {
		return messageBoxStyle.
			Width(m.width - 4).
			Height(maxHeight).
			Render("No messages yet. Start the conversation!")
	}

	var lines []string

	// Render messages
	for _, msg := range m.messages {
		timestamp := time.Unix(msg.Timestamp/1000, 0).Format("15:04:05")
		timeStr := timestampStyle.Render(timestamp)
		
		var senderStr string
		if msg.Sender == m.sender {
			senderStr = mySenderStyle.Render(msg.Sender)
		} else {
			senderStr = senderStyle.Render(msg.Sender)
		}

		line := fmt.Sprintf("%s %s: %s", timeStr, senderStr, msg.Text)
		lines = append(lines, line)
	}

	// Handle scrolling
	start := 0
	if len(lines) > maxHeight {
		start = len(lines) - maxHeight
		if m.scrollPos < len(lines)-1 {
			start = m.scrollPos - maxHeight + 1
			if start < 0 {
				start = 0
			}
		}
	}

	end := start + maxHeight
	if end > len(lines) {
		end = len(lines)
	}

	visibleLines := lines[start:end]
	content := strings.Join(visibleLines, "\n")

	return messageBoxStyle.
		Width(m.width - 4).
		Height(maxHeight).
		Render(content)
}

// Commands

func tickCmd() tea.Cmd {
	return tea.Tick(5*time.Second, func(t time.Time) tea.Msg {
		return tickMsg(t)
	})
}

func fetchInitialMessages(client *api.Client, roomID string) tea.Cmd {
	return func() tea.Msg {
		messages, err := client.GetMessages(roomID)
		if err != nil {
			return err
		}
		return messages
	}
}

func fetchTTL(client *api.Client, roomID string) tea.Cmd {
	return func() tea.Msg {
		ttl, err := client.GetTTL(roomID)
		if err != nil {
			return err
		}
		return ttl
	}
}

func sendMessage(client *api.Client, roomID, sender, text string) tea.Cmd {
	return func() tea.Msg {
		err := client.SendMessage(roomID, sender, text)
		if err != nil {
			return err
		}
		return nil
	}
}

// StartChatUI starts the chat UI
func StartChatUI(roomID, sender, baseURL string, client *api.Client) error {
	m := initialModel(roomID, sender, baseURL, client)
	
	// Try to set up WebSocket (optional - will fall back to polling if it fails)
	wsClient := api.NewWSClient(baseURL, client.GetCookies())
	m.wsClient = wsClient

	if err := wsClient.Connect(); err != nil {
		// WebSocket failed - continue without it (will use polling instead)
		fmt.Printf("⚠️  WebSocket unavailable, using polling mode\n")
	} else {
		// WebSocket connected successfully
		if err := wsClient.Subscribe(roomID); err == nil {
			// Handle WebSocket events
			wsClient.OnEvent("chat.message", func(data json.RawMessage) {
				var msg api.Message
				if err := json.Unmarshal(data, &msg); err == nil {
					// This would need to be sent through a channel to the bubbletea program
					// For now, periodic fetching will handle updates
				}
			})

			wsClient.OnEvent("chat.destroy", func(data json.RawMessage) {
				// Room was destroyed
			})
		}
	}

	p := tea.NewProgram(m, tea.WithAltScreen())
	
	if _, err := p.Run(); err != nil {
		if wsClient != nil {
			wsClient.Close()
		}
		return err
	}

	if wsClient != nil {
		wsClient.Close()
	}

	return nil
}

package commands

import (
	"fmt"
	"os"

	"github.com/ni3rav/chatterbox-cli/internal/api"
	"github.com/ni3rav/chatterbox-cli/internal/ui"
	"github.com/spf13/cobra"
)

var chatCmd = &cobra.Command{
	Use:   "chat [roomId]",
	Short: "Start interactive chat TUI",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		roomID := args[0]
		baseURL := getBaseURL()
		
		client, err := api.NewClient(baseURL)
		if err != nil {
			return fmt.Errorf("failed to create client: %w", err)
		}

		if err := client.JoinRoom(roomID); err != nil {
			return err
		}

		return StartChat(roomID, client)
	},
}

// StartChat starts the interactive chat TUI
func StartChat(roomID string, client *api.Client) error {
	sender := getSender()
	baseURL := getBaseURL()
	
	return ui.StartChatUI(roomID, sender, baseURL, client)
}

func getSender() string {
	sender := os.Getenv("CHATTERBOX_ALIAS")
	if sender == "" {
		sender = "Anonymous"
	}
	return sender
}

// GetChatCmd returns the chat command
func GetChatCmd() *cobra.Command {
	return chatCmd
}

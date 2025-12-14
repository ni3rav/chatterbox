package commands

import (
	"fmt"
	"time"

	"github.com/ni3rav/chatterbox-cli/internal/api"
	"github.com/spf13/cobra"
)

var messageCmd = &cobra.Command{
	Use:   "message",
	Short: "Send and list messages",
	Long:  "Non-interactive message operations",
}

var sendCmd = &cobra.Command{
	Use:   "send [roomId] [text]",
	Short: "Send a message to a room",
	Args:  cobra.MinimumNArgs(2),
	RunE: func(cmd *cobra.Command, args []string) error {
		roomID := args[0]
		text := ""
		for i := 1; i < len(args); i++ {
			if i > 1 {
				text += " "
			}
			text += args[i]
		}

		baseURL := getBaseURL()
		client, err := api.NewClient(baseURL)
		if err != nil {
			return fmt.Errorf("failed to create client: %w", err)
		}

		if err := client.JoinRoom(roomID); err != nil {
			return err
		}

		sender := getSender()
		if err := client.SendMessage(roomID, sender, text); err != nil {
			return err
		}

		fmt.Printf("✓ Message sent\n")
		return nil
	},
}

var listCmd = &cobra.Command{
	Use:   "list [roomId]",
	Short: "List messages in a room",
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

		messages, err := client.GetMessages(roomID)
		if err != nil {
			return err
		}

		if len(messages) == 0 {
			fmt.Println("No messages in this room yet.")
			return nil
		}

		fmt.Printf("Messages in room %s:\n\n", roomID)
		for _, msg := range messages {
			timestamp := time.Unix(msg.Timestamp/1000, 0)
			fmt.Printf("[%s] %s: %s\n", timestamp.Format("15:04:05"), msg.Sender, msg.Text)
		}

		return nil
	},
}

func init() {
	messageCmd.AddCommand(sendCmd)
	messageCmd.AddCommand(listCmd)
}

// GetMessageCmd returns the message command
func GetMessageCmd() *cobra.Command {
	return messageCmd
}

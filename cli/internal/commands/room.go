package commands

import (
	"fmt"
	"os"

	"github.com/ni3rav/chatterbox-cli/internal/api"
	"github.com/spf13/cobra"
)

var roomCmd = &cobra.Command{
	Use:   "room",
	Short: "Manage chat rooms",
	Long:  "Create, join, destroy, and manage chat rooms",
}

var createCmd = &cobra.Command{
	Use:   "create",
	Short: "Create a new chat room",
	RunE: func(cmd *cobra.Command, args []string) error {
		baseURL := getBaseURL()
		client, err := api.NewClient(baseURL)
		if err != nil {
			return fmt.Errorf("failed to create client: %w", err)
		}

		roomID, err := client.CreateRoom()
		if err != nil {
			return err
		}

		fmt.Printf("✓ Room created successfully!\n")
		fmt.Printf("Room ID: %s\n\n", roomID)
		fmt.Printf("Share this room ID with others to join.\n")
		fmt.Printf("To join this room, run: chatterbox room join %s\n", roomID)
		
		return nil
	},
}

var joinCmd = &cobra.Command{
	Use:   "join [roomId]",
	Short: "Join a chat room and start interactive chat",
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

		fmt.Printf("✓ Successfully joined room: %s\n", roomID)
		fmt.Printf("Starting interactive chat...\n\n")

		// Start the interactive chat TUI
		return StartChat(roomID, client)
	},
}

var destroyCmd = &cobra.Command{
	Use:   "destroy [roomId]",
	Short: "Destroy a chat room",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		roomID := args[0]
		baseURL := getBaseURL()
		
		client, err := api.NewClient(baseURL)
		if err != nil {
			return fmt.Errorf("failed to create client: %w", err)
		}

		if err := client.JoinRoom(roomID); err != nil {
			return fmt.Errorf("must join room before destroying: %w", err)
		}

		if err := client.DestroyRoom(roomID); err != nil {
			return err
		}

		fmt.Printf("✓ Room destroyed: %s\n", roomID)
		return nil
	},
}

var ttlCmd = &cobra.Command{
	Use:   "ttl [roomId]",
	Short: "Get the remaining TTL for a room",
	Args:  cobra.ExactArgs(1),
	RunE: func(cmd *cobra.Command, args []string) error {
		roomID := args[0]
		baseURL := getBaseURL()
		
		client, err := api.NewClient(baseURL)
		if err != nil {
			return fmt.Errorf("failed to create client: %w", err)
		}

		if err := client.JoinRoom(roomID); err != nil {
			return fmt.Errorf("must join room first: %w", err)
		}

		ttl, err := client.GetTTL(roomID)
		if err != nil {
			return err
		}

		minutes := ttl / 60
		seconds := ttl % 60
		fmt.Printf("Room TTL: %dm %ds remaining\n", minutes, seconds)
		return nil
	},
}

func getBaseURL() string {
	baseURL := os.Getenv("CHATTERBOX_URL")
	if baseURL == "" {
		baseURL = "http://localhost:3000"
	}
	return baseURL
}

func init() {
	roomCmd.AddCommand(createCmd)
	roomCmd.AddCommand(joinCmd)
	roomCmd.AddCommand(destroyCmd)
	roomCmd.AddCommand(ttlCmd)
}

// GetRoomCmd returns the room command
func GetRoomCmd() *cobra.Command {
	return roomCmd
}

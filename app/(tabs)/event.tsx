import { EventCard } from "@/components/event-card";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Header } from "@/components/header";
import { Colors } from "@/constants/theme";
import { type Event } from "@/types";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "@/context/AuthContext";
import { useThemeMode } from "@/theme/ThemeProvider";

export default function EventScreen() {
  const { username } = useAuth();
  const { themeMode } = useThemeMode();
  const colors = Colors[themeMode];

  if (!username) {
    return (
      <ThemedView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <Header />
        <ThemedView style={styles.centerContainer}>
          <ThemedText style={[styles.errorText, { color: colors.text }]}>
            Please log in to view events.
          </ThemedText>
        </ThemedView>
      </ThemedView>
    );
  }

  return <EventList key={username} currentUsername={username} />;
}

function EventList({ currentUsername }: { currentUsername: string }) {
  const { events } = useAuth();
  const [allEvents, setAllEvents] = useState<Event[]>([]);
  const [filteredEvents, setFilteredEvents] = useState<Event[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { themeMode } = useThemeMode();
  const colors = Colors[themeMode];
  const accent = "#d946ef";
  const surface = themeMode === "dark" ? "#1f1f24" : "#ffffff";
  const border = themeMode === "dark" ? "#2d2d33" : "#e5e7eb";
  const muted = themeMode === "dark" ? "#9BA1A6" : "#555";
  const router = useRouter();

  const fetchEvents = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await events.getEvents();

      if (!response.ok) {
        throw new Error(`Failed to fetch events: ${response.status}`);
      }

      const text = await response.text();

      // Try to parse the JSON, handling circular reference issues
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseError) {
        console.error(
          "JSON parse error - likely circular reference:",
          parseError
        );

        // Try to extract just the top-level event data before circular refs break it
        try {
          // Use regex to extract basic event info from the malformed JSON
          const eventMatches = text.matchAll(
            /"name":"([^"]+)","date":"([^"]+)","hostName":"([^"]+)","startTime":"([^"]+)","endTime":"([^"]+)"/g
          );
          const extractedEvents: Event[] = [];
          const seenEvents = new Set<string>();

          for (const match of eventMatches) {
            const [, name, date, hostName] = match;
            const eventKey = `${name}-${date}`;

            if (!seenEvents.has(eventKey)) {
              seenEvents.add(eventKey);
              extractedEvents.push({
                id: eventKey,
                title: name,
                date: date,
                location: hostName,
              });
            }
          }

          if (extractedEvents.length > 0) {
            setAllEvents(extractedEvents);
            setFilteredEvents(extractedEvents);
            return;
          }
        } catch (extractError) {
          console.error("Failed to extract event data:", extractError);
        }

        throw new Error(
          "Backend error: Circular reference in API response. Please contact backend team."
        );
      }

      if (Array.isArray(data)) {
        const mappedEvents = data.map((event) => ({
          id: event.id?.toString() || `${event.name}-${event.date}`,
          eventId: event.id, // Keep numeric ID for backend operations
          eventName: event.name, // Store name as fallback identifier
          title: event.name || event.title,
          date: event.date,
          location: event.location || event.hostName,
          photoCount: event.pictures?.length || 0,
          usernames: event.usernames || [],
        }));
        setAllEvents(mappedEvents);
        setFilteredEvents(mappedEvents.filter((event) =>
          event.usernames.includes(currentUsername)
        ));
      } else if (data.events && Array.isArray(data.events)) {
        setAllEvents(data.events);
        setFilteredEvents(data.events);
      } else if (data.data && Array.isArray(data.data)) {
        setAllEvents(data.data);
        setFilteredEvents(data.data);
      } else {
        setAllEvents([]);
        setFilteredEvents([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
      console.error("Error fetching events:", err);
    } finally {
      setLoading(false);
    }
  }, [events, currentUsername]);

  useFocusEffect(
    useCallback(() => {
      void fetchEvents();
    }, [fetchEvents])
  );

  const handleEventPress = (event: Event) => {
    router.push({
      pathname: "/event-details",
      params: {
        id: event.id,
        eventId: event.eventId?.toString() || "",
        eventName: event.eventName || event.title,
        title: event.title,
      },
    });
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);

    if (!query.trim()) {
      // If search is empty, show user's events
      setFilteredEvents(allEvents.filter((event) =>
        event.usernames?.includes(currentUsername)
      ));
      setShowAllEvents(false);
      return;
    }

    // Search in all events
    const searchResults = allEvents.filter(
      (event) =>
        event.title.toLowerCase().includes(query.toLowerCase()) ||
        (event.location &&
          event.location.toLowerCase().includes(query.toLowerCase()))
    );
    setFilteredEvents(searchResults);
    setShowAllEvents(true);
  };

  const handleJoinEvent = async (event: Event) => {
    if (event.usernames && event.usernames.includes(currentUsername)) {
      Alert.alert("Info", "You are already a member of this event");
      return;
    }

    try {
      const response = await events.joinEvent(event.title);
      if (!response.ok) {
        throw new Error(`Failed to join event: ${response.status}`);
      }

      Alert.alert("Success", "You have joined the event!");

      // Refresh events
      await fetchEvents();
      setSearchQuery("");
    } catch (error) {
      console.error("Error joining event:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to join event. Please try again.";
      Alert.alert("Error", errorMessage);
    }
  };

  if (loading) {
    return (
      <ThemedView
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={accent} />
      </ThemedView>
    );
  }

  if (error) {
    return (
      <ThemedView
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
      >
        <ThemedText style={[styles.errorText, { color: colors.text }]}>
          Error: {error}
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <Header />
      <View style={styles.header}>
        {/* Search Bar */}
        <View
          style={[
            styles.searchContainer,
            {
              backgroundColor: surface,
              borderColor: border,
            },
          ]}
        >
          <Text style={[styles.searchIcon, { color: muted }]}>🔍</Text>
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search events to join..."
            placeholderTextColor={muted}
            value={searchQuery}
            onChangeText={handleSearch}
          />
          {searchQuery.length > 0 && (
            <Pressable
              onPress={() => handleSearch("")}
              style={styles.clearButton}
            >
              <Text style={[styles.clearIcon, { color: muted }]}>✕</Text>
            </Pressable>
          )}
        </View>

        {showAllEvents && searchQuery && (
          <ThemedText style={[styles.searchInfo, { color: muted }]}>
            Showing all events matching &quot;{searchQuery}&quot;
          </ThemedText>
        )}
      </View>

      <FlatList
        data={filteredEvents}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const isMember =
            item.usernames &&
            currentUsername &&
            item.usernames.includes(currentUsername);
          return (
            <View>
              <EventCard event={item} onPress={() => handleEventPress(item)} />
              {showAllEvents && !isMember && (
                <Pressable
                  style={[styles.joinButton, { backgroundColor: accent }]}
                  onPress={() => handleJoinEvent(item)}
                >
                  <ThemedText style={styles.joinButtonText}>
                    Join Event
                  </ThemedText>
                </Pressable>
              )}
            </View>
          );
        }}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <ThemedText style={[styles.emptyText, { color: colors.text }]}>
              {searchQuery ? "No events found" : "No events yet"}
            </ThemedText>
            <ThemedText style={[styles.emptySubtext, { color: muted }]}>
              {searchQuery
                ? "Try a different search term"
                : "Create your first event to get started"}
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 16,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 4,
  },
  clearButton: {
    padding: 4,
  },
  clearIcon: {
    fontSize: 16,
  },
  searchInfo: {
    fontSize: 14,
    marginTop: 4,
  },
  listContent: {
    paddingBottom: 20,
  },
  joinButton: {
    marginHorizontal: 16,
    marginTop: -8,
    marginBottom: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
  },
  joinButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: "center",
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
    paddingHorizontal: 40,
  },
});

import type { Session } from "./userService";

export type CreateEventData = {
  name: string;
  date: string;
  hostName: string;
  startTime: string;
  endTime: string;
  location?: string;
  usernames?: string[];
};

// Each client belongs to one login. A late response or an upload finishing
// after an account switch must never act on the next user's session.
export function createEventService(
  session: Session | null,
  isCurrent: () => boolean,
  onUnauthorized: () => Promise<void>
) {
  function requireSession() {
    if (!session?.token || !isCurrent()) {
      throw new Error("Please sign in to access events.");
    }
    return session;
  }

  async function request(
    method: "GET" | "POST" | "DELETE",
    path = "",
    body?: string,
    contentType = "application/json"
  ) {
    const { token } = requireSession();
    const base = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, "");
    if (!base) throw new Error("Recall API URL is not configured.");

    const response = await fetch(`${base}/events${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
      },
      body,
    });

    if (response.status === 401) {
      if (isCurrent()) await onUnauthorized();
      throw new Error("Your session expired. Please sign in again.");
    }
    requireSession();
    return response;
  }

  return {
    getEvents: () => request("GET"),
    createEvent: (data: CreateEventData) => request("POST", "", JSON.stringify(data)),
    deleteEvent: (name: string) => request("DELETE", `/${encodeURIComponent(name)}`),
    async joinEvent(name: string) {
      const { username } = requireSession();
      return request("POST", `/${encodeURIComponent(name)}/join`, username, "text/plain");
    },
    async savePicture(name: string, url: string) {
      const response = await request(
        "POST",
        `/${encodeURIComponent(name)}/add-picture`,
        JSON.stringify({ url })
      );
      if (!response.ok) {
        throw new Error(`Failed to save picture (HTTP ${response.status})`);
      }
    },
  };
}

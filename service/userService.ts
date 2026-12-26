import type { User } from "@/types";

export type Session = Readonly<{ username: string; token: string }>;

export function parseSession(value: unknown): Session {
  if (
    !value || typeof value !== "object" ||
    !("username" in value) || typeof value.username !== "string" || !value.username.trim() ||
    !("token" in value) || typeof value.token !== "string" || !/^\S+$/.test(value.token)
  ) {
    throw new Error("Invalid login session");
  }
  return { username: value.username, token: value.token };
}

async function loginUser(user: User): Promise<Session> {
  const response = await fetch(process.env.EXPO_PUBLIC_API_URL + "/users/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  });
  if (!response.ok) {
    throw new Error(`Login failed (HTTP ${response.status})`);
  }
  return parseSession(await response.json());
}

const UserService = { loginUser };

export default UserService;

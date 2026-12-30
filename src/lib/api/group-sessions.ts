import type { CallInfo } from "./calls";
import { apiFetch } from "./client";

export interface GroupSession {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string;
  capacity: number;
  seatsLeft: number;
  mentor: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    headline: string | null;
  };
}

export interface GroupAttendee {
  bookingId: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
}

export interface CreateGroupSessionInput {
  title: string;
  description?: string | null;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
}

const path = (id: string) => `/group-sessions/${encodeURIComponent(id)}`;

/** `enabled` is false when the platform has no video server. */
export function listGroupSessions(
  mentorId?: string,
  signal?: AbortSignal,
): Promise<{ enabled: boolean; items: GroupSession[] }> {
  return apiFetch(
    `/group-sessions${mentorId ? `?mentorId=${encodeURIComponent(mentorId)}` : ""}`,
    { signal },
  );
}

export function createGroupSession(
  input: CreateGroupSessionInput,
): Promise<GroupSession> {
  return apiFetch("/group-sessions", { method: "POST", json: input });
}

export function joinGroupSession(id: string): Promise<{ bookingId: string }> {
  return apiFetch(`${path(id)}/join`, { method: "POST" });
}

export function cancelGroupSession(
  id: string,
  reason?: string,
): Promise<{ cancelledSeats: number }> {
  return apiFetch(`${path(id)}/cancel`, {
    method: "POST",
    json: reason ? { reason } : {},
  });
}

export function listAttendees(
  id: string,
  signal?: AbortSignal,
): Promise<{ items: GroupAttendee[] }> {
  return apiFetch(`${path(id)}/attendees`, { signal });
}

export function removeAttendee(bookingId: string): Promise<void> {
  return apiFetch(`/bookings/${encodeURIComponent(bookingId)}/remove`, {
    method: "POST",
  });
}

/** The mentor's way into her group; mentees enter with their booking. */
export function getGroupCall(
  id: string,
  signal?: AbortSignal,
): Promise<CallInfo> {
  return apiFetch(`${path(id)}/call`, { signal });
}

export function muteEveryone(id: string): Promise<void> {
  return apiFetch(`${path(id)}/call/mute-all`, { method: "POST" });
}

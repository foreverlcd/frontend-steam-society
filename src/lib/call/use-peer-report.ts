import { useState } from "react";
import { getBooking } from "@/lib/api/bookings";
import type { CallInfo } from "@/lib/api/calls";

/** The call payload has no peer id; the booking does. */
export function usePeerReport(info: CallInfo) {
  const [peer, setPeer] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function open() {
    if (!info.bookingId) return;
    setLoading(true);
    setError(null);
    try {
      const booking = await getBooking(info.bookingId);
      const other = info.role === "mentee" ? booking.mentor : booking.mentee;
      setPeer({ id: other.id, name: info.peerName });
    } catch {
      setError(
        "No pudimos abrir el reporte. Inténtalo de nuevo o escríbenos desde Ayuda.",
      );
    } finally {
      setLoading(false);
    }
  }

  return { peer, error, loading, open, close: () => setPeer(null) };
}

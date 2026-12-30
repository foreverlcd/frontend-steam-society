import { isApiError } from "@/lib/api/client";

export function callErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    switch (error.code) {
      case "BOOKING_NOT_FOUND":
      case "BOOKING_FORBIDDEN":
        return "No encontramos esta llamada o no participas en ella.";
      case "GROUP_SESSION_NOT_FOUND":
        return "No encontramos esta reunión.";
      case "GROUP_SESSIONS_DISABLED":
        return "Las reuniones en grupo no están disponibles por ahora.";
      case "CALL_UNAVAILABLE":
        return "Esta reserva no tiene llamada: aún no está confirmada o fue cancelada.";
      case "NETWORK_ERROR":
        return "No se pudo conectar con el servidor. Revisa tu conexión.";
    }
  }
  return "No pudimos cargar la llamada. Inténtalo de nuevo.";
}

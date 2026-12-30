import { ApiError, isApiError } from "./client";

const CODE_MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: "Tu sesión expiró. Inicia sesión de nuevo.",
  EMAIL_TAKEN: "Ese correo ya está registrado.",
  INVALID_BIRTH_DATE: "La fecha de nacimiento no puede estar en el futuro.",
  GUARDIAN_CONSENT_REQUIRED:
    "Si tienes menos de 14 años, necesitas la autorización de tu madre, padre o tutor.",
  GUARDIAN_EMAIL_REQUIRED:
    "Escribe el correo de tu madre, padre o tutor para que autorice tu cuenta.",
  GUARDIAN_EMAIL_SAME_AS_USER:
    "El correo de tu madre, padre o tutor debe ser distinto del tuyo.",
  GUARDIAN_CONSENT_PENDING:
    "Tu madre, padre o tutor aún no autoriza tu cuenta. Pídele que abra el enlace que le enviamos.",
  GUARDIAN_CONSENT_NOT_PENDING: "Tu cuenta ya está autorizada.",
  INVALID_GUARDIAN_TOKEN:
    "El enlace de autorización no es válido, ya se usó o expiró. Pide a quien se registró que envíe uno nuevo.",
  INVALID_CREDENTIALS: "Correo o contraseña incorrectos.",
  INVALID_RESET_TOKEN:
    "El enlace de recuperación no es válido o ya expiró. Solicita uno nuevo.",
  INVALID_ONBOARDING_ANSWERS:
    "Revisa las respuestas marcadas e inténtalo de nuevo.",
  ONBOARDING_VERSION_MISMATCH:
    "Actualizamos el onboarding. Recarga la página para continuar.",
  INVALID_PRIMARY_AREA: "Elige un área principal válida.",
  INVALID_SUBAREA: "Las subáreas deben pertenecer al área principal.",
  INVALID_LANGUAGE: "Elige un idioma válido.",
  PRIMARY_AREA_REQUIRED: "Elige un área principal antes de las subáreas.",
  PRIMARY_AREA_REQUIRES_SUBAREAS:
    "Elige al menos una subárea para tu área principal.",
  ONBOARDING_INCOMPLETE: "Aún faltan respuestas obligatorias.",
  FORBIDDEN: "No tienes permisos para realizar esta acción.",
  PROFILE_FIELD_NOT_ALLOWED: "Ese campo no corresponde a tu tipo de perfil.",
  PROFILE_NOT_APPLICABLE: "Tu rol no tiene un perfil de mentoría.",
  MENTOR_ONLY: "Esta acción solo está disponible para mentoras.",
  MENTOR_NOT_FOUND: "No encontramos a esa mentora.",
  MENTOR_PROFILE_NOT_FOUND:
    "No encontramos el perfil de mentora. Completa tu perfil antes de continuar.",
  MENTOR_NOT_APPROVED:
    "Tu perfil de mentora debe estar aprobado para hacer cambios.",
  MENTOR_STATUS_CONFLICT:
    "Otra persona actualizó este perfil. Recarga y vuelve a intentarlo.",
  INVALID_MENTOR_STATUS_TRANSITION:
    "El perfil ya no está en un estado que permita esta acción. Recarga la bandeja.",
  OFFERING_NOT_FOUND: "La charla no existe o ya no está disponible.",
  OFFERING_ARCHIVED: "Esta charla ya no se ofrece.",
  INVALID_OFFERING_PRICE:
    "Una charla gratuita debe costar 0; una de pago debe tener un precio mayor a 0.",
  INVALID_CURRENCY: "La moneda debe ser un código ISO 4217 válido.",
  INVALID_TIMEZONE: "La zona horaria no es válida.",
  INVALID_AVAILABILITY_RANGE: "Revisa el rango de disponibilidad.",
  INVALID_SLOT_RANGE: "El rango de fechas no es válido.",
  SLOT_RANGE_TOO_LARGE: "Puedes consultar como máximo 90 días.",
  INVALID_AVAILABILITY_RULE: "Hay una regla de disponibilidad inválida.",
  INVALID_CURSOR: "La página solicitada ya no es válida. Vuelve a buscar.",
  BOOKING_NOT_FOUND: "No encontramos esa reserva.",
  BOOKING_FORBIDDEN: "No tienes acceso a esa reserva.",
  BOOKING_ROLE_NOT_ALLOWED: "Tu rol no permite esa acción sobre la reserva.",
  BOOKING_SLOT_UNAVAILABLE: "Ese horario ya no está disponible.",
  BOOKING_SLOT_TAKEN: "Otra persona tomó ese horario. Elige otro.",
  BOOKING_MENTEE_OVERLAP: "Ya tienes otra reserva en ese horario.",
  BOOKING_STATUS_CONFLICT:
    "La reserva cambió de estado. Recarga y vuelve a intentarlo.",
  GROUP_SESSION_NOT_FOUND: "No encontramos esa reunión.",
  GROUP_SESSION_FULL: "Ya no quedan lugares en esta reunión.",
  GROUP_SESSION_CLOSED: "Esta reunión ya no recibe inscripciones.",
  GROUP_SESSION_INVALID_START:
    "Elige una fecha y hora que aún no pasen, dentro de los próximos 90 días.",
  VIDEO_ROOM_UNREACHABLE:
    "Perdió su lugar, pero no pudimos sacarla de la sala. Inténtalo de nuevo.",
  GROUP_SESSIONS_DISABLED:
    "Las reuniones en grupo no están disponibles por ahora.",
  BOOKING_EXPIRED: "La solicitud de reserva venció.",
  INVALID_BOOKING_TRANSITION:
    "La reserva ya no permite esa acción. Recarga y vuelve a intentarlo.",
  MENTEE_PROFILE_REQUIRED: "Completa tu perfil de mentorada antes de reservar.",
  MEETING_URL_REQUIRED:
    "Agrega el enlace de la sesión para aceptar una reserva gratuita.",
  BOOKING_NOT_AWAITING_PAYMENT: "Esta reserva no está pendiente de pago.",
  PAYMENTS_DISABLED:
    "El pago en línea todavía no está disponible. Te avisaremos cuando lo esté.",
  PAYMENT_ALREADY_PAID: "Esta reserva ya está pagada.",
  PAYMENT_STATUS_CONFLICT:
    "El pago cambió de estado. Recarga y vuelve a intentarlo.",
  PAYMENT_PROVIDER_NOT_FOUND: "El medio de pago no está disponible.",
  INVALID_WEBHOOK: "No pudimos registrar el resultado del pago.",
  EMAIL_NOT_VERIFIED:
    "Confirma tu correo para continuar. Revisa tu bandeja o pide un enlace nuevo.",
  EMAIL_ALREADY_VERIFIED: "Tu correo ya está confirmado.",
  INVALID_VERIFICATION_TOKEN:
    "El enlace de confirmación no es válido o ya expiró. Pide uno nuevo desde tu cuenta.",
  INVALID_MFA_CODE:
    "El código no es correcto o ya se usó. Prueba con el siguiente.",
  MFA_CHALLENGE_EXPIRED:
    "Pasaron más de 5 minutos. Vuelve a ingresar tu correo y contraseña.",
  MFA_SETUP_REQUIRED: "Primero genera la clave para tu app de autenticación.",
  MFA_ALREADY_ENABLED: "La verificación en dos pasos ya está activa.",
  MFA_NOT_ENABLED: "La verificación en dos pasos no está activa.",
  MFA_REQUIRED_FOR_ROLE:
    "Tu rol debe mantener la verificación en dos pasos activa.",
  MFA_ENROLLMENT_REQUIRED:
    "Activa la verificación en dos pasos para usar el panel de administración.",
  MFA_CODE_REQUIRED: "Ingresa también el código de tu app de autenticación.",
  PASSWORD_BREACHED:
    "Esa contraseña apareció en filtraciones de datos conocidas. Elige otra.",
  EMAIL_UNCHANGED: "Ese ya es tu correo actual.",
  SESSION_NOT_FOUND: "Esa sesión ya estaba cerrada. Recarga la lista.",
  INVALID_SESSION_ID: "No reconocemos esa sesión. Recarga la lista.",
  ACCOUNT_HAS_OPEN_BOOKINGS:
    "Tienes reservas pendientes. Cancélalas o espera a que terminen antes de eliminar tu cuenta.",
  ADMIN_SELF_DELETE_FORBIDDEN:
    "Las cuentas de administración no se pueden eliminar desde aquí.",
  USER_NOT_FOUND: "No encontramos esa cuenta.",
  USER_NOT_ACTIVE:
    "Solo se pueden suspender cuentas activas. Recarga para ver su estado actual.",
  USER_NOT_SUSPENDED:
    "La cuenta ya no está suspendida. Recarga para ver su estado actual.",
  CANNOT_TARGET_ADMIN:
    "Las cuentas de administración no se pueden suspender desde aquí.",
  REPORT_NOT_FOUND: "No encontramos ese reporte.",
  REPORT_ALREADY_CLOSED:
    "Otra persona ya cerró este reporte. Recarga la bandeja.",
  NETWORK_ERROR:
    "No pudimos conectar con el servidor. Revisa que la API esté disponible.",
  HTTP_429: "Demasiados intentos. Espera un minuto y vuelve a intentarlo.",
};

export function getErrorMessage(
  error: unknown,
  fallback = "Ocurrió un error inesperado. Inténtalo de nuevo.",
): string {
  if (!isApiError(error)) {
    return fallback;
  }

  const mapped = CODE_MESSAGES[error.code];

  if (mapped) {
    return mapped;
  }

  if (error.status === 400) {
    return "Revisa los datos ingresados e inténtalo de nuevo.";
  }

  if (error.status === 0) {
    return CODE_MESSAGES.NETWORK_ERROR;
  }

  return error.message || fallback;
}

export function isUnauthorized(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 401;
}

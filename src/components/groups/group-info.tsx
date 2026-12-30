import type { GroupSession } from "@/lib/api/group-sessions";
import { formatSessionDate, mentorDisplayName } from "@/lib/catalog/format";

export function groupMinutes(session: GroupSession): number {
  return Math.round(
    (new Date(session.endsAt).getTime() -
      new Date(session.startsAt).getTime()) /
      60_000,
  );
}

/** What any person needs to decide: what, when, with whom. */
export function GroupInfo({
  session,
  withMentor = false,
}: {
  session: GroupSession;
  withMentor?: boolean;
}) {
  return (
    <>
      <h3 className="text-ink text-lg font-semibold">{session.title}</h3>
      {withMentor ? (
        <p className="text-muted mt-0.5 text-sm">
          Con {mentorDisplayName(session.mentor)}
        </p>
      ) : null}
      <p className="text-ink mt-2 text-base">
        {formatSessionDate(session.startsAt)} · {groupMinutes(session)} min
      </p>
      {session.description ? (
        <p className="text-muted mt-2 text-sm leading-6 whitespace-pre-line">
          {session.description}
        </p>
      ) : null}
    </>
  );
}

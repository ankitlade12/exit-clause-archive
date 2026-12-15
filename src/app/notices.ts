/**
 * Epic comments for each firing, answer and ignored firing. A notice is claimed in the store before it is posted, so
 * however many checks race, each is posted once; a claim that never got posted is retried after ten minutes.
 */
import { answerDeadline, type Firing, type SealedClause } from "../domain/clause";
import { describeCondition, describeReading } from "../domain/describe";
import { conditionAsFired } from "../domain/evaluate";
import type { ClauseStore } from "./store";

export type NoticeKind = "fired" | "answered" | "ignored";

export interface Notice {
  readonly firingId: string;
  readonly conditionId: string;
  readonly crossing: number;
  readonly kind: NoticeKind;
}

type AdfInline = { readonly type: "text"; readonly text: string; readonly marks?: ReadonlyArray<{ readonly type: "strong" }> } | { readonly type: "mention"; readonly attrs: { readonly id: string } };

export interface AdfDoc {
  readonly type: "doc";
  readonly version: 1;
  readonly content: ReadonlyArray<{ readonly type: "paragraph"; readonly content: readonly AdfInline[] }>;
}

export interface NoticeDeps {
  readonly store: ClauseStore;
  /** Posts a comment on the epic and returns the comment's id. */
  readonly post: (epicKey: string, body: AdfDoc) => Promise<string>;
  readonly realNow: Date;
}

const RETRY_AFTER_MS = 10 * 60_000;

/** The notices a clause owes. Pass a clause already marked ignored as of its own clock. A stop that settled other firings posts once. */
export function noticesDue(clause: SealedClause): Notice[] {
  return clause.firings.flatMap((f) => {
    const notice = (kind: NoticeKind): Notice => ({ firingId: f.id, conditionId: f.conditionId, crossing: f.crossing, kind });
    return [
      notice("fired"),
      ...(f.answer !== undefined && f.answer.settledBy === undefined ? [notice("answered")] : []),
      ...(f.ignoredAt !== undefined ? [notice("ignored")] : []),
    ];
  });
}

const text = (t: string): AdfInline => ({ type: "text", text: t });
const strong = (t: string): AdfInline => ({ type: "text", text: t, marks: [{ type: "strong" }] });
const mention = (id: string): AdfInline => ({ type: "mention", attrs: { id } });
const doc = (...content: AdfInline[]): AdfDoc => ({ type: "doc", version: 1, content: [{ type: "paragraph", content }] });
const day = (iso: string) => iso.slice(0, 10);
const KIND_LABEL = { continue: "Continue", change: "Change", stop: "Stop" } as const;

export function noticeComment(clause: SealedClause, notice: Notice): AdfDoc {
  const firing = clause.firings.find((f) => f.id === notice.firingId);
  const condition = clause.conditions.find((c) => c.id === notice.conditionId);
  if (firing === undefined || condition === undefined) throw new Error(`No firing ${notice.firingId} on ${clause.epicKey}`);
  const reading = describeReading(condition, firing.reading);
  const deadline = day(new Date(answerDeadline(firing.firedAt)).toISOString());
  switch (notice.kind) {
    case "fired":
      return doc(
        mention(clause.owner),
        text(" An exit clause condition fired on this epic: "),
        strong(describeCondition(conditionAsFired(condition, firing.reading))),
        text(`. ${reading}. Answer continue, change or stop in the Exit Clause panel by ${deadline}; without an answer it is recorded as ignored.`),
      );
    case "ignored":
      return doc(
        mention(clause.owner),
        text(` No answer came by ${deadline} to the firing of ${day(firing.firedAt)}: `),
        strong(describeCondition(conditionAsFired(condition, firing.reading))),
        text(". It is recorded as ignored. An answer can still be given in the Exit Clause panel; it will count as late."),
      );
    case "answered":
      return answeredComment(firing, reading);
  }
}

/** Worded from the firing's own reading: after a continue, the condition already holds its new look-again level. */
function answeredComment(firing: Firing, reading: string): AdfDoc {
  const answer = firing.answer;
  if (answer === undefined) throw new Error(`Firing ${firing.id} has no answer`);
  return doc(
    text("Exit clause answer: "),
    strong(KIND_LABEL[answer.kind]),
    text(` to the firing of ${day(firing.firedAt)} (${reading}). Reason: ${answer.reason}.`),
    ...(answer.lookAgainAt === undefined ? [] : [text(` Look again when: ${describeCondition(answer.lookAgainAt)}.`)]),
    ...(answer.kind === "stop" ? [text(" The clause is stopped and its checks have ended.")] : []),
    ...(answer.late ? [text(" Given after the deadline, so it counts as late.")] : []),
    text(" Answered by "),
    mention(answer.by),
    text("."),
  );
}

/** Post every notice the clause owes that no one has posted yet. A failed post stays claimed and is retried later. */
export async function sendNotices(deps: NoticeDeps, clauseId: string, clause: SealedClause): Promise<void> {
  const now = deps.realNow.toISOString();
  const staleBefore = new Date(deps.realNow.getTime() - RETRY_AFTER_MS).toISOString();
  for (const notice of noticesDue(clause)) {
    if (!(await deps.store.claimNotice(clauseId, notice, now, staleBefore))) continue;
    try {
      const commentId = await deps.post(clause.epicKey, noticeComment(clause, notice));
      await deps.store.markNoticePosted(clauseId, notice, commentId, now);
    } catch (error) {
      console.error(`Posting the ${notice.kind} notice for ${clauseId} ${notice.firingId} failed; it will be retried`, error);
    }
  }
}

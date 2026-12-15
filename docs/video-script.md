# Demo video script: Exit Clause

The video opens on the site's real overdue epics, then follows one epic, Mobile, from commitment to an answered firing, in about 4:45. It is recorded in the real app on the demo site, with the sample data loaded beforehand.

## Before recording

- Load sample data into a software project from the Sample data tab, and leave the clock at day 0. On the demo site it is loaded in Platform Development (PLAT), and the panel is set to show on every PLAT epic (panel menu, **Show for all work items**).
- Open the Exit Clause page on its first tab, Overdue epics, in one tab and the Mobile sample epic in another. Add the panel to the epic you will open from the list (MOBL-1 on the demo site) beforehand, so it shows at once. The day counts grow daily: say the numbers the tab shows.
- Use a 1080p window, with the browser zoomed to 110% so the panel text is readable.
- Use no music, or music you have the rights to. Upload to YouTube as public, with edited captions, by 2026-12-20.
- Rehearse the Rovo prompt once. The agent's wording varies, but the conditions it saves must be scope growth more than 30% and a forecast slip past 2027-06-30. Say the year: without it the agent may pick a date that has passed. A target this far out keeps the forecast from firing in the video; one near March would fire alongside scope and blur the story.

## Script

| Time | On screen | Words |
|---|---|---|
| 0:00 to 0:25 | The **Overdue epics** tab: 14 open epics past their due date with no exit clause, the longest more than 900 days. Open MOBL-1; its panel says how many days it is past due. | Every team has an epic everyone knew should have stopped months ago. This site has fourteen: open, long past their due date, and nobody agreed up front what stopping would look like. |
| 0:25 to 1:05 | The Mobile epic and its 21 child items. In the Exit Clause panel, select **Write conditions with Rovo** and type: "Rethink this if it grows more than 30% or the forecast slips past June 30, 2027." The agent shows the two conditions it will save; select **Confirm selected**, and the draft appears in the panel within a few seconds. | Exit Clause asks for that agreement while everyone is still calm, here on a new epic. The Rovo agent turns plain words into conditions the app can measure, and saves them as a draft. |
| 1:05 to 1:25 | Select **Seal exit clause**. The sealed view shows each condition, its state and its first reading. | Sealing records the baseline: 21 child items and the due date. From now on, the code watches. |
| 1:25 to 1:55 | Select **Amend conditions**, raise scope growth from 30% to 35%, and enter a reason. The amendment log shows a moved goalpost. | The bar can move, but never quietly. Loosening a threshold needs a reason, and it stays on the record as a moved goalpost. |
| 1:55 to 2:25 | On the Sample data tab, select **Advance one week**. Back on Mobile, the scope condition has fired: "Grew 38% since the seal: 21 child items then, 29 now." Show the epic comment that mentions the Owner. | A week of sample data later, scope has grown 38%. The condition fires once, and the Owner is told on the epic. |
| 2:25 to 3:05 | Select **Review and answer**, then **Draft brief with Rovo**. The agent's brief cites the stored evidence. | The review opens with the evidence in view. Rovo drafts a brief from that evidence only. It drafts; it never decides. |
| 3:05 to 3:35 | Choose **Change**, write "Cutting offline mode; look again at 50%", and send. The panel shows the answer. | The Owner answers continue, change or stop, with a reason, within five working days. A real decision, on the record. |
| 3:35 to 3:55 | Select **Advance one week** again. Checkout shows a firing marked ignored. | Firings nobody answers are not forgotten. After five working days they are marked ignored. |
| 3:55 to 4:25 | The **Ledger** tab. Its first line reads "33% follow-through: 1 of 3 firings answered within five working days, 2 ignored", then the table by team: fired, answered on time, ignored, moved goalposts. | Alerts are cheap; answers are rare. The ledger shows which teams keep the promises they made, without naming anyone. Here, one in three. |
| 4:25 to 4:45 | The panel and the ledger side by side | Exit Clause runs on Forge: a UI Kit panel and page, a Rovo agent with four actions, Forge SQL and a daily scheduled check. Every big decision gets an exit clause. |

## Check before uploading

- The video is under five minutes and every claim in it is shown working.
- The words match the submission text in `docs/submission.md`.
- No third-party logos or trademarks appear beyond Atlassian's own product UI.

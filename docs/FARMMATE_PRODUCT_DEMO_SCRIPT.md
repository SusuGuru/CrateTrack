# FarmMate product demo script

**Illustrative storyboard of a proposed workflow. No live application or FarmMate operational records are used.** The warehouse, farm, staff roles and shipment counts below are scenario assumptions. Present with slides or existing design descriptions.

| Beat | Presenter says | Show or narrate |
| --- | --- | --- |
| 1. A permanent crate identity | “Each crate is registered once. Its label is a pointer to that record. If the label wears out, the replacement keeps the same crate identity.” | Show a fictional crate code, a label sketch and a linked history card. |
| 2. Prepare 100 crates | “An authorized warehouse operator prepares the shipment to the farm and scans the loaded crates. Repeated scans are flagged and contribute once to the distinct manifest.” | Draft with origin, destination and 100 distinct eligible crates. The draft has no active assignments yet. |
| 3. Dispatch verification and confirmation | “One dispatch-authorized origin officer verifies the load and confirms the handover. The server checks eligibility and records the result with the actor and time.” | Move the shipment from draft to dispatched, with 100 active assignments and in-transit status. The last confirmed location is still the warehouse. When applicable, the linked driver is recorded as custodian. |
| 4. Driver acknowledgment | “The assigned driver acknowledges pickup as evidence. The officer's accepted confirmation is what records the custody change.” | Show a pickup acknowledgment linked to the shipment. The acknowledgment does not add another movement. |
| 5. Farm receives 96 | “An authorized receiving officer reviews and confirms the 96 crates physically accepted. Four expected crates are outstanding.” | Show one confirmed receipt batch for 96, destination custody and released assignments for those 96. Show the other four under their last confirmed custody and active assignment. Shipment remains partially received. |
| 6. Investigate the difference | “The farm can flag the four outstanding crates for follow-up. A later delivery can be received in a new batch. Final reconciliation is separate.” | Show the distinct outstanding IDs and the route to a case. An unexpected crate, if introduced as a separate illustration, opens an exception and is excluded from the 96. |
| 7. Manager reviews the evidence | “Management sees 100 dispatched, 96 confirmed and four outstanding. Each number links to the records behind it.” | Show a proposed shipment view with accepted batches, actor, timestamp, case status and movements. Label these figures illustrative. |

**Optional outage question.** If the phone loses the response immediately after receipt confirmation, the proposed UI shows “Confirmation outcome unknown.” It recovers the original attempt using the same command ID. A committed result remains one receipt batch. If confirmation has not happened, cached scans remain provisional. The physical outage procedure still needs FarmMate approval.

**Close.** “This scenario shows the proposed behavior. We would test it with FarmMate operators on an agreed pilot route before making any claims about speed, losses or savings.” [User journeys](USER_JOURNEYS.md) · [Operational workflow review](OPERATIONAL_WORKFLOW_REVIEW.md)

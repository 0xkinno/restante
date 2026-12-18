# REDTEAM_LOG

## Round 1 (18 Dec 2026, against the public API through its tunnel)

| Attempt | Result | Action |
|---|---|---|
| Send a negative amount, `1e9` CKB, a 1-minute wait without the admin header | Refused with plain errors | none |
| Send from the post office's own node (`from: post`) | Refused | none |
| Register a phone with a secret instead of a hash | Refused: only 32-byte hashes are accepted | none |
| Release with a 2-byte preimage | Refused | none |
| Release with a wrong 32-byte secret | Refused by the API and by the phone's own node (break run "wrong secret") | none |
| Read `/verify` of an unfinished delivery | The secret is null until delivered | none |
| Reach a node RPC port through the public address | Not reachable; only the API is exposed | none |
| **Recall someone else's waiting payment** | **It worked.** Any visitor could return any payment still waiting. Proven by recalling one waiting payment (`d_10b26f0c6a54`, a send in the running supply-band replay, which is therefore counted there as returned early) | **Fixed**: sending now returns a recall key once; the API keeps only its SHA-256, and recall needs the key (or the operator's admin header). The web app keeps the key for the payment it just sent |
| Switch a demo phone on or off | Anyone can, by design of the public demo; it never moves money, and payments wait or return by the clock either way | Documented |

## Round 2

After the hosted API is permanent: repeat round 1 against the live addresses, plus a review of the live
site as a first-time judge would see it.

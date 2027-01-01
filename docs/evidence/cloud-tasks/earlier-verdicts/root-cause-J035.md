# J035: why two checks answered FIX (2026-12-31)
Each round repaired the one place the check had named. The cause is one: these writes decide who may act BEFORE they wait for the lock, and the replay of a stored answer decides nothing. So every wait and every replay is an open door.
Rule for round 3: one function per write, inside the transaction, after the lock: re-read the live duty or ownership and the current second factor, then write. The replay goes through the same live read (elevation purpose registry, or ReplayedThrough). The billing stop gets a dispatch state of its own.

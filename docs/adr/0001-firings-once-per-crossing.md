# Firings happen once per crossing

A condition creates a Firing only when it crosses its threshold from armed or near; staying over creates nothing new, and it must drop back under to fire again. Each Firing gets exactly one Answer, and a stop closes the clause. The alternative, firing on every daily check, would demand a fresh answer each day for the same fact and bury the real decision.

Amended after review: a continue must set a look-again level and a change may set one. The condition re-arms at that level, so a measure that only grows, such as date churn, can fire again. A level that has already been passed is refused.

# Sample projects run on a sample clock

A judge must see a condition fire within ten minutes, but checks run daily, forecast slip needs two late days in a row, blocker age counts days, and Ignored takes five working days. Sample projects therefore read time from a per-project sample clock that a person advances by hand; each advance plays the next step of the sample story and runs a check. Real projects always use real time. Rejected: seeding fake history into storage, which would demo a replay instead of the real code paths.

Exception: throughput history. Jira cannot backdate resolution dates through REST, and every sample issue is stamped with the real time it was resolved, so no clock can produce 12 weekly buckets of Jira-resolved items. A sample project's forecast therefore reads a stored 12-week throughput history seeded by the loader and labelled as sample data, while its remaining items come from Jira live. Real projects read throughput from Jira.

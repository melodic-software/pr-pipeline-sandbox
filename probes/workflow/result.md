# Twelve agents of one workflow

One dynamic workflow started 12 agents with one `parallel()` call. Each agent ran one command that takes 60 seconds. The table comes from what the workflow returned. All times are in UTC.

| Agent | Start | End |
| --- | --- | --- |
| 01 | 2027-01-01T17:08:35.961Z | 2027-01-01T17:09:35.965Z |
| 02 | 2027-01-01T17:08:36.689Z | 2027-01-01T17:09:36.749Z |
| 03 | 2027-01-01T17:08:36.792Z | 2027-01-01T17:09:36.853Z |
| 04 | 2027-01-01T17:08:36.716Z | 2027-01-01T17:09:36.741Z |
| 05 | 2027-01-01T17:08:37.136Z | 2027-01-01T17:09:37.195Z |
| 06 | 2027-01-01T17:08:36.508Z | 2027-01-01T17:09:36.562Z |
| 07 | 2027-01-01T17:08:37.085Z | 2027-01-01T17:09:37.137Z |
| 08 | 2027-01-01T17:08:37.127Z | 2027-01-01T17:09:37.137Z |
| 09 | 2027-01-01T17:08:37.150Z | 2027-01-01T17:09:37.209Z |
| 10 | 2027-01-01T17:08:36.712Z | 2027-01-01T17:09:36.772Z |
| 11 | 2027-01-01T17:08:37.126Z | 2027-01-01T17:09:37.189Z |
| 12 | 2027-01-01T17:08:37.103Z | 2027-01-01T17:09:37.164Z |

- Agents that returned their line: 12 of 12
- Largest number of agents whose times overlap: 12
- Processors (`availableParallelism()`): 4
- Workflow started: 2027-01-01T17:08:34.066Z
- Workflow returned: 2027-01-01T17:09:38.906Z
- Messages about a refused or delayed agent: none

This run set `CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS=30`, so the result does not show the default limit.

# Workflow transition contract diagrams

Generated from `backend/src/common/workflow-contract/workflow-contract.registry.ts`.
Never hand-edit: a diagram is a derived artifact and creates no authority.
Regenerate with `cd backend && npm run workflow-contract:export`.

```mermaid
%% contract_version=1 digest=sha256:1024dae6afe68f4f37596f3b6124231f411ca72c6a074c63dbbbdd4540513876
%% generated: never hand-edit
%% aggregate attendance_policy_version
stateDiagram-v2
  draft --> published: attendance_policy.publish
```

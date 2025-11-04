<!-- f9aa1aca-5212-4425-99e2-17c901e0bd73 af6f6af3-bdbe-4818-8029-c07ca7deb9c4 -->
# Fix Git Merge Conflict and Push web-vitals Fix to Main

## Problem Analysis

1. **web-vitals fix is complete**: The `web-vitals` package has been added to `package.json` in the worktree branch `fix-vercel-deploy-fail-qVcJC` (commit `6753b3b`)

2. **Git lock issue**: Persistent "Log file is already in use" error preventing git commands from executing

3. **Merge conflict**: 5 untracked files in main branch would be overwritten by merge:

- `.cursor/plans/ui-rbac-subscription-fix-19780ca3.plan.md`
- `_analysis/UI_AUDIT_IMPLEMENTATION_SUMMARY.md`
- `_analysis/UI_RBAC_AUDIT_REPORT.md`
- `_analysis/UI_RBAC_REMEDIATION_SUMMARY.md`
- `src/hooks/useFeatureVisibility.ts`

4. **Current state**: Main branch is at commit `13a0e89`, worktree branch has commit `6753b3b` with the fix

## Solution Strategy

### Option 1: Cherry-pick the commit (Preferred - avoids merge conflicts)

Since we only need the `package.json` change, cherry-picking is cleaner than merging.

### Option 2: Resolve merge conflicts

Handle the untracked files, then complete the merge.

## Implementation Steps

### Step 1: Resolve Git Lock

- Check for active git processes
- Remove lock files if safe to do so
- Wait for git operations to complete

### Step 2: Handle Conflicting Files

Choose one approach:

- **Option A**: Move conflicting files temporarily (backup with .bak extension)
- **Option B**: Add files to git first, then merge
- **Option C**: Use `--allow-unrelated-histories` if needed

### Step 3: Apply web-vitals Fix to Main

- **Preferred**: Cherry-pick commit `6753b3b` to main branch
- **Alternative**: Complete merge after resolving conflicts

### Step 4: Push to Main

- Verify the change is in main branch
- Push to origin/main
- Verify Vercel deployment triggers

## Files Involved

- `package.json` - Contains the web-vitals dependency fix
- Conflicting untracked files (move/backup before merge)

## Verification

- Confirm `web-vitals` is in `package.json` on main branch
- Confirm git push succeeds
- Monitor Vercel deployment for successful build
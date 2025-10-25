# Fix Vercel Deployment - Git Email Issue

## Problem
Vercel deployment failing with: "commit author's email address needs to be associated with a GitHub account"

## Solution

### Step 1: Check Current Git Email
```bash
git config user.email
```

### Step 2: Set Correct Email (use your GitHub email)
```bash
# Set email for this repository only
git config user.email "your-github-email@example.com"

# Or set globally for all repositories
git config --global user.email "your-github-email@example.com"
```

### Step 3: Also Set Your Name
```bash
git config user.name "Your Name"
# Or globally
git config --global user.name "Your Name"
```

### Step 4: Amend Last Commit with Correct Email
```bash
# If you just made a commit with wrong email
git commit --amend --reset-author --no-edit

# Push the corrected commit
git push --force-with-lease origin main
```

### Step 5: Verify Email in GitHub
1. Go to GitHub Settings → Emails
2. Ensure the email you set in Git is listed there
3. If not, add it and verify it

### Step 6: For All Previous Commits (if needed)
If multiple commits have wrong email:

```bash
# Interactive rebase to fix last 5 commits
git rebase -i HEAD~5 -x "git commit --amend --reset-author --no-edit"

# Push corrected history
git push --force-with-lease origin main
```

## Quick Fix for Future Commits

Create `.gitconfig` in project root:
```
[user]
  name = Your Name
  email = your-github-email@example.com
```

## Verify Everything Works

1. Make a test commit:
```bash
echo "test" >> README.md
git add README.md
git commit -m "test: verify git config"
git push
```

2. Check Vercel dashboard - deployment should trigger automatically

## Important Notes

- Use the **same email** that's verified in your GitHub account
- If you're part of a Vercel team, ensure that email has access to the team
- GitHub → Settings → Emails shows all your verified emails
- Vercel → Team Settings → Members shows who has access

## Still Not Working?

1. **Check Vercel Integration**: Settings → Git → Ensure GitHub app is connected
2. **Re-link Repository**: Disconnect and reconnect the repo in Vercel
3. **Check Webhook**: GitHub repo → Settings → Webhooks → Verify Vercel webhook exists
4. **Manual Deploy**: As fallback, use `vercel --prod` from CLI

# Security Quick Start - Do These Now! ⚡

**Time Required**: 15 minutes  
**Priority**: CRITICAL

---

## 1️⃣ Rotate Exposed Keys (2 min)

Your Supabase anon key was in Git. Rotate it immediately:

1. Go to: **Supabase Dashboard → Settings → API**
2. Click **"Rotate"** next to anon/public key
3. Copy the new key
4. Update in your deployment platform (Vercel, etc.)

---

## 2️⃣ Store Key in Vault (1 min)

Run this SQL in **Supabase SQL Editor**:

```sql
SELECT vault.create_secret(
  'EDGE_ANON_KEY',
  'paste_your_new_rotated_key_here',
  'Supabase anon key for edge function calls'
);
```

---

## 3️⃣ Set Production Origins (2 min)

In **Supabase Dashboard → Edge Functions → Settings**:

- Click "Add Secret"
- Name: `ALLOWED_ORIGINS`
- Value: `https://yourdomain.com,https://www.yourdomain.com`

---

## 4️⃣ Generate Encryption Key (1 min)

```bash
openssl rand -base64 32
```

Add to your deployment platform:
- Variable name: `VITE_STORAGE_ENCRYPTION_KEY`
- Value: (paste generated key)

---

## 5️⃣ Clean Git History (5 min) - ONLY if repo was public/shared

```bash
# Install tool
pip install git-filter-repo

# Remove .env from history
git filter-repo --path .env --path supabase/.env --invert-paths

# Force push (coordinate with team first!)
git push --force-with-lease
```

⚠️ **Skip this if**: Repo was always private AND only you had access

---

## 6️⃣ Verify Fixes (4 min)

### Check scheduled jobs work:
1. Go to **Supabase → Database → Cron Jobs**
2. Find jobs ending in `-secure`
3. Check last run status - should be successful

### Check CORS works:
```bash
# This should return 403 Forbidden:
curl -X POST https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/health \
  -H "Origin: https://evil-site.com"
```

---

## ✅ Done!

You've fixed all critical security issues. See `docs/SECURITY_FIXES_APPLIED.md` for full details.

**Next Steps**:
- Update edge functions to use new CORS helper (see guide)
- Add server-side rate limiting (medium priority)
- Replace console.log with prodConsole (low priority)

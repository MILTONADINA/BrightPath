# Getting Started with SchoolHub

**Welcome!** This guide will help you set up SchoolHub on your local machine, even if you're new to web development.

---

## 📋 Prerequisites

Before you start, make sure you have these installed:

### 1. Node.js (JavaScript Runtime)
**What it is**: Node.js lets you run JavaScript on your computer (not just in browsers).

**How to install**:
1. Go to [nodejs.org](https://nodejs.org/)
2. Download the **LTS version** (e.g., "20.11.0 LTS")
3. Run the installer
4. Follow the prompts (default settings are fine)

**Verify installation**:
```bash
node --version    # Should show v20.x.x or similar
npm --version     # Should show 10.x.x or similar
```

### 2. Git (Version Control)
**What it is**: Git tracks changes to code and helps teams collaborate.

**How to install**:
- **Windows**: Download from [git-scm.com](https://git-scm.com/)
- **Mac**: Open Terminal and run `git --version` (macOS will prompt you to install)
- **Linux**: `sudo apt install git` (Ubuntu) or `sudo yum install git` (CentOS)

**Verify installation**:
```bash
git --version     # Should show git version 2.x.x
```

### 3. Code Editor (Optional but Recommended)
**What it is**: A text editor designed for writing code.

**Recommendation**: [Visual Studio Code (VS Code)](https://code.visualstudio.com/)
- Free, beginner-friendly, widely used
- Download and install from the website

---

## 🚀 Installation

### Step 1: Get the Code

**Option A: Clone with Git** (Recommended)
```bash
# Open your terminal (Command Prompt, PowerShell, or Terminal app)
# Navigate to where you want to store the project
cd ~/Desktop

# Clone the repository
git clone <your-repo-url>

# Enter the project folder
cd schoolhub
```

**Option B: Download ZIP**
1. Go to the GitHub repository
2. Click green "Code" button
3. Click "Download ZIP"
4. Extract the ZIP file
5. Open terminal in the extracted folder

### Step 2: Install Dependencies

**What this does**: Downloads all the code libraries (packages) SchoolHub needs.

```bash
npm install
```

**Wait time**: 2-5 minutes (downloads ~500MB)

**Expected output**:
```
added 1234 packages in 3m
```

### Step 3: Set Up Environment Variables

**What this is**: Configuration settings that change between environments (local, production).

**Good news**: Lovable Cloud auto-configures this! You don't need to do anything.

**If you see a `.env` file** in the project root, it's already set up. ✅

### Step 4: Start the Development Server

**What this does**: Runs SchoolHub locally on your computer.

```bash
npm run dev
```

**Expected output**:
```
VITE v5.0.0  ready in 500 ms

➜  Local:   http://localhost:8080/
➜  Network: use --host to expose
```

### Step 5: Open in Browser

1. Open your web browser (Chrome, Firefox, Safari, Edge)
2. Go to: `http://localhost:8080`
3. You should see the SchoolHub login page! 🎉

---

## 🧭 Understanding What You Just Did

### Project Structure (Simplified)

```
schoolhub/
├── src/                    # Frontend code (what users see)
│   ├── components/         # UI building blocks
│   ├── pages/              # Full page views
│   └── ...
├── supabase/               # Backend code (data, logic)
│   ├── functions/          # Server-side logic
│   └── migrations/         # Database changes
├── package.json            # List of dependencies
└── vite.config.ts          # Build configuration
```

### What's Running?

- **Frontend**: React app on `http://localhost:8080`
- **Backend**: Lovable Cloud (remote server, already running)
- **Database**: PostgreSQL (managed by Lovable Cloud)

---

## 🛠 Common Commands

Open terminal in the project folder (`cd schoolhub`) and run:

```bash
# Start development server
npm run dev

# Build for production (creates /dist folder)
npm run build

# Run tests
npm test

# Check for code errors
npm run lint

# Check TypeScript types
npm run type-check
```

---

## 🐛 Troubleshooting

### Problem: `npm: command not found`
**Solution**: Node.js not installed correctly. Reinstall from [nodejs.org](https://nodejs.org/).

### Problem: `Error: Cannot find module`
**Solution**: Dependencies not installed. Run `npm install`.

### Problem: Port 8080 already in use
**Solution**: Another app is using port 8080. Either:
- Stop the other app
- Change port in `vite.config.ts`: `port: 3000`

### Problem: `Failed to fetch` errors in browser
**Solution**: Backend might be down. Check:
1. `.env` file exists
2. Internet connection is active
3. Lovable Cloud status (usually always up)

### Problem: Page shows blank/white screen
**Solution**:
1. Open browser DevTools (F12 or Cmd+Opt+I)
2. Check Console tab for errors
3. Common fix: Clear cache and hard reload (Ctrl+Shift+R)

---

## 📝 Making Your First Change

Let's modify the homepage to verify everything works:

### 1. Open the Project in VS Code
```bash
code .
```
(This opens VS Code in the current folder)

### 2. Edit a File
- Open `src/pages/Dashboard.tsx`
- Find the `<h1>` tag (around line 20)
- Change the text to: `"Welcome to My SchoolHub!"`

### 3. Save the File
- Press `Ctrl+S` (Windows/Linux) or `Cmd+S` (Mac)

### 4. Check Your Browser
- Go back to `http://localhost:8080`
- The page should **automatically refresh** and show your change!
- This is called "hot module replacement" (HMR) - instant updates without refreshing

### 5. Undo Your Change
- Change the text back to the original
- Save again
- Verify it reverted

**Congratulations!** You just made your first code change. 🎉

---

## 🧪 Testing Your Setup

Run a simple test to verify everything works:

```bash
# Run unit tests
npm test

# If tests pass, you'll see:
# ✓ src/tests/components/StatCard.test.tsx (1 test passed)
```

---

## 📚 Next Steps

Now that SchoolHub is running locally, here's what to learn next:

### For Non-Developers
1. Read `docs/USER_TRAINING_GUIDE.md` - Learn how to use SchoolHub
2. Explore the UI - Click around and see what it does
3. Check `docs/` folder for operational guides

### For Developers
1. Read `docs/ARCHITECTURE.md` - Understand the technical design
2. Read `CONTRIBUTING.md` - Learn how to contribute code
3. Watch this [video tutorial series](https://www.youtube.com/watch?v=9KHLTZaJcR8&list=PLbVHz4urQBZkJiAWdG8HWoJTdgEysigIO) - Build a fullstack app
4. Explore the codebase:
   - Start with `src/App.tsx` (app entry point)
   - Look at `src/pages/Dashboard.tsx` (example page)
   - Check `src/components/students/StudentCard.tsx` (example component)

---

## 🆘 Getting Help

### Documentation
- **Main README**: `README.md` - Project overview
- **Architecture**: `docs/ARCHITECTURE.md` - Technical deep-dive
- **Contributing**: `CONTRIBUTING.md` - How to contribute code

### Community
- **GitHub Issues**: Report bugs or ask questions
- **GitHub Discussions**: General discussions
- **Discord/Slack**: Real-time chat (if available)

### Useful Resources
- [React Tutorial](https://react.dev/learn) - Learn React basics
- [TypeScript Handbook](https://www.typescriptlang.org/docs/) - Learn TypeScript
- [Tailwind CSS Docs](https://tailwindcss.com/docs) - Styling reference
- [Lovable Documentation](https://docs.lovable.dev/) - Backend features

---

## 🎓 Learning Path

### Week 1: Setup & Exploration
- ✅ Get SchoolHub running locally
- ✅ Explore the UI as a user
- ✅ Read main README
- ✅ Make a simple text change

### Week 2: Frontend Basics
- ✅ Learn React basics (components, props, state)
- ✅ Understand project structure
- ✅ Edit an existing component
- ✅ Create a simple new component

### Week 3: Data & APIs
- ✅ Learn how data flows (TanStack Query)
- ✅ Understand API calls to backend
- ✅ Edit a data-fetching hook
- ✅ Add a new API call

### Week 4: First Feature
- ✅ Pick a small feature to add
- ✅ Write tests for it
- ✅ Implement the feature
- ✅ Submit your first Pull Request!

---

## ✅ Checklist

Before moving on, make sure:

- [ ] Node.js installed and working (`node --version`)
- [ ] Git installed and working (`git --version`)
- [ ] VS Code (or another editor) installed
- [ ] Project cloned/downloaded
- [ ] Dependencies installed (`npm install`)
- [ ] Dev server running (`npm run dev`)
- [ ] SchoolHub opens in browser at `http://localhost:8080`
- [ ] You made and saw a simple code change
- [ ] Tests pass (`npm test`)

---

**You're all set!** Welcome to the SchoolHub development team. 🚀

**Next**: Read `CONTRIBUTING.md` to learn how to submit your code changes.

# Frequently Asked Questions

Common questions and answers about BrightPath / SchoolHub Africa.

## General

### What is BrightPath?

BrightPath (also known as SchoolHub Africa) is a comprehensive school management system designed for African schools. It provides multi-tenancy, offline support, and local payment integrations.

### Is BrightPath free?

BrightPath is open-source and available under the MIT License. You can use it for free, but you'll need to:
- Host your own Supabase instance (or use Supabase cloud)
- Set up your own infrastructure
- Maintain the system yourself

### What technologies does BrightPath use?

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Backend:** Supabase (PostgreSQL, PostgREST, Edge Functions)
- **Testing:** Vitest, Playwright
- **Deployment:** Vercel/Netlify

## Installation & Setup

### How do I install BrightPath?

See [INSTALL.md](INSTALL.md) for detailed installation instructions.

### What are the system requirements?

- **Node.js** 20.0.0 or higher
- **npm** 9.0.0 or higher
- **Supabase Account** (free tier available)

### Do I need Docker?

Docker is optional. You can use:
- **Supabase Cloud** (recommended for quick start)
- **Local Supabase** (requires Docker for development)

### How do I configure environment variables?

See [CONFIG.md](CONFIG.md) for configuration guide.

## Features

### Does BrightPath support offline mode?

Yes! BrightPath is an offline-first Progressive Web App (PWA) with:
- Service workers for caching
- IndexedDB for local storage
- Automatic sync when online

### What payment methods are supported?

- M-Pesa (Kenya)
- Airtel Money (Multiple countries)
- MTN Mobile Money (Multiple countries)
- Stripe (International)

### Can I customize the system?

Yes! BrightPath is open-source and customizable. You can:
- Modify the code
- Add custom features
- Change branding
- Integrate with other systems

### Does BrightPath support multiple schools?

Yes! BrightPath supports multi-tenancy:
- Multiple organizations
- Multiple schools per organization
- Complete data isolation

## Development

### How do I contribute?

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

### What coding standards are used?

See [STYLEGUIDE.md](STYLEGUIDE.md) for code style guide.

### How do I run tests?

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Accessibility tests
npm run test:a11y
```

### How do I report a bug?

1. Check existing issues on GitHub
2. Create a new issue with:
   - Description of the bug
   - Steps to reproduce
   - Expected vs actual behavior
   - Screenshots (if applicable)

## Security

### How secure is BrightPath?

BrightPath implements defense-in-depth security:
- Row-Level Security (RLS) for multi-tenancy
- JWT authentication
- Input validation
- Audit logging
- Security headers

See [SECURITY.md](SECURITY.md) for details.

### How do I report a security vulnerability?

See [SECURITY.md](SECURITY.md) for security reporting process.

### Is my data secure?

Yes! BrightPath uses:
- Encryption at rest (Supabase)
- Encryption in transit (HTTPS)
- Row-Level Security for tenant isolation
- Secure authentication

## Deployment

### How do I deploy BrightPath?

See [Deployment Guide](docs/technical/DEPLOYMENT.md) for deployment guides.

### Can I deploy to my own server?

Yes! BrightPath can be deployed to:
- Vercel
- Netlify
- Self-hosted servers
- Any static hosting service

### What about the database?

BrightPath uses Supabase for the database. You can:
- Use Supabase Cloud (managed)
- Self-host Supabase (advanced)

## Troubleshooting

### The app won't start

1. Check Node.js version: `node --version` (should be >= 20)
2. Check npm version: `npm --version` (should be >= 9)
3. Reinstall dependencies: `rm -rf node_modules && npm install`
4. Check environment variables in `.env.local`

### Supabase connection failed

1. Verify `VITE_SUPABASE_URL` is correct
2. Verify `VITE_SUPABASE_ANON_KEY` is correct
3. Check Supabase project is active
4. Check network/firewall settings

### Tests are failing

1. Ensure all dependencies are installed: `npm install`
2. Check environment variables are set
3. Run tests individually to identify issues
4. Check test logs for specific errors

### Build errors

1. Run type checking: `npm run typecheck`
2. Run linting: `npm run lint`
3. Check for TypeScript errors
4. Review build logs

## Support

### Where can I get help?

- **Documentation:** See root-level docs or [docs/technical/](docs/technical/) for detailed guides
- **GitHub Issues:** Open an issue on GitHub
- **GitHub Discussions:** Use GitHub Discussions
- **FAQ:** This document

### Is there commercial support?

Commercial support is not currently available, but you can:
- Open issues on GitHub
- Contribute to the project
- Hire developers familiar with the stack

## License

### What license is BrightPath under?

BrightPath is licensed under the MIT License. See [LICENSE](LICENSE) for details.

### Can I use BrightPath commercially?

Yes! The MIT License allows commercial use.

### Can I modify BrightPath?

Yes! The MIT License allows modification.

## Roadmap

### What features are planned?

See [ROADMAP.md](ROADMAP.md) for planned features.

### Can I request a feature?

Yes! Please:
1. Check existing issues on GitHub
2. Create a new issue with detailed description
3. Tag with `enhancement` label

## Additional Questions

### I have more questions

- Check the [documentation](docs/)
- Open an issue on GitHub
- Use GitHub Discussions

---

**Last Updated:** 2025-01-XX


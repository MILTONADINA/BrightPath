'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  IconButton,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';

const PORTAL_URL = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://bright-path-ten.vercel.app';

const navLinks = [
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Contact', href: '/contact' },
];

export default function Header() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          bgcolor: '#FFFFFF',
          borderBottom: '1px solid rgba(0,0,0,0.08)',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <Typography
            component={Link}
            href="/"
            variant="h6"
            sx={{
              fontWeight: 700,
              color: '#0A0A0A',
              textDecoration: 'none',
              letterSpacing: '-0.01em',
            }}
          >
            BrightPath
          </Typography>

          {/* Desktop nav */}
          <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1 }}>
            {navLinks.map((link) => (
              <Button
                key={link.href}
                component={Link}
                href={link.href}
                sx={{
                  color: '#0A0A0A',
                  textTransform: 'none',
                  fontWeight: 500,
                  '&:hover': { color: '#0A0A0A', bgcolor: 'rgba(0,0,0,0.04)' },
                }}
              >
                {link.label}
              </Button>
            ))}
            <Button
              variant="contained"
              href={PORTAL_URL}
              sx={{
                ml: 1,
                textTransform: 'none',
                fontWeight: 600,
                bgcolor: '#0A0A0A',
                color: '#FFFFFF',
                borderRadius: 2,
                '&:hover': { bgcolor: '#222222' },
              }}
            >
              Get Started
            </Button>
          </Box>

          {/* Mobile hamburger */}
          <IconButton
            edge="end"
            aria-label="menu"
            onClick={() => setDrawerOpen(true)}
            sx={{ display: { xs: 'flex', md: 'none' }, color: '#0A0A0A' }}
          >
            <MenuIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      {/* Mobile drawer */}
      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: '#FFFFFF',
            color: '#0A0A0A',
          },
        }}
      >
        <Box sx={{ width: 260, pt: 2 }}>
          <List>
            {navLinks.map((link) => (
              <ListItem key={link.href} disablePadding>
                <ListItemButton
                  component={Link}
                  href={link.href}
                  onClick={() => setDrawerOpen(false)}
                  sx={{
                    '&:hover': { bgcolor: 'rgba(0,0,0,0.04)' },
                  }}
                >
                  <ListItemText
                    primary={link.label}
                    primaryTypographyProps={{ sx: { color: '#0A0A0A' } }}
                  />
                </ListItemButton>
              </ListItem>
            ))}
            <ListItem disablePadding>
              <ListItemButton
                component="a"
                href={PORTAL_URL}
                onClick={() => setDrawerOpen(false)}
                sx={{
                  '&:hover': { bgcolor: 'rgba(0,0,0,0.04)' },
                }}
              >
                <ListItemText
                  primary="Get Started"
                  primaryTypographyProps={{ sx: { color: '#0A0A0A', fontWeight: 600 } }}
                />
              </ListItemButton>
            </ListItem>
          </List>
        </Box>
      </Drawer>
    </>
  );
}

# =============================================================================
# BrightPath — SSL Certificate SPKI Pin Extractor (PowerShell / Windows)
# =============================================================================
#
# Usage:
#   .\scripts\extract-cert-pin.ps1 [-Domain brightpath-backend-delta.vercel.app] [-Port 443]
#
# Examples:
#   .\scripts\extract-cert-pin.ps1
#   .\scripts\extract-cert-pin.ps1 -Domain brightpath-backend-delta.vercel.app
#   .\scripts\extract-cert-pin.ps1 -Domain staging.example.com -Port 443
#
# Output:
#   The SHA-256 SPKI pin in Base64 format (44 characters, ending with '=').
#   Copy this value into certificate_pinner.dart before building a release.
#
# Prerequisites:
#   Option A (recommended): openssl on PATH
#     - Install via: winget install ShiningLight.OpenSSL
#     - Or via Git for Windows (bundled): C:\Program Files\Git\usr\bin\openssl.exe
#     - Or via Chocolatey: choco install openssl
#   Option B: .NET fallback (built into Windows — no install needed)
#     - Less precise: hashes the full certificate DER, not just SPKI
#     - Sufficient for testing but NOT recommended for production pins
#
# =============================================================================

param(
    [string]$Domain = "brightpath-backend-delta.vercel.app",
    [int]$Port = 443
)

$ErrorActionPreference = "Stop"

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

function Write-Header {
    Write-Host ""
    Write-Host "BrightPath Certificate Pin Extractor" -ForegroundColor White -NoNewline
    Write-Host " (PowerShell)" -ForegroundColor Cyan
    Write-Host "----------------------------------------"
    Write-Host "  Domain : $Domain" -ForegroundColor Cyan
    Write-Host "  Port   : $Port" -ForegroundColor Cyan
    Write-Host ""
}

function Write-NextSteps {
    param([string]$Pin, [bool]$IsSpki)

    $method = if ($IsSpki) { "SPKI SHA-256 (openssl)" } else { "Full-cert SHA-256 (.NET fallback)" }

    Write-Host ""
    Write-Host "----------------------------------------"
    Write-Host ""
    Write-Host "SHA-256 Pin ($method):" -ForegroundColor Green
    Write-Host ""
    Write-Host "  $Pin" -ForegroundColor White -BackgroundColor DarkGreen
    Write-Host ""
    Write-Host "----------------------------------------"
    Write-Host ""
    Write-Host "Next steps:" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "1. Open:"
    Write-Host "   apps/flutter/lib/core/security/certificate_pinner.dart"
    Write-Host ""
    Write-Host "2. If this is the CURRENT live certificate, set:"
    Write-Host "   static const String _primaryPin = '$Pin';"
    Write-Host ""
    Write-Host "3. If this is the NEXT rotation certificate, set:"
    Write-Host "   static const String _backupPin  = '$Pin';"
    Write-Host ""
    Write-Host "4. NEVER set _primaryPin and _backupPin to the same value."
    Write-Host "   The backup must be a different (future) certificate."
    Write-Host ""
    Write-Host "5. Run the build-time guard before releasing:"
    Write-Host "   dart run apps/flutter/lib/core/security/pin_check.dart"
    Write-Host ""

    if (-not $IsSpki) {
        Write-Host "WARNING: Pin was computed using .NET (full certificate hash)." -ForegroundColor Yellow
        Write-Host "For production builds, use openssl to compute the true SPKI hash." -ForegroundColor Yellow
        Write-Host "Install openssl and re-run this script, or use WSL:" -ForegroundColor Yellow
        Write-Host "  wsl ./scripts/extract-cert-pin.sh $Domain" -ForegroundColor Cyan
        Write-Host ""
    }
}

# ---------------------------------------------------------------------------
# Method A: openssl (preferred — produces true SPKI hash)
# ---------------------------------------------------------------------------

function Get-PinViaOpenssl {
    param([string]$OpensslPath)

    Write-Host "Using openssl for SPKI extraction (recommended)..." -ForegroundColor Green
    Write-Host ""

    # Build the pipeline as a single shell command to avoid temp files
    $cmd = @"
echo "" | "$OpensslPath" s_client -servername $Domain -connect ${Domain}:${Port} 2>NUL | "$OpensslPath" x509 -pubkey -noout | "$OpensslPath" pkey -pubin -outform der | "$OpensslPath" dgst -sha256 -binary | "$OpensslPath" enc -base64
"@

    $pin = cmd /c $cmd 2>$null
    $pin = $pin.Trim()

    if ([string]::IsNullOrEmpty($pin)) {
        throw "openssl returned an empty result. The domain may be unreachable or the certificate invalid."
    }

    return $pin
}

# ---------------------------------------------------------------------------
# Method B: .NET TcpClient (fallback — hashes full certificate, not SPKI)
# ---------------------------------------------------------------------------

function Get-PinViaDotNet {
    Write-Host "openssl not found. Falling back to .NET TLS client." -ForegroundColor Yellow
    Write-Host "Note: This hashes the full certificate DER, not strictly the SPKI." -ForegroundColor Yellow
    Write-Host "      Suitable for development verification; use openssl for production pins." -ForegroundColor Yellow
    Write-Host ""

    Add-Type -AssemblyName System.Net.Http

    $tcpClient = New-Object System.Net.Sockets.TcpClient
    $tcpClient.Connect($Domain, $Port)

    $sslStream = New-Object System.Net.Security.SslStream(
        $tcpClient.GetStream(),
        $false,
        { param($s, $c, $ch, $e) return $true }  # Accept all — we just want the cert
    )

    try {
        $sslStream.AuthenticateAsClient($Domain)
        $cert = $sslStream.RemoteCertificate

        if ($null -eq $cert) {
            throw "No certificate returned by server."
        }

        # Export the raw DER bytes
        $derBytes = $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Cert)

        # SHA-256 hash
        $sha256 = [System.Security.Cryptography.SHA256]::Create()
        $hashBytes = $sha256.ComputeHash($derBytes)

        # Display cert info
        Write-Host "Certificate subject : $($cert.Subject)" -ForegroundColor Cyan
        Write-Host "Certificate issuer  : $($cert.Issuer)" -ForegroundColor Cyan
        $x509 = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 $derBytes
        Write-Host "Valid from          : $($x509.NotBefore)" -ForegroundColor Cyan
        Write-Host "Valid until         : $($x509.NotAfter)" -ForegroundColor Cyan
        Write-Host ""

        return [Convert]::ToBase64String($hashBytes)
    }
    finally {
        $sslStream.Dispose()
        $tcpClient.Dispose()
    }
}

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

Write-Header

$usedSpki = $false

# Locate openssl — check common installation paths on Windows
$opensslCandidates = @(
    "openssl",                                                 # On PATH
    "C:\Program Files\OpenSSL-Win64\bin\openssl.exe",
    "C:\Program Files\OpenSSL\bin\openssl.exe",
    "C:\Program Files\Git\usr\bin\openssl.exe",               # Git for Windows
    "C:\ProgramData\chocolatey\bin\openssl.exe"               # Chocolatey
)

$opensslExe = $null
foreach ($candidate in $opensslCandidates) {
    if (Get-Command $candidate -ErrorAction SilentlyContinue) {
        $opensslExe = $candidate
        Write-Host "Found openssl at: $opensslExe" -ForegroundColor Green
        break
    }
    if (Test-Path $candidate) {
        $opensslExe = $candidate
        Write-Host "Found openssl at: $opensslExe" -ForegroundColor Green
        break
    }
}

try {
    if ($null -ne $opensslExe) {
        $pin = Get-PinViaOpenssl -OpensslPath $opensslExe
        $usedSpki = $true
    } else {
        Write-Host "openssl not found in common locations." -ForegroundColor Yellow
        Write-Host ""
        Write-Host "To install openssl on Windows:" -ForegroundColor Yellow
        Write-Host "  winget install ShiningLight.OpenSSL"
        Write-Host "  choco install openssl"
        Write-Host "  Or use Git for Windows (bundles openssl in C:\Program Files\Git\usr\bin\)"
        Write-Host ""
        Write-Host "Alternatively, run via WSL:" -ForegroundColor Cyan
        Write-Host "  wsl ./scripts/extract-cert-pin.sh $Domain"
        Write-Host ""

        $answer = Read-Host "Proceed with .NET fallback (full-cert hash, not SPKI)? [y/N]"
        if ($answer -notmatch '^[Yy]$') {
            Write-Host "Aborted. Install openssl and re-run." -ForegroundColor Red
            exit 1
        }

        $pin = Get-PinViaDotNet
        $usedSpki = $false
    }

    Write-NextSteps -Pin $pin -IsSpki $usedSpki

    # Copy to clipboard if available
    try {
        $pin | Set-Clipboard
        Write-Host "Pin copied to clipboard." -ForegroundColor Green
    } catch {
        # Set-Clipboard may not be available in all PS environments
    }

    Write-Host "Done." -ForegroundColor Green
    Write-Host ""

} catch {
    Write-Host ""
    Write-Host "Error: $_" -ForegroundColor Red
    Write-Host ""
    Write-Host "Troubleshooting:"
    Write-Host "  1. Verify the domain is reachable:  Test-NetConnection $Domain -Port $Port"
    Write-Host "  2. Check for firewall rules blocking outbound port 443"
    Write-Host "  3. Try the WSL version:  wsl ./scripts/extract-cert-pin.sh $Domain"
    Write-Host ""
    exit 1
}

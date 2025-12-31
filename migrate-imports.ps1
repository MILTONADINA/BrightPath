# Icon mapping from lucide-react to MUI
$iconMapping = @{
    'FileText' = 'DescriptionIcon'
    'Users' = 'GroupIcon'
    'Plus' = 'AddIcon'
    'AlertTriangle' = 'WarningIcon'
    'CheckCircle' = 'CheckCircleIcon'
    'CheckCircle2' = 'CheckCircleIcon'
    'Calendar' = 'CalendarTodayIcon'
    'CalendarIcon' = 'CalendarTodayIcon'
    'Clock' = 'AccessTimeIcon'
    'Settings' = 'SettingsIcon'
    'Search' = 'SearchIcon'
    'Edit' = 'EditIcon'
    'Pencil' = 'EditIcon'
    'Trash2' = 'DeleteIcon'
    'Download' = 'DownloadIcon'
    'Eye' = 'VisibilityIcon'
    'EyeOff' = 'VisibilityOffIcon'
    'Shield' = 'SecurityIcon'
    'ShieldCheck' = 'SecurityIcon'
    'Mail' = 'EmailIcon'
    'Bell' = 'NotificationsIcon'
    'Loader2' = 'CircularProgress'
    'RefreshCw' = 'RefreshIcon'
    'Check' = 'CheckIcon'
    'X' = 'CloseIcon'
    'XCircle' = 'CancelIcon'
    'TrendingUp' = 'TrendingUpIcon'
    'TrendingDown' = 'TrendingDownIcon'
    'User' = 'PersonIcon'
    'UserPlus' = 'PersonAddIcon'
    'UserCog' = 'ManageAccountsIcon'
    'UserCheck' = 'HowToRegIcon'
    'UserMinus' = 'PersonRemoveIcon'
    'ArrowLeft' = 'ArrowBackIcon'
    'ArrowRight' = 'ArrowForwardIcon'
    'DollarSign' = 'AttachMoneyIcon'
    'Upload' = 'CloudUploadIcon'
    'GraduationCap' = 'SchoolIcon'
    'Building2' = 'ApartmentIcon'
    'Lock' = 'LockIcon'
    'Send' = 'SendIcon'
    'MapPin' = 'PlaceIcon'
    'Phone' = 'PhoneIcon'
    'Save' = 'SaveIcon'
    'ExternalLink' = 'OpenInNewIcon'
    'ChevronLeft' = 'ChevronLeftIcon'
    'ChevronRight' = 'ChevronRightIcon'
    'ChevronDown' = 'ExpandMoreIcon'
    'CreditCard' = 'CreditCardIcon'
    'AlertCircle' = 'ErrorIcon'
    'Info' = 'InfoIcon'
    'Award' = 'EmojiEventsIcon'
    'MoreVertical' = 'MoreVertIcon'
    'MoreHorizontal' = 'MoreHorizIcon'
    'Minus' = 'RemoveIcon'
    'Smartphone' = 'SmartphoneIcon'
    'Monitor' = 'MonitorIcon'
    'Tablet' = 'TabletIcon'
    'Database' = 'StorageIcon'
    'Cloud' = 'CloudIcon'
    'CloudOff' = 'CloudOffIcon'
    'Video' = 'VideocamIcon'
    'Grid' = 'GridOnIcon'
    'Shuffle' = 'ShuffleIcon'
    'Bus' = 'DirectionsBusIcon'
    'Gavel' = 'GavelIcon'
    'Home' = 'HomeIcon'
    'Globe' = 'LanguageIcon'
    'BookOpen' = 'MenuBookIcon'
    'Key' = 'VpnKeyIcon'
    'Activity' = 'ShowChartIcon'
    'ClipboardCheck' = 'AssignmentTurnedInIcon'
    'ClipboardList' = 'AssignmentIcon'
    'BarChart3' = 'BarChartIcon'
    'PieChart' = 'PieChartIcon'
    'LineChart' = 'ShowChartIcon'
    'FileSpreadsheet' = 'TableChartIcon'
    'Wand2' = 'AutoFixHighIcon'
    'SlidersHorizontal' = 'TuneIcon'
    'Dot' = 'FiberManualRecordIcon'
    'GripVertical' = 'DragIndicatorIcon'
    'Trophy' = 'EmojiEventsIcon'
    'Medal' = 'MilitaryTechIcon'
    'Star' = 'StarIcon'
    'Heart' = 'FavoriteIcon'
    'Briefcase' = 'WorkIcon'
    'Syringe' = 'VaccinesIcon'
    'File' = 'InsertDriveFileIcon'
    'Copy' = 'ContentCopyIcon'
    'Filter' = 'FilterListIcon'
    'HelpCircle' = 'HelpIcon'
    'LogOut' = 'LogoutIcon'
    'Menu' = 'MenuIcon'
    'Moon' = 'DarkModeIcon'
    'Sun' = 'LightModeIcon'
    'Power' = 'PowerSettingsNewIcon'
    'Zap' = 'FlashOnIcon'
    'Wifi' = 'WifiIcon'
    'WifiOff' = 'WifiOffIcon'
    'Image' = 'ImageIcon'
    'MessageSquare' = 'ChatIcon'
    'MessageCircle' = 'ChatBubbleIcon'
    'List' = 'ListIcon'
    'Layout' = 'DashboardIcon'
    'Inbox' = 'InboxIcon'
    'Archive' = 'ArchiveIcon'
    'Folder' = 'FolderIcon'
    'FolderOpen' = 'FolderOpenIcon'
    'Tag' = 'LabelIcon'
    'Hash' = 'TagIcon'
    'Link' = 'LinkIcon'
    'Paperclip' = 'AttachFileIcon'
    'Printer' = 'PrintIcon'
    'Share' = 'ShareIcon'
    'Share2' = 'ShareIcon'
    'Target' = 'GpsFixedIcon'
    'Palette' = 'PaletteIcon'
    'BellOff' = 'NotificationsOffIcon'
}

# MUI package paths
$muiPaths = @{
    'CircularProgress' = '@mui/material/CircularProgress'
}

# Process a single file
function Process-File {
    param([string]$FilePath)
    
    $content = Get-Content $FilePath -Raw
    if (-not ($content -match 'from\s+[''"]lucide-react[''"]')) {
        return $false
    }
    
    # Find lucide import line(s)
    $importPattern = 'import\s*\{([^}]+)\}\s*from\s*[''"]lucide-react[''"];?'
    $matches = [regex]::Matches($content, $importPattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)
    
    if ($matches.Count -eq 0) {
        return $false
    }
    
    $muiImports = @()
    $muiMaterialImports = @()
    
    foreach ($match in $matches) {
        $icons = $match.Groups[1].Value -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ }
        
        foreach ($icon in $icons) {
            $cleanIcon = $icon.Trim()
            if ($iconMapping.ContainsKey($cleanIcon)) {
                $muiIcon = $iconMapping[$cleanIcon]
                if ($muiPaths.ContainsKey($muiIcon)) {
                    $muiMaterialImports += "import $muiIcon from `"$($muiPaths[$muiIcon])`";"
                } else {
                    $muiImports += "import $muiIcon from `"@mui/icons-material/$($muiIcon -replace 'Icon$', '')`";"
                }
            } else {
                Write-Host "Unknown icon: $cleanIcon in $FilePath" -ForegroundColor Yellow
            }
        }
    }
    
    # Remove lucide imports
    $newContent = $content -replace $importPattern, ''
    
    # Add MUI imports after the first import statement
    $allMuiImports = ($muiImports + $muiMaterialImports) | Select-Object -Unique
    if ($allMuiImports.Count -gt 0) {
        $muiImportBlock = $allMuiImports -join "`r`n"
        
        # Find first import and add after it
        if ($newContent -match '(import\s+[^;]+;)') {
            $firstImport = $Matches[1]
            $newContent = $newContent -replace [regex]::Escape($firstImport), "$firstImport`r`n$muiImportBlock"
        }
    }
    
    # Clean up extra blank lines
    $newContent = $newContent -replace '(\r?\n){3,}', "`r`n`r`n"
    
    Set-Content -Path $FilePath -Value $newContent -NoNewline
    return $true
}

# Main execution
$directory = "d:\BrightPath\src\components"
$files = Get-ChildItem -Path $directory -Recurse -Include "*.tsx","*.ts" | Select-Object -Skip 400 -First 100

$count = 0
foreach ($file in $files) {
    if (Process-File -FilePath $file.FullName) {
        Write-Host "Processed: $($file.Name)"
        $count++
    }
}

Write-Host "`nTotal files processed: $count"

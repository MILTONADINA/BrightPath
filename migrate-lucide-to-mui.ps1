# Comprehensive lucide-react to MUI icon migration script
# This script properly replaces both imports AND usages

$ErrorActionPreference = 'Stop'

# Complete icon mapping: lucide icon name -> [MUI import name, MUI base name for import path]
$iconMap = @{
    'GraduationCap' = @('SchoolIcon', 'School')
    'Users' = @('PeopleIcon', 'People')
    'User' = @('PersonIcon', 'Person')
    'UserCheck' = @('HowToRegIcon', 'HowToReg')
    'UserCog' = @('ManageAccountsIcon', 'ManageAccounts')
    'UserPlus' = @('PersonAddIcon', 'PersonAdd')
    'UserMinus' = @('PersonRemoveIcon', 'PersonRemove')
    'UserX' = @('PersonOffIcon', 'PersonOff')
    'Home' = @('HomeIcon', 'Home')
    'Settings' = @('SettingsIcon', 'Settings')
    'Search' = @('SearchIcon', 'Search')
    'Menu' = @('MenuIcon', 'Menu')
    'Bell' = @('NotificationsIcon', 'Notifications')
    'BellRing' = @('NotificationsActiveIcon', 'NotificationsActive')
    'BellOff' = @('NotificationsOffIcon', 'NotificationsOff')
    'Mail' = @('MailIcon', 'Mail')
    'Calendar' = @('CalendarTodayIcon', 'CalendarToday')
    'CalendarDays' = @('CalendarMonthIcon', 'CalendarMonth')
    'CalendarIcon' = @('CalendarTodayIcon', 'CalendarToday')
    'CalendarPlus' = @('EventIcon', 'Event')
    'CalendarMinus' = @('EventBusyIcon', 'EventBusy')
    'CalendarCheck' = @('EventAvailableIcon', 'EventAvailable')
    'CalendarX' = @('EventBusyIcon', 'EventBusy')
    'Clock' = @('AccessTimeIcon', 'AccessTime')
    'Box' = @('Inventory2Icon', 'Inventory2')
    'Boxes' = @('Inventory2Icon', 'Inventory2')
    'LucideIcon' = @('SvgIconComponent', 'SvgIcon')
    'Check' = @('CheckIcon', 'Check')
    'CheckCircle' = @('CheckCircleIcon', 'CheckCircle')
    'CheckCircle2' = @('CheckCircleIcon', 'CheckCircle')
    'X' = @('CloseIcon', 'Close')
    'XCircle' = @('CancelIcon', 'Cancel')
    'Plus' = @('AddIcon', 'Add')
    'Minus' = @('RemoveIcon', 'Remove')
    'Edit' = @('EditIcon', 'Edit')
    'Edit2' = @('EditIcon', 'Edit')
    'Edit3' = @('EditIcon', 'Edit')
    'Pencil' = @('EditIcon', 'Edit')
    'Trash' = @('DeleteIcon', 'Delete')
    'Trash2' = @('DeleteIcon', 'Delete')
    'Delete' = @('DeleteIcon', 'Delete')
    'Download' = @('DownloadIcon', 'Download')
    'Upload' = @('UploadIcon', 'Upload')
    'UploadCloud' = @('CloudUploadIcon', 'CloudUpload')
    'Link' = @('LinkIcon', 'Link')
    'Link2' = @('LinkIcon', 'Link')
    'ExternalLink' = @('OpenInNewIcon', 'OpenInNew')
    'Star' = @('StarIcon', 'Star')
    'Heart' = @('FavoriteIcon', 'Favorite')
    'Info' = @('InfoIcon', 'Info')
    'AlertCircle' = @('ErrorIcon', 'Error')
    'AlertTriangle' = @('WarningIcon', 'Warning')
    'AlertOctagon' = @('ReportProblemIcon', 'ReportProblem')
    'HelpCircle' = @('HelpIcon', 'Help')
    'Eye' = @('VisibilityIcon', 'Visibility')
    'EyeOff' = @('VisibilityOffIcon', 'VisibilityOff')
    'Lock' = @('LockIcon', 'Lock')
    'Unlock' = @('LockOpenIcon', 'LockOpen')
    'Key' = @('VpnKeyIcon', 'VpnKey')
    'ArrowLeft' = @('ArrowBackIcon', 'ArrowBack')
    'ArrowRight' = @('ArrowForwardIcon', 'ArrowForward')
    'ArrowUp' = @('ArrowUpwardIcon', 'ArrowUpward')
    'ArrowDown' = @('ArrowDownwardIcon', 'ArrowDownward')
    'ChevronDown' = @('KeyboardArrowDownIcon', 'KeyboardArrowDown')
    'ChevronUp' = @('KeyboardArrowUpIcon', 'KeyboardArrowUp')
    'ChevronLeft' = @('ChevronLeftIcon', 'ChevronLeft')
    'ChevronRight' = @('ChevronRightIcon', 'ChevronRight')
    'ChevronsUpDown' = @('UnfoldMoreIcon', 'UnfoldMore')
    'MoreVertical' = @('MoreVertIcon', 'MoreVert')
    'MoreHorizontal' = @('MoreHorizIcon', 'MoreHoriz')
    'Receipt' = @('ReceiptIcon', 'Receipt')
    'BookOpen' = @('MenuBookIcon', 'MenuBook')
    'Book' = @('MenuBookIcon', 'MenuBook')
    'BarChart3' = @('BarChartIcon', 'BarChart')
    'BarChart2' = @('BarChartIcon', 'BarChart')
    'BarChart' = @('BarChartIcon', 'BarChart')
    'LineChart' = @('ShowChartIcon', 'ShowChart')
    'PieChart' = @('PieChartIcon', 'PieChart')
    'TrendingUp' = @('TrendingUpIcon', 'TrendingUp')
    'TrendingDown' = @('TrendingDownIcon', 'TrendingDown')
    'Activity' = @('TimelineIcon', 'Timeline')
    'MessageSquare' = @('ChatIcon', 'Chat')
    'MessageCircle' = @('ChatBubbleIcon', 'ChatBubble')
    'FileText' = @('DescriptionIcon', 'Description')
    'File' = @('InsertDriveFileIcon', 'InsertDriveFile')
    'Files' = @('FolderIcon', 'Folder')
    'Folder' = @('FolderIcon', 'Folder')
    'FolderOpen' = @('FolderOpenIcon', 'FolderOpen')
    'Copy' = @('ContentCopyIcon', 'ContentCopy')
    'Save' = @('SaveIcon', 'Save')
    'Refresh' = @('RefreshIcon', 'Refresh')
    'RefreshCw' = @('RefreshIcon', 'Refresh')
    'RefreshCcw' = @('RefreshIcon', 'Refresh')
    'RotateCcw' = @('ReplayIcon', 'Replay')
    'RotateCw' = @('RefreshIcon', 'Refresh')
    'Filter' = @('FilterListIcon', 'FilterList')
    'SlidersHorizontal' = @('TuneIcon', 'Tune')
    'Grid' = @('GridViewIcon', 'GridView')
    'List' = @('ViewListIcon', 'ViewList')
    'LayoutGrid' = @('GridViewIcon', 'GridView')
    'LayoutList' = @('ViewListIcon', 'ViewList')
    'Image' = @('ImageIcon', 'Image')
    'Camera' = @('CameraAltIcon', 'CameraAlt')
    'Mic' = @('MicIcon', 'Mic')
    'MicOff' = @('MicOffIcon', 'MicOff')
    'Volume2' = @('VolumeUpIcon', 'VolumeUp')
    'VolumeX' = @('VolumeOffIcon', 'VolumeOff')
    'Play' = @('PlayArrowIcon', 'PlayArrow')
    'Pause' = @('PauseIcon', 'Pause')
    'Square' = @('StopIcon', 'Stop')
    'Send' = @('SendIcon', 'Send')
    'Share' = @('ShareIcon', 'Share')
    'Share2' = @('ShareIcon', 'Share')
    'Bookmark' = @('BookmarkIcon', 'Bookmark')
    'Tag' = @('LabelIcon', 'Label')
    'Tags' = @('LabelIcon', 'Label')
    'Flag' = @('FlagIcon', 'Flag')
    'Pin' = @('PushPinIcon', 'PushPin')
    'MapPin' = @('PlaceIcon', 'Place')
    'Phone' = @('PhoneIcon', 'Phone')
    'Printer' = @('PrintIcon', 'Print')
    'Wifi' = @('WifiIcon', 'Wifi')
    'WifiOff' = @('WifiOffIcon', 'WifiOff')
    'Globe' = @('PublicIcon', 'Public')
    'Globe2' = @('PublicIcon', 'Public')
    'Cloud' = @('CloudIcon', 'Cloud')
    'CloudOff' = @('CloudOffIcon', 'CloudOff')
    'Sun' = @('LightModeIcon', 'LightMode')
    'Moon' = @('DarkModeIcon', 'DarkMode')
    'Award' = @('EmojiEventsIcon', 'EmojiEvents')
    'Trophy' = @('EmojiEventsIcon', 'EmojiEvents')
    'Zap' = @('BoltIcon', 'Bolt')
    'Sparkles' = @('AutoAwesomeIcon', 'AutoAwesome')
    'Sparkle' = @('AutoAwesomeIcon', 'AutoAwesome')
    'School' = @('SchoolIcon', 'School')
    'Building' = @('ApartmentIcon', 'Apartment')
    'Building2' = @('BusinessIcon', 'Business')
    'Library' = @('LocalLibraryIcon', 'LocalLibrary')
    'LogOut' = @('LogoutIcon', 'Logout')
    'LogIn' = @('LoginIcon', 'Login')
    'CreditCard' = @('CreditCardIcon', 'CreditCard')
    'DollarSign' = @('AttachMoneyIcon', 'AttachMoney')
    'Percent' = @('PercentIcon', 'Percent')
    'Layers' = @('LayersIcon', 'Layers')
    'Package' = @('InventoryIcon', 'Inventory')
    'ShoppingCart' = @('ShoppingCartIcon', 'ShoppingCart')
    'Truck' = @('LocalShippingIcon', 'LocalShipping')
    'Gift' = @('CardGiftcardIcon', 'CardGiftcard')
    'Briefcase' = @('WorkIcon', 'Work')
    'Shield' = @('SecurityIcon', 'Security')
    'ShieldCheck' = @('VerifiedUserIcon', 'VerifiedUser')
    'ShieldAlert' = @('GppMaybeIcon', 'GppMaybe')
    'Terminal' = @('TerminalIcon', 'Terminal')
    'Code' = @('CodeIcon', 'Code')
    'Database' = @('StorageIcon', 'Storage')
    'Server' = @('DnsIcon', 'Dns')
    'Cpu' = @('MemoryIcon', 'Memory')
    'HardDrive' = @('StorageIcon', 'Storage')
    'Clipboard' = @('AssignmentIcon', 'Assignment')
    'ClipboardList' = @('AssignmentIcon', 'Assignment')
    'ClipboardCheck' = @('AssignmentTurnedInIcon', 'AssignmentTurnedIn')
    'Newspaper' = @('ArticleIcon', 'Article')
    'FileSpreadsheet' = @('TableChartIcon', 'TableChart')
    'Layout' = @('DashboardIcon', 'Dashboard')
    'LayoutDashboard' = @('DashboardIcon', 'Dashboard')
    'Palette' = @('PaletteIcon', 'Palette')
    'Paintbrush' = @('BrushIcon', 'Brush')
    'CircleUserRound' = @('AccountCircleIcon', 'AccountCircle')
    'UserCircle' = @('AccountCircleIcon', 'AccountCircle')
    'Smile' = @('SentimentSatisfiedIcon', 'SentimentSatisfied')
    'History' = @('HistoryIcon', 'History')
    'Timer' = @('TimerIcon', 'Timer')
    'Hourglass' = @('HourglassEmptyIcon', 'HourglassEmpty')
    'AlarmClock' = @('AlarmIcon', 'Alarm')
    'Video' = @('VideocamIcon', 'Videocam')
    'VideoOff' = @('VideocamOffIcon', 'VideocamOff')
    'Monitor' = @('DesktopWindowsIcon', 'DesktopWindows')
    'Smartphone' = @('SmartphoneIcon', 'Smartphone')
    'Tablet' = @('TabletIcon', 'Tablet')
    'Laptop' = @('LaptopIcon', 'Laptop')
    'Maximize' = @('FullscreenIcon', 'Fullscreen')
    'Minimize' = @('FullscreenExitIcon', 'FullscreenExit')
    'Expand' = @('OpenInFullIcon', 'OpenInFull')
    'ZoomIn' = @('ZoomInIcon', 'ZoomIn')
    'ZoomOut' = @('ZoomOutIcon', 'ZoomOut')
    'Move' = @('OpenWithIcon', 'OpenWith')
    'MousePointer' = @('MouseIcon', 'Mouse')
    'ThumbsUp' = @('ThumbUpIcon', 'ThumbUp')
    'ThumbsDown' = @('ThumbDownIcon', 'ThumbDown')
    'Flame' = @('WhatshotIcon', 'Whatshot')
    'Leaf' = @('EcoIcon', 'Eco')
    'Scissors' = @('ContentCutIcon', 'ContentCut')
    'Paperclip' = @('AttachFileIcon', 'AttachFile')
    'AtSign' = @('AlternateEmailIcon', 'AlternateEmail')
    'Hash' = @('TagIcon', 'Tag')
    'Type' = @('TextFieldsIcon', 'TextFields')
    'Bold' = @('FormatBoldIcon', 'FormatBold')
    'Italic' = @('FormatItalicIcon', 'FormatItalic')
    'Underline' = @('FormatUnderlinedIcon', 'FormatUnderlined')
    'AlignLeft' = @('FormatAlignLeftIcon', 'FormatAlignLeft')
    'AlignCenter' = @('FormatAlignCenterIcon', 'FormatAlignCenter')
    'AlignRight' = @('FormatAlignRightIcon', 'FormatAlignRight')
    'Quote' = @('FormatQuoteIcon', 'FormatQuote')
    'Loader2' = @('CircularProgress', 'CircularProgress')
    'Loader' = @('CircularProgress', 'CircularProgress')
    'LoaderCircle' = @('CircularProgress', 'CircularProgress')
    'Circle' = @('CircleIcon', 'Circle')
    'CircleDot' = @('RadioButtonCheckedIcon', 'RadioButtonChecked')
    'CircleSlash' = @('BlockIcon', 'Block')
    'Ban' = @('BlockIcon', 'Block')
    'Slash' = @('BlockIcon', 'Block')
    'Power' = @('PowerSettingsNewIcon', 'PowerSettingsNew')
    'Cookie' = @('CookieIcon', 'Cookie')
    'Languages' = @('TranslateIcon', 'Translate')
    'Accessibility' = @('AccessibilityIcon', 'Accessibility')
    'Contrast' = @('ContrastIcon', 'Contrast')
    'PersonStanding' = @('AccessibilityNewIcon', 'AccessibilityNew')
    'Keyboard' = @('KeyboardIcon', 'Keyboard')
    'Focus' = @('CenterFocusStrongIcon', 'CenterFocusStrong')
    'ScanLine' = @('QrCodeScannerIcon', 'QrCodeScanner')
    'QrCode' = @('QrCodeIcon', 'QrCode')
    'Barcode' = @('QrCodeIcon', 'QrCode')
    'Megaphone' = @('CampaignIcon', 'Campaign')
    'BadgeCheck' = @('VerifiedIcon', 'Verified')
    'BadgeX' = @('DoNotDisturbOnIcon', 'DoNotDisturbOn')
    'Handshake' = @('HandshakeIcon', 'Handshake')
    'Scale' = @('BalanceIcon', 'Balance')
    'Gavel' = @('GavelIcon', 'Gavel')
    'Car' = @('DirectionsCarIcon', 'DirectionsCar')
    'Bus' = @('DirectionsBusIcon', 'DirectionsBus')
    'Train' = @('TrainIcon', 'Train')
    'Plane' = @('FlightIcon', 'Flight')
    'Hospital' = @('LocalHospitalIcon', 'LocalHospital')
    'Stethoscope' = @('MedicalServicesIcon', 'MedicalServices')
    'Syringe' = @('VaccinesIcon', 'Vaccines')
    'Pill' = @('MedicationIcon', 'Medication')
    'Apple' = @('AppleIcon', 'Apple')
    'Sandwich' = @('LunchDiningIcon', 'LunchDining')
    'Coffee' = @('CoffeeIcon', 'Coffee')
    'UtensilsCrossed' = @('RestaurantIcon', 'Restaurant')
    'ChefHat' = @('RestaurantMenuIcon', 'RestaurantMenu')
    'Baby' = @('ChildCareIcon', 'ChildCare')
    'Backpack' = @('BackpackIcon', 'Backpack')
    'GraduationCapIcon' = @('SchoolIcon', 'School')
    'Ruler' = @('StraightenIcon', 'Straighten')
    'Calculator' = @('CalculateIcon', 'Calculate')
    'Atom' = @('ScienceIcon', 'Science')
    'Microscope' = @('BiotechIcon', 'Biotech')
    'TestTube' = @('ScienceIcon', 'Science')
    'FlaskConical' = @('ScienceIcon', 'Science')
    'BookMarked' = @('BookmarkIcon', 'Bookmark')
    'BookCopy' = @('LibraryBooksIcon', 'LibraryBooks')
    'NotebookPen' = @('CreateIcon', 'Create')
    'Highlighter' = @('HighlightIcon', 'Highlight')
    'PenTool' = @('CreateIcon', 'Create')
    'Eraser' = @('AutoFixOffIcon', 'AutoFixOff')
    'Lightbulb' = @('LightbulbIcon', 'Lightbulb')
    'BrainCircuit' = @('PsychologyIcon', 'Psychology')
    'Cog' = @('SettingsIcon', 'Settings')
    'Wrench' = @('BuildIcon', 'Build')
    'Hammer' = @('ConstructionIcon', 'Construction')
    'Target' = @('GpsFixedIcon', 'GpsFixed')
    'Crosshair' = @('CenterFocusStrongIcon', 'CenterFocusStrong')
    'Navigation' = @('NavigationIcon', 'Navigation')
    'Compass' = @('ExploreIcon', 'Explore')
    'ArrowUpRight' = @('CallMadeIcon', 'CallMade')
    'ArrowDownRight' = @('CallReceivedIcon', 'CallReceived')
    'CornerDownRight' = @('SubdirectoryArrowRightIcon', 'SubdirectoryArrowRight')
    'CornerDownLeft' = @('SubdirectoryArrowLeftIcon', 'SubdirectoryArrowLeft')
    'Undo' = @('UndoIcon', 'Undo')
    'Redo' = @('RedoIcon', 'Redo')
    'Repeat' = @('RepeatIcon', 'Repeat')
    'Shuffle' = @('ShuffleIcon', 'Shuffle')
    'SkipBack' = @('SkipPreviousIcon', 'SkipPrevious')
    'SkipForward' = @('SkipNextIcon', 'SkipNext')
    'Rewind' = @('FastRewindIcon', 'FastRewind')
    'FastForward' = @('FastForwardIcon', 'FastForward')
    'StepBack' = @('SkipPreviousIcon', 'SkipPrevious')
    'StepForward' = @('SkipNextIcon', 'SkipNext')
    'Rss' = @('RssFeedIcon', 'RssFeed')
    'Cast' = @('CastIcon', 'Cast')
    'ScreenShare' = @('ScreenShareIcon', 'ScreenShare')
    'PictureInPicture' = @('PictureInPictureIcon', 'PictureInPicture')
}

# Dynamically find ALL files with lucide-react imports (both .ts and .tsx)
$files = Get-ChildItem -Path 'D:\BrightPath\src' -Recurse -Include "*.ts","*.tsx" | ForEach-Object {
    $content = Get-Content $_.FullName -Raw -ErrorAction SilentlyContinue
    if ($content -match 'from\s+[''"]lucide-react[''"]') {
        $_.FullName
    }
} | Where-Object { $_ -ne $null }

Write-Host "Found $($files.Count) files with lucide-react imports"

$totalFixed = 0
$filesModified = @()

foreach ($filePath in $files) {
    if (-not (Test-Path $filePath)) {
        Write-Host "SKIP (not found): $filePath"
        continue
    }

    $content = Get-Content $filePath -Raw -Encoding UTF8
    if (-not $content) { continue }

    # Find lucide-react import statement
    $lucideImportMatch = [regex]::Match($content, 'import\s*\{([^}]+)\}\s*from\s*[''"]lucide-react[''"];?')
    
    if (-not $lucideImportMatch.Success) {
        Write-Host "SKIP (no lucide import): $($filePath | Split-Path -Leaf)"
        continue
    }

    $modified = $false
    $newContent = $content
    $importedIcons = $lucideImportMatch.Groups[1].Value -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }
    
    $muiImports = @()
    $replacements = @{}
    
    foreach ($icon in $importedIcons) {
        $iconName = $icon.Trim()
        if ($iconMap.ContainsKey($iconName)) {
            $muiIconName = $iconMap[$iconName][0]
            $muiBaseName = $iconMap[$iconName][1]
            
            # Special handling for CircularProgress (from @mui/material not icons-material)
            if ($muiIconName -eq 'CircularProgress') {
                $muiImports += "import CircularProgress from `"@mui/material/CircularProgress`";"
            } else {
                $muiImports += "import $muiIconName from `"@mui/icons-material/$muiBaseName`";"
            }
            $replacements[$iconName] = $muiIconName
            $modified = $true
        } else {
            Write-Host "  WARNING: No mapping for icon '$iconName' in $($filePath | Split-Path -Leaf)"
        }
    }
    
    if ($modified) {
        # Remove the lucide-react import line
        $newContent = $newContent -replace 'import\s*\{[^}]+\}\s*from\s*[''"]lucide-react[''"];?\r?\n?', ''
        
        # Add MUI imports at the top (after first import)
        $muiImportBlock = ($muiImports | Sort-Object -Unique) -join "`r`n"
        
        # Find first import statement and add after it
        $firstImportMatch = [regex]::Match($newContent, 'import\s+.+?;\r?\n')
        if ($firstImportMatch.Success) {
            $insertPos = $firstImportMatch.Index + $firstImportMatch.Length
            $newContent = $newContent.Substring(0, $insertPos) + $muiImportBlock + "`r`n" + $newContent.Substring($insertPos)
        }
        
        # Replace all icon usages in JSX and object properties
        foreach ($oldIcon in $replacements.Keys) {
            $newIcon = $replacements[$oldIcon]
            # Replace JSX opening tags: <OldIcon -> <NewIcon
            $newContent = $newContent -replace "<$oldIcon(\s|>|/)", "<$newIcon`$1"
            # Replace JSX closing tags: </OldIcon> -> </NewIcon>
            $newContent = $newContent -replace "</$oldIcon>", "</$newIcon>"
            # Replace icon property references: icon: OldIcon -> icon: NewIcon
            $newContent = $newContent -replace "icon:\s*$oldIcon\b", "icon: $newIcon"
            # Replace as component references: Icon={OldIcon} or icon={OldIcon}
            $newContent = $newContent -replace "Icon=\{$oldIcon\}", "Icon={$newIcon}"
            $newContent = $newContent -replace "icon=\{$oldIcon\}", "icon={$newIcon}"
            # Replace in arrays/objects: { OldIcon, -> { NewIcon,
            $newContent = $newContent -replace "\{\s*$oldIcon\s*,", "{ $newIcon,"
            # Replace variable assignments: const x = OldIcon
            $newContent = $newContent -replace "=\s*$oldIcon\s*;", "= $newIcon;"
        }
        
        Set-Content $filePath -Value $newContent -NoNewline -Encoding UTF8
        Write-Host "FIXED: $($filePath | Split-Path -Leaf)"
        $totalFixed++
        $filesModified += $filePath | Split-Path -Leaf
    }
}

Write-Host ""
Write-Host "=== SUMMARY ==="
Write-Host "Total files modified: $totalFixed"
Write-Host "Done!"

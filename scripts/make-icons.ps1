# Erzeugt alle App- und PWA-Symbole aus assets/images/ui/emblem.png (einmalig bzw. nach Logo-Wechsel).
# Aufruf (im Repo-Ordner):  powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/make-icons.ps1
# Danach:  node scripts/make-ico.mjs
# Hinweis: Diese Datei absichtlich nur mit ASCII-Zeichen (Windows PowerShell 5.1 liest sonst falsch).

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root   = Split-Path -Parent $PSScriptRoot
$game   = Join-Path $root 'Geheimniss von Lockley'
$emblem = Join-Path $game 'assets\images\ui\emblem.png'
$build  = Join-Path $root 'build'
$icons  = Join-Path $game 'icons'
New-Item -ItemType Directory -Force -Path $build, $icons | Out-Null

$bgColor = [System.Drawing.ColorTranslator]::FromHtml('#120c1a')

# 1) Master-Icon 512x512: dunkler Grund + Emblem (96 px * 4 = 384 px, exakt ganzzahlig vergroessert)
$bmp = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear($bgColor)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
$em = [System.Drawing.Image]::FromFile($emblem)
$g.DrawImage($em, 64, 64, 384, 384)
$g.Dispose()
$master = New-Object System.Drawing.Bitmap $bmp
$bmp.Dispose()

function Save-Scaled($srcBmp, [int]$size, [string]$outPath) {
  $dst = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $dg = [System.Drawing.Graphics]::FromImage($dst)
  $dg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $dg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $dg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $ia = New-Object System.Drawing.Imaging.ImageAttributes
  $ia.SetWrapMode([System.Drawing.Drawing2D.WrapMode]::TileFlipXY)
  $rect = New-Object System.Drawing.Rectangle 0, 0, $size, $size
  $dg.DrawImage($srcBmp, $rect, 0, 0, $srcBmp.Width, $srcBmp.Height, [System.Drawing.GraphicsUnit]::Pixel, $ia)
  $dg.Dispose()
  $dst.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
}

# 2) ICO-Groessen + Windows-App-Symbol
foreach ($s in 256, 128, 64, 48, 32, 16) { Save-Scaled $master $s (Join-Path $build "icon-$s.png") }
Save-Scaled $master 512 (Join-Path $build 'icon.png')

# 3) PWA-Symbole
Save-Scaled $master 192 (Join-Path $icons 'icon-192.png')
Save-Scaled $master 512 (Join-Path $icons 'icon-512.png')
Save-Scaled $master 180 (Join-Path $icons 'apple-touch-icon.png')

# 4) Maskable-Icon: Emblem nur auf den inneren 60 Prozent (Sicherheitsbereich), Rest einfarbig
$mb = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$mg = [System.Drawing.Graphics]::FromImage($mb)
$mg.Clear($bgColor)
$mg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$mg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$mg.DrawImage($em, 112, 112, 288, 288)
$mg.Dispose()
$mb.Save((Join-Path $icons 'icon-maskable-512.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$mb.Dispose()

# 5) Android: normales Icon + Vordergrund fuer adaptive Icons (transparenter Grund, Emblem mittig)
$andRes = Join-Path $root 'android\app\src\main\res'
if (Test-Path $andRes) {
  $dens = @{ 'mdpi' = 1.0; 'hdpi' = 1.5; 'xhdpi' = 2.0; 'xxhdpi' = 3.0; 'xxxhdpi' = 4.0 }
  foreach ($k in $dens.Keys) {
    $f = $dens[$k]
    $dir = Join-Path $andRes "mipmap-$k"
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    Save-Scaled $master ([int](48 * $f)) (Join-Path $dir 'ic_launcher.png')
    Save-Scaled $master ([int](48 * $f)) (Join-Path $dir 'ic_launcher_round.png')
    $fgSize = [int](108 * $f)
    $fgBmp = New-Object System.Drawing.Bitmap $fgSize, $fgSize, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $fgG = [System.Drawing.Graphics]::FromImage($fgBmp)
    $fgG.Clear([System.Drawing.Color]::Transparent)
    $fgG.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
    $fgG.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
    $emSize = [int](72 * $f)
    $off = [int](($fgSize - $emSize) / 2)
    $fgG.DrawImage($em, $off, $off, $emSize, $emSize)
    $fgG.Dispose()
    $fgBmp.Save((Join-Path $dir 'ic_launcher_foreground.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    $fgBmp.Dispose()
  }
  Write-Host 'Android-Icons nach android/app/src/main/res geschrieben.'
} else {
  Write-Host 'Android-Ordner noch nicht vorhanden - Android-Icons spaeter mit diesem Skript nachholen.'
}

$em.Dispose()
$master.Dispose()
Write-Host 'Fertig: build/icon-*.png, build/icon.png und Geheimniss von Lockley/icons/*.'

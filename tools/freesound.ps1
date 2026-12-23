<#
.SYNOPSIS
  Hilfsskript fuer die Freesound-APIv2 (Suchen, Infos abrufen, Vorschau herunterladen).

.DESCRIPTION
  Liest den API-Schluessel ausschliesslich aus C:\Users\gregx\.freesound_key.txt
  (bzw. -KeyPath). Es wird kein Key im Skript gespeichert oder ausgegeben.

.EXAMPLE
  .\tools\freesound.ps1 -Action search -Query "sword hit" -PageSize 5
  .\tools\freesound.ps1 -Action search -Query "door creak" -Filter 'license:"Creative Commons 0"'
  .\tools\freesound.ps1 -Action info -SoundId 12345
  .\tools\freesound.ps1 -Action download -SoundId 12345 -Format mp3 -OutPath "Geheimniss von Lockley\assets\audio\sfx\sword.mp3"
#>

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("search", "info", "download")]
  [string]$Action,

  [string]$Query,

  [int]$SoundId,

  [ValidateRange(1, 50)]
  [int]$PageSize = 5,

  [string]$Filter,

  [ValidateSet("score", "duration_desc", "duration_asc", "created_desc", "created_asc", "downloads_desc", "downloads_asc", "rating_desc", "rating_asc")]
  [string]$Sort = "score",

  [ValidateSet("mp3", "ogg")]
  [string]$Format = "mp3",

  [string]$OutPath,

  [string]$KeyPath = (Join-Path $env:USERPROFILE ".freesound_key.txt")
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

function Get-FreesoundApiKey {
  param([string]$Path)

  if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
    throw "Freesound-API-Key-Datei nicht gefunden: $Path"
  }

  $raw = Get-Content -LiteralPath $Path -Raw
  $key = if ($null -eq $raw) { "" } else { $raw.Trim() }
  if ([string]::IsNullOrWhiteSpace($key)) {
    throw "Freesound-API-Key-Datei ist leer: $Path"
  }
  return $key
}

function Invoke-FreesoundGet {
  param(
    [string]$Endpoint,
    [hashtable]$QueryParams,
    [string]$ApiKey
  )

  $parts = @()
  foreach ($k in $QueryParams.Keys) {
    $v = [string]$QueryParams[$k]
    if (-not [string]::IsNullOrEmpty($v)) {
      $parts += ("{0}={1}" -f [System.Uri]::EscapeDataString($k), [System.Uri]::EscapeDataString($v))
    }
  }
  $parts += ("token={0}" -f [System.Uri]::EscapeDataString($ApiKey))
  $uri = "https://freesound.org/apiv2/$Endpoint`?" + ($parts -join "&")

  try {
    return Invoke-RestMethod -Uri $uri -Method Get -TimeoutSec 20
  } catch {
    $status = ""
    if ($_.Exception.Response) {
      try { $status = " (HTTP $([int]$_.Exception.Response.StatusCode))" } catch {}
    }
    $msg = $_.Exception.Message
    if (-not [string]::IsNullOrEmpty($ApiKey)) {
      $msg = $msg.Replace($ApiKey, "***")
    }
    throw "Freesound-API-Fehler bei '$Endpoint'$status`: $msg"
  }
}

$apiKey = Get-FreesoundApiKey -Path $KeyPath

switch ($Action) {
  "search" {
    if ([string]::IsNullOrWhiteSpace($Query)) {
      throw "Fuer -Action search muss -Query angegeben werden."
    }

    $params = @{
      query     = $Query
      page_size = [string]$PageSize
      sort      = $Sort
      fields    = "id,name,duration,license,username,url,previews,tags"
    }
    if (-not [string]::IsNullOrWhiteSpace($Filter)) {
      $params.filter = $Filter
    }

    $resp = Invoke-FreesoundGet -Endpoint "search/text/" -QueryParams $params -ApiKey $apiKey
    foreach ($s in $resp.results) {
      [PSCustomObject]@{
        id              = $s.id
        name            = $s.name
        duration_sec    = [Math]::Round([double]$s.duration, 2)
        license         = $s.license
        username        = $s.username
        url             = $s.url
        preview_hq_mp3  = $s.previews.'preview-hq-mp3'
        preview_hq_ogg  = $s.previews.'preview-hq-ogg'
      }
    }
  }

  "info" {
    if ($SoundId -le 0) {
      throw "Fuer -Action info muss -SoundId (> 0) angegeben werden."
    }

    $resp = Invoke-FreesoundGet -Endpoint "sounds/$SoundId/" -QueryParams @{} -ApiKey $apiKey
    [PSCustomObject]@{
      id             = $resp.id
      name           = $resp.name
      description    = $resp.description
      duration_sec   = [Math]::Round([double]$resp.duration, 2)
      license        = $resp.license
      username       = $resp.username
      url            = $resp.url
      tags           = ($resp.tags -join ", ")
      preview_hq_mp3 = $resp.previews.'preview-hq-mp3'
      preview_hq_ogg = $resp.previews.'preview-hq-ogg'
      preview_lq_mp3 = $resp.previews.'preview-lq-mp3'
      preview_lq_ogg = $resp.previews.'preview-lq-ogg'
    }
  }

  "download" {
    if ($SoundId -le 0) {
      throw "Fuer -Action download muss -SoundId (> 0) angegeben werden."
    }
    if ([string]::IsNullOrWhiteSpace($OutPath)) {
      throw "Fuer -Action download muss -OutPath angegeben werden."
    }

    $resp = Invoke-FreesoundGet -Endpoint "sounds/$SoundId/" -QueryParams @{
      fields = "id,name,duration,license,username,url,previews"
    } -ApiKey $apiKey

    $candidates = if ($Format -eq "ogg") {
      @("preview-hq-ogg", "preview-lq-ogg", "preview-hq-mp3", "preview-lq-mp3")
    } else {
      @("preview-hq-mp3", "preview-lq-mp3", "preview-hq-ogg", "preview-lq-ogg")
    }

    $chosenKey = $null
    $previewUrl = $null
    foreach ($c in $candidates) {
      $val = $resp.previews.$c
      if (-not [string]::IsNullOrWhiteSpace($val)) {
        $chosenKey = $c
        $previewUrl = $val
        break
      }
    }

    if ([string]::IsNullOrWhiteSpace($previewUrl)) {
      throw "Keine Vorschau-URL fuer Sound $SoundId gefunden."
    }

    $parent = Split-Path -Path $OutPath -Parent
    if (-not [string]::IsNullOrWhiteSpace($parent) -and -not (Test-Path -LiteralPath $parent)) {
      New-Item -ItemType Directory -Path $parent -Force | Out-Null
    }

    Invoke-WebRequest -Uri $previewUrl -OutFile $OutPath -UseBasicParsing -TimeoutSec 30
    $fileInfo = Get-Item -LiteralPath $OutPath

    [PSCustomObject]@{
      id           = $resp.id
      name         = $resp.name
      username     = $resp.username
      license      = $resp.license
      duration_sec = [Math]::Round([double]$resp.duration, 2)
      url          = $resp.url
      preview_used = $chosenKey
      out_path     = $fileInfo.FullName
      bytes        = $fileInfo.Length
    }
  }
}

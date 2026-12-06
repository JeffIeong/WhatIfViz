param([Parameter(Mandatory)][string]$Timeline)
$ErrorActionPreference = 'Stop'
$shots = (Get-Content -LiteralPath $Timeline -Raw -Encoding UTF8 | ConvertFrom-Json).shots
$dir = Split-Path -LiteralPath $Timeline
$voice = New-Object -ComObject SAPI.SpVoice
$english = @($voice.GetVoices() | Where-Object {
    @($_.GetAttribute('Language').Split(';') | Where-Object { ([Convert]::ToInt32($_,16) -band 0x3ff) -eq 9 }).Count -gt 0
})
if (!$english.Count) { throw 'Install an English Windows desktop speech voice for narrated MP4 export.' }
$voice.Voice = $english[0]
foreach ($shot in $shots) {
    if ([string]::IsNullOrWhiteSpace($shot.line)) { continue }
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Format.Type = 22
    $stream.Open((Join-Path $dir ($shot.id + '.wav')), 3, $false)
    try {
        $voice.AudioOutputStream = $stream
        # SVSFIsNotXML keeps author-entered text literal.
        $null = $voice.Speak([string]$shot.line, 16)
    } finally {
        $stream.Close()
    }
}
$voice.Voice.GetDescription()

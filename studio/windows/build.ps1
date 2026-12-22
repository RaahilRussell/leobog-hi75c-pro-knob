# Builds Hi75C-Studio.exe as one file and runs its self-test. Needs only Windows and internet access.
$ErrorActionPreference = 'Stop'
$version = '1.0.4402.50'
$hash = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
$here = $PSScriptRoot; $root = Resolve-Path "$here/../.."; $tmp = "$here/obj"; $sdk = "$tmp/sdk"
New-Item -ItemType Directory -Force $tmp | Out-Null
if (-not (Test-Path "$tmp/sdk.zip")) { Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile "$tmp/sdk.zip" }
if ((Get-FileHash "$tmp/sdk.zip").Hash -ne $hash) { throw 'WebView2 package does not match its expected hash' }
Expand-Archive "$tmp/sdk.zip" $sdk -Force
$own = Get-Content "$root/LICENSE" -Raw
$ms = Get-Content "$sdk/LICENSE.txt" -Raw
$notice = Get-Content "$sdk/NOTICE.txt" -Raw
[IO.File]::WriteAllText("$tmp/licenses.txt", "Hi75C Studio`n`n$own`n`nMicrosoft WebView2 SDK`n`n$ms`n`n$notice")
$lib = "$sdk/lib/net462"; $out = "$root/Hi75C-Studio.exe"
& "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$out" `
  "/win32icon:$here/icon.ico" "/win32manifest:$here/app.manifest" `
  "/r:$lib/Microsoft.Web.WebView2.Core.dll" "/r:$lib/Microsoft.Web.WebView2.WinForms.dll" /r:System.Web.Extensions.dll `
  "/res:$lib/Microsoft.Web.WebView2.Core.dll,Microsoft.Web.WebView2.Core.dll" "/res:$lib/Microsoft.Web.WebView2.WinForms.dll,Microsoft.Web.WebView2.WinForms.dll" `
  "/res:$sdk/runtimes/win-x64/native/WebView2Loader.dll,WebView2Loader.dll" "/res:$root/Hi75C-Studio.html,page.html" "/res:$tmp/licenses.txt,licenses.txt" `
  "$here/Studio.cs"
if ($LASTEXITCODE) { throw 'Studio build failed' }
# Test a copy in an empty folder, so nothing beside the exe can help it start.
$alone = "$tmp/alone"; New-Item -ItemType Directory -Force $alone | Out-Null; Copy-Item $out $alone
$p = Start-Process "$alone/Hi75C-Studio.exe" -ArgumentList '--selftest', "`"$tmp/selftest.txt`"" -PassThru
if (-not $p.WaitForExit(90000)) { $p.Kill(); throw 'Self-test timed out' }
$result = Get-Content "$tmp/selftest.txt" -Raw; Write-Output $result
if ($p.ExitCode -or $result -notmatch '^PASS') { throw 'Self-test failed' }
Write-Output "Built $([math]::Round((Get-Item $out).Length / 1MB, 2)) MB"

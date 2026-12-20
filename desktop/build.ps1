$ErrorActionPreference="Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$version="1.0.4402.50"
if (!(Test-Path .qa/webview/lib/net462/Microsoft.Web.WebView2.Core.dll)){
    New-Item -ItemType Directory .qa -Force | Out-Null
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile .qa/webview.zip
    Expand-Archive -Path .qa/webview.zip -DestinationPath .qa/webview
}
$lib=".qa/webview/lib/net462"
$native=".qa/webview/runtimes/win-x64/native/WebView2Loader.dll"
$core="Microsoft.Web.WebView2.Core.dll"
$ui="Microsoft.Web.WebView2.WinForms.dll"
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /target:winexe /reference:System.Web.Extensions.dll /platform:x64 /optimize+ /win32icon:src/mm.ico /out:.qa/Texturer.exe "/reference:$lib/$core" "/reference:$lib/$ui" "/resource:$lib/$core,$core" "/resource:$lib/$ui,$ui" "/resource:$native,WebView2Loader.dll" "/resource:Texturer.html,Texturer.html" "/resource:.qa/webview/LICENSE.txt,LICENSE.txt" "/resource:.qa/webview/NOTICE.txt,NOTICE.txt" /codepage:65001 desktop\Texturer.cs
if ($LASTEXITCODE -ne 0){throw 'Compilation failed'}
Get-Item .qa/Texturer.exe | Select-Object Name,Length

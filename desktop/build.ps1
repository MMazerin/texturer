$ErrorActionPreference="Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$version="1.0.4402.50"
if (!(Test-Path .qa/webview/lib/net462/Microsoft.Web.WebView2.Core.dll)){
    New-Item -ItemType Directory .qa -Force | Out-Null
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile .qa/webview.zip
    Expand-Archive -Path .qa/webview.zip -DestinationPath .qa/webview
}
$vcvars=Get-ChildItem "C:/Program Files/Microsoft Visual Studio/*/*/VC/Auxiliary/Build/vcvars64.bat" | Select-Object -Last 1
if(!$vcvars){throw "Visual Studio x64 C++ requis / required"}
& cmd.exe /d /c "call `"$($vcvars.FullName)`" >nul && cl /nologo /std:c++17 /EHsc /O2 /MT /LD /Fo.qa/Normals.obj desktop/Normals.cpp /link /OUT:.qa/TexturerNormals.dll /IMPLIB:.qa/Normals.lib"
if($LASTEXITCODE){throw "C++"}
$wpf="$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/WPF"
$lib=".qa/webview/lib/net462"
$native=".qa/webview/runtimes/win-x64/native/WebView2Loader.dll"
$core="Microsoft.Web.WebView2.Core.dll"
$ui="Microsoft.Web.WebView2.WinForms.dll"
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /target:winexe /reference:System.Web.Extensions.dll /reference:System.Xaml.dll /platform:x64 /optimize+ /win32icon:src/mm.ico /out:.qa/Texturer.exe "/reference:$lib/$core" "/reference:$lib/$ui" "/resource:$lib/$core,$core" "/resource:$lib/$ui,$ui" "/resource:$native,WebView2Loader.dll" "/resource:Texturer.html,Texturer.html" "/resource:.qa/webview/LICENSE.txt,LICENSE.txt" "/resource:.qa/webview/NOTICE.txt,NOTICE.txt" "/reference:$wpf/WindowsBase.dll" "/reference:$wpf/PresentationCore.dll" "/resource:.qa/TexturerNormals.dll,TexturerNormals.dll" /codepage:65001 desktop\Texturer.cs desktop\Native.cs
if ($LASTEXITCODE -ne 0){throw 'Compilation failed'}
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /target:winexe /reference:Microsoft.CSharp.dll /platform:x64 /optimize+ /win32icon:src/mm.ico /out:.qa/Texturer-Setup.exe "/resource:.qa/Texturer.exe,Texturer.exe" /codepage:65001 desktop\Setup.cs
if ($LASTEXITCODE -ne 0){throw 'Setup failed'}
Get-Item .qa/Texturer.exe,.qa/Texturer-Setup.exe | Select-Object Name,Length

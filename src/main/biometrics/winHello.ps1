# Windows Hello Native Biometric Bridge
param (
    [string]$Action = "check",
    [string]$Prompt = "My Safe - Authentication",
    [string]$Hwnd = "0"
)

try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $ucvType = [Windows.Security.Credentials.UI.UserConsentVerifier, Windows.Security.Credentials.UI, ContentType = WindowsRuntime]
    [Windows.Security.Credentials.UI.UserConsentVerificationResult, Windows.Security.Credentials.UI, ContentType = WindowsRuntime] | Out-Null
    [Windows.Security.Credentials.UI.UserConsentVerifierAvailability, Windows.Security.Credentials.UI, ContentType = WindowsRuntime] | Out-Null

    $methods = [System.WindowsRuntimeSystemExtensions].GetMethods()
    $asTaskMethod = $null
    foreach ($m in $methods) {
        if ($m.Name -eq 'AsTask' -and $m.GetParameters().Count -eq 1) {
            $p = $m.GetParameters()[0]
            if ($p.ParameterType.Name -eq 'IAsyncOperation`1') {
                $asTaskMethod = $m
                break
            }
        }
    }

    if ($Action -eq "check") {
        $op = $ucvType::CheckAvailabilityAsync()
        $targetType = [Windows.Security.Credentials.UI.UserConsentVerifierAvailability]
        $genericMethod = $asTaskMethod.MakeGenericMethod($targetType)
        $task = $genericMethod.Invoke($null, @($op))
        $res = $task.Result
        [Console]::Out.WriteLine("$res")
    }
    elseif ($Action -eq "verify") {
        $op = $null
        $targetType = [Windows.Security.Credentials.UI.UserConsentVerificationResult]
        $parsedHwnd = [Int64]0
        [void][Int64]::TryParse($Hwnd, [ref]$parsedHwnd)

        if ($parsedHwnd -ne 0) {
            try {
                Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("39E050C3-4E74-441A-8DC0-B81104DF949C"), InterfaceType(ComInterfaceType.InterfaceIsIInspectable)]
public interface IUserConsentVerifierInterop {
    [PreserveSig]
    int RequestVerificationForWindowAsync(
        IntPtr appWindow,
        [MarshalAs(UnmanagedType.HString)] string message,
        [In] ref Guid riid,
        out IntPtr asyncOperation);
}

public static class WinHelloWindowInterop {
    public static object RequestForWindow(object factory, IntPtr hWnd, string prompt, Guid riid) {
        var interop = (IUserConsentVerifierInterop)factory;
        IntPtr rawOp = IntPtr.Zero;
        int hr = interop.RequestVerificationForWindowAsync(hWnd, prompt, ref riid, out rawOp);
        if (hr != 0 || rawOp == IntPtr.Zero) {
            Marshal.ThrowExceptionForHR(hr);
        }
        try {
            return Marshal.GetObjectForIUnknown(rawOp);
        } finally {
            Marshal.Release(rawOp);
        }
    }
}
'@ -ErrorAction Stop

                $factory = [System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeMarshal]::GetActivationFactory($ucvType)
                $riid = $ucvType.GetMethod('RequestVerificationAsync').ReturnType.GUID
                $op = [WinHelloWindowInterop]::RequestForWindow($factory, [IntPtr]$parsedHwnd, $Prompt, $riid)
            } catch {
                $op = $null
            }
        }

        if ($null -eq $op) {
            $op = $ucvType::RequestVerificationAsync($Prompt)
        }

        $genericMethod = $asTaskMethod.MakeGenericMethod($targetType)
        $task = $genericMethod.Invoke($null, @($op))
        $res = $task.Result
        [Console]::Out.WriteLine("$res")
    }
}
catch {
    [Console]::Out.WriteLine("Error: $($_.Exception.Message)")
}

$ErrorActionPreference = 'Stop'

$backendPath = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $backendPath

$adminEmail = Read-Host 'Super-admin email'
$adminUsername = Read-Host 'Super-admin username'
$securePassword = Read-Host 'Super-admin password (16+ characters)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)

try {
    $env:BOOTSTRAP_ADMIN_EMAIL = $adminEmail
    $env:BOOTSTRAP_ADMIN_USERNAME = $adminUsername
    $env:BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    npm run db:seed
    if ($LASTEXITCODE -ne 0) {
        throw 'Super-admin bootstrap failed; review the reported error.'
    }
}
finally {
    Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL -ErrorAction SilentlyContinue
    Remove-Item Env:BOOTSTRAP_ADMIN_USERNAME -ErrorAction SilentlyContinue
    Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    $securePassword.Dispose()
}

$ErrorActionPreference = 'Stop'
$mysqlLocal = Join-Path (Split-Path -Parent $PSScriptRoot) '.mysql-local'
$dataPath = Join-Path $mysqlLocal 'data'
$logPath = Join-Path $mysqlLocal 'mysql-error.log'
if (-not (Test-Path -LiteralPath (Join-Path $dataPath 'mysql'))) {
    throw '未找到已初始化的本地 MySQL 数据目录。'
}

$server = (Get-Command mysqld.exe).Source
$serverArgs = @('--no-defaults', "--datadir=`"$dataPath`"", '--port=33306',
    '--bind-address=127.0.0.1', '--mysqlx=OFF', "--log-error=`"$logPath`"")
if (Test-NetConnection 127.0.0.1 -Port 33306 -InformationLevel Quiet -WarningAction SilentlyContinue) {
    Write-Output '本地端口 33306 已有服务监听。'
    exit
}
$process = Start-Process -FilePath $server -ArgumentList $serverArgs -WindowStyle Hidden -PassThru
for ($attempt = 0; $attempt -lt 30; $attempt++) {
    if ($process.HasExited) { throw "MySQL 启动失败，请查看 $logPath" }
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        if ($client.ConnectAsync('127.0.0.1', 33306).Wait(250) -and $client.Connected) {
            Write-Output '本地 MySQL 已在 127.0.0.1:33306 启动。'
            exit
        }
    } catch [System.AggregateException] {
        # Wait for MySQL to begin listening.
    } finally { $client.Dispose() }
    Start-Sleep -Milliseconds 300
}
throw "MySQL 未在预期时间启动，请查看 $logPath"

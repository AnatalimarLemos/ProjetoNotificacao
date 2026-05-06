# Rollback para notificação nativa do Windows
# Execute este script se quiser voltar ao estado antes da notificação customizada

Copy-Item "F:\ProjetoNotificacao\electron\backup\index.js.bak" "F:\ProjetoNotificacao\electron\src\main\index.js" -Force
Copy-Item "F:\ProjetoNotificacao\electron\backup\preload-index.js.bak" "F:\ProjetoNotificacao\electron\src\preload\index.js" -Force
Copy-Item "F:\ProjetoNotificacao\electron\backup\renderer.js.bak" "F:\ProjetoNotificacao\electron\src\renderer\renderer.js" -Force

Write-Host "Rollback concluido. Reinicie o Electron." -ForegroundColor Green

// Next · nova senha
// Arquivo carregado por reset-password.html (fora do HTML para permitir a política de segurança CSP).
      // Ativa o cliente real do Supabase independente do MOCK para esta tela de segurança
      const supabase = originalSupabaseClient || (window.supabase ? window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey) : null);

      document.querySelector("#newPasswordForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        const msg = document.querySelector("#resetMsg");
        const password = document.querySelector("#newPassword").value;
        
        msg.textContent = "Atualizando senha...";
        msg.style.color = "var(--ink)";

        if (USE_MOCK_DB) {
          // Comportamento simulado local
          setTimeout(() => {
            msg.textContent = "Senha atualizada! Redirecionando...";
            msg.style.color = "#10b981";
            setTimeout(() => { window.location.href = "index.html"; }, 2000);
          }, 1000);
        } else {
          // Comportamento real na nuvem do Supabase
          const { error } = await supabase.auth.updateUser({ password: password });
          
          if (error) {
            msg.textContent = "Erro: " + error.message;
            msg.style.color = "#b91c1c";
          } else {
            msg.textContent = "Senha alterada com sucesso! Redirecionando...";
            msg.style.color = "#10b981";
            setTimeout(() => { window.location.href = "index.html"; }, 2000);
          }
        }
      });

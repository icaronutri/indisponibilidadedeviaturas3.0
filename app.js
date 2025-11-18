const FrotaApp = (function () {
  const LS_KEY_OCORRENCIAS = "frota_ocorrencias_v5_spa";
  const LS_KEY_CONFIG = "frota_config_v5_spa";

  function loadOcorrencias() {
    try {
      const raw = localStorage.getItem(LS_KEY_OCORRENCIAS);
      if (!raw) return [];
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  function saveOcorrencias(lista) {
    localStorage.setItem(LS_KEY_OCORRENCIAS, JSON.stringify(lista || []));
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(LS_KEY_CONFIG);
      if (!raw) {
        return { totalFrota: 150, totalPessoal: 50, totalCarga: 50, totalEspecial: 50 };
      }
      const cfg = JSON.parse(raw);
      return Object.assign({ totalFrota: 150, totalPessoal: 50, totalCarga: 50, totalEspecial: 50 }, cfg || {});
    } catch {
      return { totalFrota: 150, totalPessoal: 50, totalCarga: 50, totalEspecial: 50 };
    }
  }

  function saveConfig(cfg) {
    localStorage.setItem(LS_KEY_CONFIG, JSON.stringify(cfg));
  }

  function uid() {
    return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function hojeISO() {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }

  function parseISODate(str) {
    if (!str) return null;
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  }

  function formatDateBR(str) {
    if (!str) return "-";
    const d = parseISODate(str);
    if (!d) return "-";
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function statusSilomsGlobal(oc) {
    return oc.silomsInd && oc.silomsInd.enviado ? "enviado" : "pendente";
  }

  function iconForCategoria(cat) {
    const c = (cat || "").toLowerCase();
    if (c.includes("elétric")) return { icon: "bolt", bg: "bg-red-50", text: "text-red-500" };
    if (c.includes("motor")) return { icon: "build", bg: "bg-amber-50", text: "text-amber-500" };
    if (c.includes("prevent")) return { icon: "handyman", bg: "bg-yellow-50", text: "text-yellow-600" };
    if (c.includes("pneu")) return { icon: "trip", bg: "bg-sky-50", text: "text-sky-500" };
    return { icon: "info", bg: "bg-slate-100", text: "text-slate-500" };
  }

  function tipoLabel(tipo) {
    if (tipo === "pessoal") return "Pessoal";
    if (tipo === "carga") return "Carga";
    if (tipo === "especial") return "Especial";
    return tipo || "-";
  }

  // Navegação SPA
  function setupNavigation() {
    const buttons = document.querySelectorAll(".nav-btn");
    const pages = {
      entrada: document.getElementById("page-entrada"),
      lista: document.getElementById("page-lista"),
      dashboard: document.getElementById("page-dashboard")
    };

    function showPage(name) {
      Object.keys(pages).forEach((k) => {
        if (!pages[k]) return;
        if (k === name) {
          pages[k].classList.remove("hidden");
        } else {
          pages[k].classList.add("hidden");
        }
      });

      buttons.forEach((btn) => {
        if (btn.dataset.page === name) {
          btn.classList.add("active");
        } else {
          btn.classList.remove("active");
        }
      });

      if (name === "lista") {
        renderListaOcorrencias();
      }
      if (name === "dashboard") {
        updateDashboard();
      }
    }

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => showPage(btn.dataset.page));
    });

    // Expor para uso externo
    return { showPage };
  }

  function renderListaOcorrencias() {
    const container = document.getElementById("lista-ocorrencias");
    if (!container) return;

    const lista = loadOcorrencias();
    const busca = (document.getElementById("busca-texto")?.value || "").toLowerCase();
    const filtroData = document.getElementById("filtro-data")?.value || "todas";
    const filtroTipo = document.getElementById("filtro-tipo")?.value || "todos";
    const filtroSiloms = document.getElementById("filtro-siloms")?.value || "todos";

    const hoje = new Date();

    let filtrados = lista.filter((oc) => {
      const texto = `${oc.modelo} ${oc.prefixo} ${oc.placa} ${oc.motivo}`.toLowerCase();
      if (busca && !texto.includes(busca)) return false;

      if (filtroData !== "todas") {
        const dias = parseInt(filtroData, 10);
        const dataOc = parseISODate(oc.dataOcorrencia);
        if (!dataOc) return false;
        const diffDias = (hoje - dataOc) / (1000 * 60 * 60 * 24);
        if (diffDias > dias) return false;
      }

      if (filtroTipo !== "todos" && oc.tipo !== filtroTipo) return false;

      if (filtroSiloms !== "todos") {
        const st = statusSilomsGlobal(oc);
        if (filtroSiloms === "enviado" && st !== "enviado") return false;
        if (filtroSiloms === "pendente" && st !== "pendente") return false;
      }

      return true;
    });

    container.innerHTML = "";

    if (!filtrados.length) {
      container.innerHTML = `
        <div class="bg-white rounded-2xl shadow-sm p-6 text-center text-xs text-slate-500">
          Nenhum resultado encontrado.<br/>
          Ajuste os filtros ou registre uma nova indisponibilidade.
        </div>`;
      return;
    }

    filtrados
      .sort((a, b) => (a.dataOcorrencia < b.dataOcorrencia ? 1 : -1))
      .forEach((oc) => {
        const st = statusSilomsGlobal(oc);
        const dotColor = st === "enviado" ? "bg-emerald-500" : "bg-amber-400";
        const stLabel = st === "enviado" ? "SILOMS" : "Pendente";
        const ic = iconForCategoria(oc.categoria);
        const tipo = tipoLabel(oc.tipo);

        const card = document.createElement("button");
        card.type = "button";
        card.className =
          "w-full text-left bg-white rounded-2xl shadow-sm px-4 py-3 flex items-center gap-3 hover:bg-slate-50";
        card.onclick = () => {
          openDetalhesModal(oc.id);
        };
        card.innerHTML = `
          <div class="flex items-center justify-center w-10 h-10 rounded-xl ${ic.bg}">
            <span class="material-symbols-outlined ${ic.text} text-xl">${ic.icon}</span>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-xs font-semibold text-slate-900 truncate">${oc.modelo || "Viatura"}</p>
            <p class="text-[11px] text-slate-500 truncate">${oc.motivo}</p>
            <p class="text-[11px] text-slate-400 mt-0.5">Início: ${formatDateBR(oc.dataOcorrencia)} • Tipo: ${tipo}</p>
            <div class="mt-1 flex flex-wrap gap-1 text-[10px]">
              <span class="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-amber-700">
                ${oc.categoria}
              </span>
            </div>
          </div>
          <div class="flex flex-col items-end gap-1 text-[10px] text-slate-400">
            <span>${oc.placa}</span>
            <span>${oc.prefixo}</span>
            <div class="flex items-center gap-1 mt-1">
              <span class="${dotColor} w-2 h-2 rounded-full"></span>
              <span>${stLabel}</span>
            </div>
          </div>`;
        container.appendChild(card);
      });
  }

  function updateDashboard() {
    const cfg = loadConfig();
    const lista = loadOcorrencias();

    const totalFrota = cfg.totalFrota || 0;
    const emManutencao = lista.filter((oc) => !(oc.silomsDisp && oc.silomsDisp.enviado)).length;
    const percInd = totalFrota > 0 ? Math.round((emManutencao / totalFrota) * 100) : 0;

    const elPerc = document.getElementById("card-perc-indisp");
    const elQtd = document.getElementById("card-qtd-indisp");
    const elEmMan = document.getElementById("card-em-manutencao");
    const elTotal = document.getElementById("card-total-frota");

    if (elPerc) elPerc.textContent = `${percInd}%`;
    if (elQtd) elQtd.textContent = `${emManutencao} ${emManutencao === 1 ? "veículo" : "veículos"}`;
    if (elEmMan) elEmMan.textContent = emManutencao;
    if (elTotal) elTotal.textContent = totalFrota;

    const dist = {
      pessoal: cfg.totalPessoal || 0,
      carga: cfg.totalCarga || 0,
      especial: cfg.totalEspecial || 0
    };
    const somaDist = dist.pessoal + dist.carga + dist.especial || 1;

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText("dist-pessoal-qtd", dist.pessoal);
    setText("dist-carga-qtd", dist.carga);
    setText("dist-especial-qtd", dist.especial);
    setText("dist-pessoal-perc", Math.round((dist.pessoal / somaDist) * 100) + "%");
    setText("dist-carga-perc", Math.round((dist.carga / somaDist) * 100) + "%");
    setText("dist-especial-perc", Math.round((dist.especial / somaDist) * 100) + "%");

    const histEl = document.getElementById("hist-mensal");
    if (histEl) {
      histEl.innerHTML = "";
      const hoje = new Date();
      for (let i = 5; i >= 0; i--) {
        const ref = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
        const mes = ref.getMonth();
        const ano = ref.getFullYear();
        const qtd = lista.filter((oc) => {
          const d = parseISODate(oc.dataOcorrencia);
          if (!d) return false;
          return d.getMonth() === mes && d.getFullYear() === ano;
        }).length;
        const col = document.createElement("div");
        col.className = "flex flex-col gap-1";
        const hMax = 72;
        const perc = Math.min(1, qtd / 5);
        const hBar = 8 + perc * (hMax - 8);
        col.innerHTML = `
          <div class="flex-1 flex items-end">
            <div class="w-5 mx-auto rounded-full bg-primarySoft" style="height:${hBar}px"></div>
          </div>
          <p class="text-center text-[11px] text-slate-500 mt-1">
            ${ref.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
          </p>`;
        histEl.appendChild(col);
      }
    }

    const motEl = document.getElementById("lista-motivos");
    if (motEl) {
      const cont = {};
      lista.forEach((oc) => {
        const cat = (oc.categoria || "Outros").trim();
        cont[cat] = (cont[cat] || 0) + 1;
      });
      const entries = Object.entries(cont).sort((a, b) => b[1] - a[1]);
      if (!entries.length) {
        motEl.innerHTML = '<p class="text-xs text-slate-500">Nenhum motivo registrado ainda.</p>';
      } else {
        const totalMot = entries.reduce((s, [, v]) => s + v, 0) || 1;
        motEl.innerHTML = "";
        entries.forEach(([cat, qtd]) => {
          const perc = Math.round((qtd / totalMot) * 100);
          const row = document.createElement("div");
          row.className = "space-y-1";
          row.innerHTML = `
            <div class="flex items-center justify-between text-[11px] text-slate-600">
              <span>${cat}</span><span>${qtd} • ${perc}%</span>
            </div>
            <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full bg-primary rounded-full" style="width:${perc}%;"></div>
            </div>`;
          motEl.appendChild(row);
        });
      }
    }
  }

  // Modal detalhes
  function openDetalhesModal(id) {
    const modal = document.getElementById("modal-detalhes");
    if (!modal) return;

    const lista = loadOcorrencias();
    const idx = lista.findIndex((o) => o.id === id);
    if (idx === -1) return;
    const oc = lista[idx];

    const titulo = document.getElementById("titulo-ocorrencia");
    const bloco = document.getElementById("bloco-dados");
    const ckInd = document.getElementById("det-siloms-ind");
    const ckDisp = document.getElementById("det-siloms-disp");
    const txtInd = document.getElementById("txt-siloms-ind");
    const txtDisp = document.getElementById("txt-siloms-disp");
    const solucao = document.getElementById("det-solucao");

    if (titulo) {
      titulo.textContent = `${oc.modelo || "Viatura"} • ${oc.placa || ""}`;
    }
    if (bloco) {
      bloco.innerHTML = `
        <p class="text-[11px] text-slate-500">Registrado em ${formatDateBR(oc.dataRegistro)} • Prefixo ${oc.prefixo}</p>
        <div class="grid grid-cols-2 gap-3 mt-2">
          <div>
            <p class="text-[11px] font-medium text-slate-500">Tipo de viatura</p>
            <p class="text-xs text-slate-900">${tipoLabel(oc.tipo)}</p>
          </div>
          <div>
            <p class="text-[11px] font-medium text-slate-500">Data da ocorrência</p>
            <p class="text-xs text-slate-900">${formatDateBR(oc.dataOcorrencia)}</p>
          </div>
          <div>
            <p class="text-[11px] font-medium text-slate-500">Categoria</p>
            <p class="text-xs text-slate-900">${oc.categoria}</p>
          </div>
          <div>
            <p class="text-[11px] font-medium text-slate-500">Placa</p>
            <p class="text-xs text-slate-900">${oc.placa}</p>
          </div>
        </div>
        <div class="mt-3">
          <p class="text-[11px] font-medium text-slate-500 mb-1">Motivo detalhado</p>
          <p class="text-xs text-slate-800 whitespace-pre-wrap">${oc.motivo}</p>
        </div>`;
    }

    if (ckInd) ckInd.checked = !!(oc.silomsInd && oc.silomsInd.enviado);
    if (ckDisp) ckDisp.checked = !!(oc.silomsDisp && oc.silomsDisp.enviado);
    if (solucao) solucao.value = oc.solucao || "";

    function refreshTxt(localOc) {
      if (txtInd) {
        if (localOc.silomsInd && localOc.silomsInd.enviado && localOc.silomsInd.dataEnvio) {
          txtInd.textContent = "Enviado em " + formatDateBR(localOc.silomsInd.dataEnvio.slice(0, 10));
        } else {
          txtInd.textContent = "Ainda não lançado como indisponível.";
        }
      }
      if (txtDisp) {
        if (localOc.silomsDisp && localOc.silomsDisp.enviado && localOc.silomsDisp.dataEnvio) {
          txtDisp.textContent = "Enviado em " + formatDateBR(localOc.silomsDisp.dataEnvio.slice(0, 10));
        } else {
          txtDisp.textContent = "Ainda não lançado como disponível.";
        }
      }
    }

    refreshTxt(oc);

    const btnSalvar = document.getElementById("btn-salvar");
    const btnExcluir = document.getElementById("btn-excluir");
    const btnClose = document.getElementById("btn-close-detalhes");

    if (btnSalvar) {
      btnSalvar.onclick = () => {
        const lista2 = loadOcorrencias();
        const idx2 = lista2.findIndex((o) => o.id === id);
        if (idx2 === -1) return;
        const oc2 = lista2[idx2];

        oc2.silomsInd = oc2.silomsInd || { enviado: false, dataEnvio: null };
        oc2.silomsDisp = oc2.silomsDisp || { enviado: false, dataEnvio: null };

        oc2.silomsInd.enviado = ckInd ? ckInd.checked : false;
        oc2.silomsInd.dataEnvio = oc2.silomsInd.enviado ? new Date().toISOString() : null;

        oc2.silomsDisp.enviado = ckDisp ? ckDisp.checked : false;
        oc2.silomsDisp.dataEnvio = oc2.silomsDisp.enviado ? new Date().toISOString() : null;

        oc2.solucao = solucao ? solucao.value.trim() : "";

        lista2[idx2] = oc2;
        saveOcorrencias(lista2);
        alert("Alterações salvas.");
        closeDetalhesModal();
        renderListaOcorrencias();
        updateDashboard();
      };
    }

    if (btnExcluir) {
      btnExcluir.onclick = () => {
        if (!confirm("Tem certeza que deseja excluir esta ocorrência?")) return;
        const lista2 = loadOcorrencias();
        const idx2 = lista2.findIndex((o) => o.id === id);
        if (idx2 === -1) return;
        lista2.splice(idx2, 1);
        saveOcorrencias(lista2);
        alert("Ocorrência excluída.");
        closeDetalhesModal();
        renderListaOcorrencias();
        updateDashboard();
      };
    }

    if (btnClose) {
      btnClose.onclick = () => {
        closeDetalhesModal();
      };
    }

    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }

  function closeDetalhesModal() {
    const modal = document.getElementById("modal-detalhes");
    if (!modal) return;
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function setupConfigModal() {
    const modal = document.getElementById("modal-config");
    const openBtn = document.getElementById("btn-open-config");
    const editBtn = document.getElementById("btn-edit-total");
    const closeBtn = document.getElementById("btn-close-config");
    const cancelBtn = document.getElementById("btn-cancel-config");
    const form = document.getElementById("form-config");

    function openModal() {
      if (!modal) return;
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      const cfg2 = loadConfig();
      const tF = document.getElementById("cfg-total-frota");
      const tP = document.getElementById("cfg-total-pessoal");
      const tC = document.getElementById("cfg-total-carga");
      const tE = document.getElementById("cfg-total-especial");
      if (tF) tF.value = cfg2.totalFrota || 0;
      if (tP) tP.value = cfg2.totalPessoal || 0;
      if (tC) tC.value = cfg2.totalCarga || 0;
      if (tE) tE.value = cfg2.totalEspecial || 0;
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.add("hidden");
      modal.classList.remove("flex");
    }

    if (openBtn) openBtn.addEventListener("click", openModal);
    if (editBtn) editBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const novo = {
          totalFrota: parseInt(document.getElementById("cfg-total-frota").value || "0", 10),
          totalPessoal: parseInt(document.getElementById("cfg-total-pessoal").value || "0", 10),
          totalCarga: parseInt(document.getElementById("cfg-total-carga").value || "0", 10),
          totalEspecial: parseInt(document.getElementById("cfg-total-especial").value || "0", 10)
        };
        saveConfig(novo);
        closeModal();
        updateDashboard();
      });
    }
  }

  function setupForm() {
    const form = document.getElementById("form-registrar");
    if (!form) return;

    const dataInput = document.getElementById("input-data-ocorrencia");
    if (dataInput && !dataInput.value) dataInput.value = hojeISO();

    const btnLimpar = document.getElementById("btn-limpar-form");
    if (btnLimpar) {
      btnLimpar.addEventListener("click", () => {
        form.reset();
        if (dataInput) dataInput.value = hojeISO();
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const modelo = document.getElementById("input-modelo").value.trim();
      const prefixo = document.getElementById("input-prefixo").value.trim();
      const placa = document.getElementById("input-placa").value.trim().toUpperCase();
      const tipo = document.getElementById("input-tipo-viatura").value;
      const dataOcorrencia = document.getElementById("input-data-ocorrencia").value;
      const categoria = document.getElementById("input-categoria").value;
      const motivo = document.getElementById("input-motivo").value.trim();
      const silomsInd = document.getElementById("input-siloms-ind").checked;

      if (!modelo || !prefixo || !placa || !tipo || !dataOcorrencia || !categoria || !motivo) {
        alert("Preencha todos os campos obrigatórios.");
        return;
      }

      const lista = loadOcorrencias();
      lista.push({
        id: uid(),
        modelo,
        prefixo,
        placa,
        tipo,
        dataOcorrencia,
        categoria,
        motivo,
        dataRegistro: hojeISO(),
        silomsInd: { enviado: silomsInd, dataEnvio: silomsInd ? new Date().toISOString() : null },
        silomsDisp: { enviado: false, dataEnvio: null },
        solucao: ""
      });
      saveOcorrencias(lista);
      alert("Ocorrência salva com sucesso.");
      form.reset();
      if (dataInput) dataInput.value = hojeISO();
      renderListaOcorrencias();
      updateDashboard();
    });
  }

  function setupListaFilters() {
    const busca = document.getElementById("busca-texto");
    const fData = document.getElementById("filtro-data");
    const fTipo = document.getElementById("filtro-tipo");
    const fSiloms = document.getElementById("filtro-siloms");

    [busca, fData, fTipo, fSiloms].forEach((el) => {
      if (!el) return;
      el.addEventListener("input", renderListaOcorrencias);
      el.addEventListener("change", renderListaOcorrencias);
    });
  }

  function init() {
    const nav = setupNavigation();
    setupForm();
    setupListaFilters();
    setupConfigModal();
    renderListaOcorrencias();
    updateDashboard();
    if (nav && nav.showPage) {
      nav.showPage("entrada");
    }
  }

  return {
    init
  };
})();

document.addEventListener("DOMContentLoaded", () => {
  FrotaApp.init();
});

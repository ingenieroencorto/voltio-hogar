/* ==========================================================================
   Voltio Hogar — JavaScript compartido (sin frameworks)
   ========================================================================== */
(function () {
  "use strict";

  document.documentElement.classList.remove("no-js");

  /* ---------- Configuración ----------
     Los formularios se envían al correo de Voltio Hogar mediante FormSubmit.
     Si algún día cambias de correo o de servicio, cambia estas URL. */
  var CONFIG = {
    contactEndpoint: "https://formsubmit.co/ajax/holavoltiohogar@gmail.com",
    newsletterEndpoint: "https://formsubmit.co/ajax/holavoltiohogar@gmail.com"
  };

  /* ---------- Año en el pie ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- Menú hamburguesa ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    var label = toggle.querySelector(".nav-toggle__label");
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
      if (label) label.textContent = open ? "Cerrar" : "Menú";
    };
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") !== "true";
      setOpen(open);
      if (open) {
        var first = nav.querySelector("a");
        if (first) first.focus();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") === "true" && !nav.contains(e.target) && !toggle.contains(e.target)) {
        setOpen(false);
      }
    });
    window.matchMedia("(min-width: 1024px)").addEventListener("change", function (mq) {
      if (mq.matches) setOpen(false);
    });
  }

  /* ---------- Filtros del catálogo ---------- */
  var catalog = document.querySelector("[data-catalog]");
  if (catalog) {
    var products = Array.prototype.slice.call(catalog.querySelectorAll(".product"));
    var countEl = document.querySelector("[data-results-count]");
    var emptyEl = document.querySelector("[data-empty]");
    var state = { cat: "todas", level: "todos" };

    var params = new URLSearchParams(window.location.search);
    if (params.get("categoria")) state.cat = params.get("categoria");
    if (params.get("nivel")) state.level = params.get("nivel");

    var apply = function (updateUrl) {
      var visible = 0;
      products.forEach(function (p) {
        var ok = (state.cat === "todas" || p.dataset.cat === state.cat) &&
                 (state.level === "todos" || p.dataset.level === state.level);
        p.hidden = !ok;
        if (ok) visible++;
      });
      document.querySelectorAll("[data-filter]").forEach(function (btn) {
        var group = btn.dataset.filter;
        btn.setAttribute("aria-pressed", String(btn.dataset.value === state[group]));
      });
      if (countEl) {
        countEl.textContent = visible === 1 ? "1 herramienta" : visible + " herramientas";
      }
      if (emptyEl) emptyEl.hidden = visible !== 0;
      if (updateUrl && window.history && window.history.replaceState) {
        var q = new URLSearchParams();
        if (state.cat !== "todas") q.set("categoria", state.cat);
        if (state.level !== "todos") q.set("nivel", state.level);
        var qs = q.toString();
        window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
      }
    };

    document.querySelectorAll("[data-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state[btn.dataset.filter] = btn.dataset.value;
        apply(true);
      });
    });
    document.querySelectorAll("[data-reset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.cat = "todas";
        state.level = "todos";
        apply(true);
      });
    });
    apply(false);
  }

  /* ---------- Validación de formularios ---------- */
  var MESSAGES = {
    valueMissing: "Este campo es obligatorio.",
    typeMismatch: "Escribe un correo válido, por ejemplo nombre@correo.com.",
    tooShort: function (el) { return "Escribe al menos " + el.minLength + " caracteres."; },
    patternMismatch: function (el) { return el.dataset.patternMsg || "El formato no es válido."; },
    checkbox: "Debes aceptar para continuar."
  };

  var errorFor = function (el) {
    var v = el.validity;
    if (v.valid) return "";
    if (el.type === "checkbox" && v.valueMissing) return MESSAGES.checkbox;
    if (v.valueMissing) return MESSAGES.valueMissing;
    if (v.typeMismatch) return MESSAGES.typeMismatch;
    if (v.tooShort) return MESSAGES.tooShort(el);
    if (v.patternMismatch) return MESSAGES.patternMismatch(el);
    return "Revisa este campo.";
  };

  var showError = function (el) {
    var msg = errorFor(el);
    var out = document.getElementById(el.id + "-error");
    el.setAttribute("aria-invalid", msg ? "true" : "false");
    if (out) out.textContent = msg;
    return !msg;
  };

  var send = function (endpoint, form) {
    if (!endpoint || endpoint === "PENDIENTE") {
      return new Promise(function (resolve) { setTimeout(resolve, 500); });
    }
    var data = {};
    new FormData(form).forEach(function (v, k) {
      if (k === "sitio_web") return;
      data[k] = v === "on" ? "Sí" : v;
    });
    var isNews = form.dataset.form === "newsletter";
    data._subject = isNews ? "Nueva suscripción al boletín · Voltio Hogar" : "Nueva solicitud de asesoría · Voltio Hogar";
    data._template = "table";
    data._captcha = "false";
    data.pagina = window.location.href;
    if (data.correo) data._replyto = data.correo;
    if (data.email) data._replyto = data.email;
    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(data)
    }).then(function (r) { if (!r.ok) throw new Error("Error " + r.status); });
  };

  document.querySelectorAll("form[data-validate]").forEach(function (form) {
    form.setAttribute("novalidate", "");
    var fields = Array.prototype.slice.call(form.querySelectorAll("input, select, textarea"))
      .filter(function (el) { return el.id && !el.closest(".hp"); });
    var status = form.querySelector(".form-status");
    var submit = form.querySelector("[type=submit]");

    fields.forEach(function (el) {
      el.addEventListener("blur", function () { if (el.value || el.type === "checkbox") showError(el); });
      el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") === "true") showError(el); });
      el.addEventListener("change", function () { if (el.getAttribute("aria-invalid") === "true") showError(el); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var firstBad = null;
      fields.forEach(function (el) {
        if (!showError(el) && !firstBad) firstBad = el;
      });
      if (firstBad) {
        if (status) {
          status.className = "form-status form-status--error";
          status.textContent = "Revisa los campos marcados antes de enviar.";
        }
        firstBad.focus();
        return;
      }
      var hp = form.querySelector(".hp input");
      if (hp && hp.value) return; // bot

      var original = submit ? submit.innerHTML : "";
      if (submit) { submit.disabled = true; submit.textContent = "Enviando…"; }
      var endpoint = form.dataset.form === "newsletter" ? CONFIG.newsletterEndpoint : CONFIG.contactEndpoint;

      send(endpoint, form).then(function () {
        if (status) {
          status.className = "form-status form-status--ok";
          status.textContent = form.dataset.success || "¡Listo! Recibimos tu mensaje.";
          status.focus();
        }
        form.reset();
        fields.forEach(function (el) { el.removeAttribute("aria-invalid"); });
      }).catch(function () {
        if (status) {
          status.className = "form-status form-status--error";
          status.textContent = "No se pudo enviar. Inténtalo de nuevo o escríbenos a holavoltiohogar@gmail.com.";
          status.focus();
        }
      }).then(function () {
        if (submit) { submit.disabled = false; submit.innerHTML = original; }
      });
    });
  });

  /* ---------- Prellenar "qué herramienta buscas" desde la URL ---------- */
  var tool = document.getElementById("c-herramienta");
  if (tool) {
    var p = new URLSearchParams(window.location.search).get("herramienta");
    if (p) {
      Array.prototype.forEach.call(tool.options, function (o) { if (o.value === p) tool.value = p; });
    }
  }
})();

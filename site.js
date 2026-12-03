/* ===== Giovanni Guarino Farm — script condiviso da tutte le pagine ===== */

/* ---- Contatti: compila qui (i pulsanti vuoti restano nascosti) ---- */
const CONTACT = {
  whatsapp: "393318948442",       // servizio clienti italiano (ordini) - prefisso internazionale, senza + o spazi
  email: "giovanniguarinofarm@gmail.com",
  phone: "+39 331 894 8442",      // servizio clienti italiano
  whatsapp_en: "393294555978",    // customer care in inglese
  phone_en: "+39 329 455 5978",   // customer care in inglese
  instagram: "https://www.instagram.com/giovanniguarinofarm/",
  facebook: "https://www.facebook.com/giovanniguarinofarm"
};

/* ---- Bundle: prezzi (vuoto = testo di ripiego, es. "Prezzo su richiesta") ---- */
const SPECIALI = {
  christmasBoxPrezzo: "€ 50",
  boxComponibilePrezzo: "",       // vuoto = "In base alla scelta"
  degustazionePrezzo: ""          // vuoto = "Prezzo su richiesta"  (listino dei 9 prodotti: € 95)
};

/* ---- Azienda: anno di fondazione per la sezione "Perché esistiamo" (vuoto = "Dal —") ---- */
const AZIENDA = {
  annoFondazione: "1985"
};

(function(){
  "use strict";
  const yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  /* contatti */
  const map = {
    whatsapp: v => "https://wa.me/" + v.replace(/\D/g,""),
    whatsapp_en: v => "https://wa.me/" + v.replace(/\D/g,"") + "?text=" + encodeURIComponent("Hello, I would like some information."),
    email: v => "mailto:" + v,
    phone: v => "tel:" + v.replace(/\s/g,""),
    phone_en: v => "tel:" + v.replace(/\s/g,""),
    instagram: v => v, facebook: v => v
  };
  document.querySelectorAll("[data-contact]").forEach(a => {
    const k = a.dataset.contact, v = CONTACT[k];
    if (v){ a.href = map[k](v); a.classList.add("has"); }
  });
  document.querySelectorAll(".order-btn").forEach(a => {
    const p = a.dataset.prod;
    if (CONTACT.whatsapp){ a.href = map.whatsapp(CONTACT.whatsapp) + "?text=" + encodeURIComponent("Buongiorno, vorrei ordinare: " + p); a.target = "_blank"; a.rel = "noopener"; }
    else if (CONTACT.email){ a.href = "mailto:" + CONTACT.email + "?subject=" + encodeURIComponent("Ordine: " + p); }
  });

  /* prezzi dei bundle */
  const PREZZI = { christmasBox: SPECIALI.christmasBoxPrezzo, boxComponibile: SPECIALI.boxComponibilePrezzo, degustazione: SPECIALI.degustazionePrezzo };
  document.querySelectorAll("[data-price]").forEach(el => {
    const v = (PREZZI[el.dataset.price] || "").trim();
    if (v){ el.textContent = v; el.classList.remove("ask"); }
    else { el.textContent = el.dataset.ask || "Prezzo su richiesta"; el.classList.add("ask"); }
  });

  /* anno di fondazione */
  const anno = parseInt(AZIENDA.annoFondazione, 10);
  if (anno > 1800){
    document.querySelectorAll("[data-anno]").forEach(el => { el.innerHTML = "Dal <em>" + anno + "</em>"; });
    const n = new Date().getFullYear() - anno;
    if (n > 1) document.querySelectorAll("[data-anni]").forEach(el => { el.textContent = "Da " + n + " anni lavoriamo i noccioleti e i melai di Annurca della nostra terra, raccolto dopo raccolto."; });
  }

  /* catalogo a etichette (home): un clic mostra solo i prodotti di quella categoria */
  const tagBtns = document.querySelectorAll(".tag-btn[data-filter]"), catCards = document.querySelectorAll(".cat-card[data-cat]");
  tagBtns.forEach(b => b.addEventListener("click", () => {
    const f = b.dataset.filter;
    tagBtns.forEach(x => x.setAttribute("aria-pressed", x === b ? "true" : "false"));
    catCards.forEach(c => {
      const show = f === "tutti" || c.dataset.cat === f;
      c.hidden = !show;
      if (show){ c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop"); }
    });
  }));

  /* menu a tre lineette */
  const root = document.documentElement;
  const burger = document.getElementById("burger"), menu = document.getElementById("menu");
  if (burger && menu){
    const page = document.body.dataset.page;
    menu.querySelectorAll("a.pg").forEach(a => { if (a.dataset.page === page) a.setAttribute("aria-current", "page"); });
    const set = open => {
      root.classList.toggle("menu-on", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Chiudi il menu" : "Apri il menu");
      menu.setAttribute("aria-hidden", open ? "false" : "true");
      menu.inert = !open;
      if (window.lenis) open ? window.lenis.stop() : window.lenis.start();
      if (window.GGSound){ window.GGSound.transition(open ? 1 : -1); if (open) setTimeout(() => window.GGSound.particle(true), 260); }
      if (open) setTimeout(() => { const f = menu.querySelector("a.pg"); if (f) f.focus({ preventScroll:true }); }, 60);
    };
    menu.inert = true;
    burger.addEventListener("click", () => set(!root.classList.contains("menu-on")));
    addEventListener("keydown", e => { if (e.key === "Escape" && root.classList.contains("menu-on")){ set(false); burger.focus(); } });
    menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
      const h = a.getAttribute("href") || "";
      // link alla stessa pagina con ancora: chiudi il menu e lascia scorrere
      if (h.startsWith("#") || h.startsWith(location.pathname.split("/").pop() + "#")) set(false);
    }));
  }

  /* arrivo delle sezioni (sulla home lo gestisce lo script del film) */
  if (!document.getElementById("film")){
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -10% 0px", threshold: .1 });
    document.querySelectorAll(".rise").forEach(s => io.observe(s));
  }
})();

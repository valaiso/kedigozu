// Sanal hesap: Kedi Gözü puanıyla 100.000 TL'lik al-sat simülasyonu (motorlar/hesap.py). Gerçek işlem değildir.

const TL = (x, b = 0) => (x === null || x === undefined ? "–" : `${sayi(x, b)} TL`);
// İşaret, gösterilen (yuvarlanmış) değere göre: −0,00 ya da +0,00 yazılmaz.
const yuvarla = (x, b = 0) => Math.round(x * 10 ** b) / 10 ** b;
const isaretli = (x, b = 0) => {
  if (x === null || x === undefined) return "–";
  const r = yuvarla(x, b);
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${sayi(Math.abs(r), b)}`;
};
const yuzdeMetni = (x) => yuzde(x, 2);   // ortak.js: işaret önde, "+%1,47", "−%0,30"

function seansMetni(tarih, seans) {
  const t = new Date(`${tarih}T${seans || "10:15"}:00+03:00`);
  return `${t.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" })} ${seans || ""}`;
}

function uzunSeans(iso) {
  const t = new Date(iso);
  return t.toLocaleString("tr-TR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
}

function etiketRozeti(etiket) {
  if (!etiket) return '<span class="rozet yok">–</span>';
  return `<span class="rozet ${etiketSinifi(etiket)}">${kacis(etiket)}</span>`;
}

function hisseLinki(kod) {
  return `<a href="hisse.html?kod=${encodeURIComponent(kod)}"><b>${kacis(kod)}</b></a>`;
}

// Grafik çizgileri, ölçüler ve dağılım çubuğu aynı renkleri kullanır.
const HESAP_RENK = "#4ee3bc";
// Kıyaslar temettü dahil getiri endeksleri (motorlar/hesap.KIYASLAR) ve nakit fonu.
const ENDEKS = "XU100_CFNNTLTL", ENDEKS30 = "XU030_CFNNTLTL";
const KIYAS_RENK = { [ENDEKS]: "#fb923c", [ENDEKS30]: "#facc15", NAKIT: "#6ba1ff" };

// Nakdin durduğu yer: para piyasası fonu tanımlıysa fon (ör. "ZBJ fonu"), değilse Midas nema.
const nakitAdi = (a) => (a && a.nakit_fonu ? `${a.nakit_fonu.kod} fonu` : "nema");
const DAR_EKRAN = window.matchMedia("(max-width: 760px)");
const nakitYeri = (a) => (a && a.nakit_fonu ? `${a.nakit_fonu.kod} fonunda` : "nemada");

// G3 turuncuydu ve BIST 100 kıyasıyla aynı renkti (genel site raporu); artık camgöbeği.
const GOLGE_RENK = { G1: "#a78bfa", G2: "#f472b6", G3: "#22d3ee", G4: "#a3e635" };
// Yalnız sitede: gölge hesabın adının yanında parantezle kısa adı (Telegram'da yok; kullanıcının kararı, 15 Kasım 2026)
const GOLGE_ETIKET = { G1: "Yönetici Alımı", G2: "Değer Süzgeci", G3: "Kendi Seçimin", G4: "Halka Arz" };
// Ana hesaptan sonra açılan hesap (G4): toplam getirisi öbürleriyle yan yana okunamaz, aynı dönemin getirileriyle kıyaslanır.
// Kuralı sonradan değişen hesapta (G2) toplam eski kuralı da içerir; değişiklikten sonrası ayrı satırda yazılır.
const gecBasladi = (g) => Boolean(g.ayni_donem) && !g.kural_degisimi;
const kuralDegisti = (g) => Boolean(g.ayni_donem && g.kural_degisimi);
const gunAyKisa = (t) => `${t.slice(8, 10)}.${t.slice(5, 7)}`;
const yeniKuralFarki = (g) => ((g.ayni_donem[g.ad] ?? 0) - g.ayni_donem.ana) * 100;
const anaGetirisi = (g, r) => (gecBasladi(g) ? g.ayni_donem.ana : r.getiri);
const baslangicNotu = (g) => (gecBasladi(g) ? `${gunAyKisa(g.baslangic_tarihi)}'den beri` : "");
// Genişlik süzgecinin bugünkü durumu (motorlar/hesap.py → genislik)
function genislikMetni(g) {
  const p = g.genislik, s = g.genislik_suzgeci;
  if (!s?.acik) return "";
  if (!p || p.pay === null) return "Genişlik süzgeci için veri yetmiyor; süzgeç şu an çalışmıyor.";
  return `BIST 100 hisselerinin <b>%${sayi(p.pay * 100, 0)}</b> kadarı ${s.gun} günlük ortalamasının üstünde (sınır %${sayi(s.esik * 100, 0)}): ${p.engel
    ? "alım yok, eldeki hisseler satılır" : "alım serbest"}.`;
}
const golgeAdi = (ad) => (GOLGE_ETIKET[ad] ? `${ad} (${GOLGE_ETIKET[ad]})` : ad);
// Rozet içinde yalnız "G1" kalın; parantezli kısa ad normal yazı
const golgeAdiHtml = (ad) => (GOLGE_ETIKET[ad]
  ? `${kacis(ad)} <span class="golge-etiket">(${kacis(GOLGE_ETIKET[ad])})</span>` : kacis(ad));

// Kur kuralının bu ayki kararı (motorlar/hesap.py → dolar_karari): "bu ay nakit dolarda/fonda (30.09 → 30.10 dolar +x%, nakit +y%)"
function kurKarariMetni(k) {
  if (!k || k.dolar_getiri === null || k.dolar_getiri === undefined) return "bu ayın kararı için kur verisi yok, nakit fonda";
  const gun = (t) => (t ? t.split("-").reverse().join(".") : "–");
  return `bu ay nakit ${k.dolar ? "dolarda" : "fonda"} (${gun(k.bas)} → ${gun(k.son)} dolar ${yuzdeMetni(k.dolar_getiri)}, `
    + `nakit ${yuzdeMetni(k.nakit_getiri)})`;
}

function ekKuralMetni(g, ana = {}) {
  if (g.halka_arz?.acik) {
    const k = g.aday_satis?.kural_tarihi;
    return "yalnız halka arzlar: arz fiyatından katılır, kapanışı tavan olmayan ilk günün ertesi emir saatinde satar"
      + (k ? `; ${tarihMetni(k)} sonrasında aldıklarını her akşam kapanışın %${sayi(g.aday_satis.zarar_kes * 100, 0)} altına yenilenen zarar kesle satar` : "");
  }
  const p = [];
  if (g.kedi_isabet_esigi === null) p.push("Kedi isabet filtresi yok");
  if (g.dusuk_oynaklik === false) p.push("oynaklık süzgeci yok");
  if (g.deger_suzgeci?.acik) p.push(`değer/kârlılık süzgeci (${g.deger_suzgeci.kip === "karma" ? "BIST 100'e ve sektörüne göre" : g.deger_suzgeci.kip === "sektor" ? "sektörüne göre" : "BIST 100'e göre"}, alt yarı alınmaz)`);
  if (g.zarar_kes === null) p.push("zarar kes yok");
  if (g.genislik_suzgeci?.acik) p.push(`genişlik süzgeci (BIST 100 hisselerinin %${sayi(g.genislik_suzgeci.esik * 100, 0)}'inden azı ${g.genislik_suzgeci.gun} günlük ortalamasının üstündeyse alım yok, eldekiler satılır)`);
  if (g.iceriden_alim?.acik) p.push(`içeriden alım (${g.iceriden_alim.tutma_gun} işlem günü tut)`);
  if (g.nakit_dolar?.acik && !ana.nakit_dolar?.acik) p.push(`kur kuralı: ${kurKarariMetni(g.dolar_karari)}`);
  if (g.nakit_dolar && !g.nakit_dolar.acik && ana.nakit_dolar?.acik) p.push("kur kuralı yok (ana hesapta var; nakit hep fonda)");
  return p.join(" + ") || "ek kural yok";
}

// ---- İlk ekran (25 Aralık 2026, kullanıcının seçtiği 3. örnek): ana kartta değer, büyük grafik ve paranın dağılımı; altında
// hesap kartları ve altı ölçü. Eski "Hesap değeri: … kıyas" bölümünün grafiği buraya taşındı (kullanıcının isteği).

const dagilimNotu = (l) => l.map((p) => `${kacis(p.ad)} %${sayi(p.pay, 1)}`).join(", ");
// Seçilebilen hesaplar: ana hesap ve gölge hesaplar aynı alanlarla
function hesapListesi(r) {
  return [
    { ad: "Kedi Gözü", kod: "KG", renk: HESAP_RENK, toplam: r.toplam, nakit: r.nakit, hisse_degeri: r.hisse_degeri, pozisyonlar: r.pozisyonlar, faiz: r.faiz_toplam,
      dolar: r.ayar.nakit_dolar, dolar_karari: r.dolar_karari, altin: r.ayar.altin_kolu },
    ...(r.golgeler || []).map((g) => ({ ad: golgeAdi(g.ad), kod: g.ad, renk: GOLGE_RENK[g.ad] || "#a78bfa", toplam: g.toplam, nakit: g.nakit,
      hisse_degeri: g.hisse_degeri, pozisyonlar: g.pozisyonlar, faiz: g.faiz_toplam, dolar: g.nakit_dolar, dolar_karari: g.dolar_karari,
      altin: g.altin_kolu || (g.halka_arz?.acik ? null : r.ayar.altin_kolu), arz: g.halka_arz?.acik ? g : null })),
  ];
}
// Paranın nerede durduğu: hisseler (G4'te halka arz payları), altın kolu, dolar ve nakit (para piyasası fonu ya da nema)
function dagilimParcalari(h, a) {
  const altinKodu = h.altin?.acik ? h.altin.kod : null;
  const altin = h.pozisyonlar.filter((p) => p.kod === altinKodu).reduce((t, p) => t + p.deger, 0);
  const kodlar = h.pozisyonlar.filter((p) => p.kod !== altinKodu).map((p) => p.kod);
  const dolarda = Boolean(h.dolar?.acik && h.dolar_karari?.dolar);
  const nakitNotu = dolarda ? "kur kuralı gereği bu ay nakit dolarda bekliyor"
    : `${a.nakit_fonu ? "fon getirisi" : "faiz geliri"} ${TL(h.faiz)}${h.arz ? `; ${arzParaNotu(h.arz)}` : ""}`;
  return [
    { ad: h.arz ? "Halka arz hisselerinde" : "Hissede", renk: "#4ee3bc", tl: h.hisse_degeri - altin,
      not: kodlar.length ? `${kodlar.length} hisse (${kodlar.join(", ")})` : h.arz ? "elde halka arz hissesi yok" : "elde hisse yok" },
    ...(altinKodu ? [{ ad: "Altında", renk: "#f5b83d", tl: altin, not: altin ? "Darphane sertifikası" : `altın kolu ${nakitYeri(a)} bekliyor` }] : []),
    ...(h.dolar?.acik ? [{ ad: "Dolarda", renk: "#2dd4bf", tl: dolarda ? h.nakit : 0, not: `kur kuralı: ${kurKarariMetni(h.dolar_karari)}` }] : []),
    { ad: a.nakit_fonu ? `${a.nakit_fonu.kod} fonunda (nakit)` : "Nemada (nakit)", renk: "#6ba1ff", tl: dolarda ? 0 : h.nakit, not: nakitNotu },
  ].map((p) => ({ ...p, pay: (p.tl / (h.toplam || 1)) * 100 }));
}
// G4'ün parası: boştayken fonda; gereken tutar talep başlamadan bir iş günü önce fondan çıkar (motorlar/halka_arz.py)
const bugunTR = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
function arzParaNotu(g) {
  const s = (g.arzlar || []).filter((x) => x.fon_cikis && !x.kisi_lot).sort((x, y) => (x.fon_cikis < y.fon_cikis ? -1 : 1))[0];
  if (!s) return "yeni halka arz bekleniyor, gereken para talep başlamadan bir iş günü önce fondan çıkar";
  const ad = s.kod || s.sirket || "yeni arz";
  return s.fon_cikis > bugunTR() ? `${ad} için gereken para ${tarihMetni(s.fon_cikis)} günü fondan çıkar`
    : `${ad} için gereken para ${tarihMetni(s.fon_cikis)} günü fondan çıktı sayılıyor; dağıtım belli olunca payı alınır`;
}
// Seçilen hesap üstteki büyük değere de yansır (kullanıcının isteği, 25 Aralık 2026). Saklanmaz: sayfa her açılışta Kedi Gözü ile başlar.
let dagilimSecili = "KG";
const seciliHesap = (r) => { const l = hesapListesi(r); return l.find((x) => x.kod === dagilimSecili) || l[0]; };
function anaDegerCiz(r) {
  const h = seciliHesap(r), g = (r.golgeler || []).find((x) => x.ad === h.kod);
  const nakit = g?.baslangic_nakit ?? r.ayar.nakit, kar = h.toplam - nakit;
  return `<div class="etiket">${cizgiIkon("cuzdan", 18)}<span>${g ? `<b style="color:${h.renk}">${kacis(h.ad)}</b>` : kacis(h.ad)} hesabının değeri</span></div>
        <div class="buyuk">${sayi(h.toplam, 0)} <span>TL</span></div>
        <span class="kar ${yonSinifi(kar)}">${cizgiIkon(kar < 0 ? "ok_asagi" : "ok", 15)}${isaretli(kar)} TL<i></i>${yuzdeMetni(g ? g.getiri : r.getiri)}</span>
        <div class="b-baslangic">Başlangıç <b>${TL(nakit)}</b> · ${seansMetni(g?.baslangic_tarihi || r.ayar.baslangic_tarihi, "").trim()}</div>`;
}
function dagilimCiz(r) {
  const l = hesapListesi(r), h = l.find((x) => x.kod === seciliHesap(r).kod), p = dagilimParcalari(h, r.ayar);
  return `<div class="b-kart-ust"><b>Paranın dağılımı</b>
      ${l.length > 1 ? `<div class="b-secici b-hesap-sec" role="group" aria-label="Dağılımı görülecek hesap">${l.map((x) => `<button type="button" data-dagilim="${kacis(x.kod)}"
        aria-pressed="${x === h}" style="--renk:${x.renk}" title="${kacis(x.ad)}">${kacis(x.kod === "KG" ? x.ad : x.kod)}</button>`).join("")}</div>` : ""}
      <a class="b-kucuk-dugme" href="#piyasa-durumu">Faiz ve altın ${cizgiIkon("sonraki", 13)}</a></div>
    <div aria-live="polite"><p class="b-dagilim-hesap"><b style="color:${h.renk}">${kacis(h.ad)}</b> · toplam ${TL(h.toplam)}</p>
    <div class="b-cubuk" role="img" aria-label="${dagilimNotu(p)}">${p.filter((x) => x.tl > 0).map((x) => `<span style="width:${x.pay}%;background:${x.renk}"></span>`).join("")}</div>
    <div class="b-dort" style="--adet:${p.length}">${p.map((x) => `<div class="${x.tl > 0 ? "dolu" : ""}"><span><i style="background:${x.renk}"></i>${kacis(x.ad)}</span>
      <strong>%${sayi(x.pay, 1)}</strong><em>${TL(x.tl)}</em><small>${kacis(x.not)}</small></div>`).join("")}</div></div>`;
}

const puanFarki = (x) => (x === null ? "–" : `<b class="${yonSinifi(yuvarla(x, 2))}">${isaretli(x, 2)} puan</b>`);
// Hesapların kısa özeti (10 Aralık 2026 inceleme raporu, site madde 2). G1'in içeriden alım pozisyonları kuralla satılacakları
// günle (alıştan sonraki 5. işlem gününün ilk emir saati; motorlar/hesap.iceriden_cikis). Kart aşağıdaki ayrıntıyı açar.
const gunAy = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
function hesapKartlari(r) {
  const fon = r.kiyaslar?.NAKIT?.getiri;
  const elde = (poz) => (poz.length ? poz.map((p) => (p.cikis
    ? `<span title="İçeriden alım: ${kacis(seansMetni(p.cikis.tarih, p.cikis.seans))} seansında kuralla satılır (alıştan sonraki ${p.cikis.tutma_gun}. işlem günü; tatiller tahmin)">${kacis(p.kod)} → ${gunAy(p.cikis.tarih)}</span>`
    : kacis(p.kod))).join(", ") : "elde hisse yok");
  const kart = (kod, ad, renk, toplam, getiri, donemFonu, poz, not = "") => {
    const fark = donemFonu === null || donemFonu === undefined ? null : (getiri - donemFonu) * 100;
    const isim = kod === "KG" ? `<span class="b-kod-goz">${cizgiIkon("goz", 18)}</span>` : `<b class="b-kod">${kacis(kod)}</b>`;
    return `<a class="b-hesap" ${kod === "KG" ? 'href="#ozet"' : `href="#golge-${kod}" data-golge="${kod}"`} data-cizgi="${kod}" style="--renk:${renk}">
      <span class="b-hesap-ad">${isim}${kacis(ad)}</span>
      <span class="b-hesap-deger"><strong>${TL(toplam)}</strong><em class="${yonSinifi(getiri)}">${yuzdeMetni(getiri)}</em></span>
      <span class="b-hesap-alt">Fona göre ${puanFarki(fark)}</span>
      <span class="b-hesap-alt">${[not, elde(poz)].filter(Boolean).join(" · ")}</span></a>`;
  };
  return `<div class="b-kartlar" role="group" aria-label="Hesapların özeti">
    ${kart("KG", "Kedi Gözü", HESAP_RENK, r.toplam, r.getiri, fon, r.pozisyonlar)}
    ${(r.golgeler || []).map((g) => kart(g.ad, GOLGE_ETIKET[g.ad] || g.aciklama || "Gölge hesap", GOLGE_RENK[g.ad] || "#a78bfa", g.toplam, g.getiri,
      gecBasladi(g) ? g.ayni_donem.NAKIT : fon, g.pozisyonlar, baslangicNotu(g))).join("")}</div>`;
}

// Altı ölçü. Uzun açıklaması olanlar düğmedir: basınca açıklama şeridin altında açılır (telefonda da okunur).
function olculer(r) {
  const kiyas = (kod, uzun) => {
    const k = r.kiyaslar[kod];
    if (!k) return null;
    return { ad: k.ad, deger: yuzdeMetni(k.getiri), sinif: yonSinifi(k.getiri), uzun,
      alt: k.getiri === null ? "İlk emir saatinden sonra" : `Kedi Gözü farkı ${puanFarki((r.getiri - k.getiri) * 100)}` };
  };
  const rn = r.reel_nakit, a = r.ayar, islemYok = !r.islemler.length, n = r.kazanan + r.kaybeden;
  return [
    kiyas("NAKIT", "Aynı dönemde para hiç hisseye girmeden para piyasası fonunda (stopaj sonrası) bekleseydi."),
    kiyas(ENDEKS, "Aynı dönemde temettü dahil BIST 100 getiri endeksi (XU100_CFNNTLTL), ilk emir saatinde alınıp tutulsaydı."),
    kiyas(ENDEKS30, "Aynı dönemde temettü dahil BIST 30 getiri endeksi (XU030_CFNNTLTL), ilk emir saatinde alınıp tutulsaydı."),
    // Bileşik yıllık (bir yıl tutulursa) net getiri; sayfanın altındaki "basit yıllık" orandan ayrı adla (site raporu, madde 1-2).
    rn && { ad: "Nakdin reel getirisi", deger: yuzde(rn.reel, 1), sinif: yonSinifi(rn.reel), alt: "Vergi sonrası",
      uzun: `Hisse–fon kararının asıl karşılaştırması. ${nakitAdi(a)} son 30 günün hızıyla bir yıl tutulursa bileşik net ${yuzde(rn.net, 1).replace("+", "")} (stopaj %${sayi((rn.stopaj || 0) * 100, 1)} sonrası) − 12 ay enflasyon beklentisi %${sayi(rn.enflasyon * 100, 1)}. Bugünkü faiz sürerse; faiz indirilirse daha düşük.` },
    { ad: "Kapanan işlemler", deger: `${n}`, alt: n ? `${r.kazanan} kazançlı · ${r.kaybeden} zararlı` : "Henüz satış yok" },
    { ad: "Bekleme farkı", deger: islemYok ? "–" : `${isaretli(r.bekleme_toplam)} TL`, sinif: islemYok ? "" : yonSinifi(r.bekleme_toplam), alt: "Emir saati etkisi",
      uzun: "Sinyal anında değil emir saatinde işlem yapmanın etkisi." },
  ].filter(Boolean);
}
function olcuSeridi(l) {
  return `<div class="b-olculer">${l.map((o) => {
    const et = o.uzun ? "button" : "div";
    return `<${et} class="b-olcu"${o.uzun ? ` type="button" aria-expanded="false" data-uzun="${kacis(o.uzun)}"` : ""}><span>${kacis(o.ad)}${o.uzun ? cizgiIkon("bilgi", 13) : ""}</span>
      <strong class="${o.sinif || ""}">${o.deger}</strong><small>${o.alt}</small></${et}>`;
  }).join("")}</div><p class="b-olcu-not" hidden aria-live="polite"></p>`;
}

function ozetCiz(r) {
  const a = r.ayar;
  return `${r.islemler.length ? "" : `<p class="hesap-bilgi">Hesap <b>${seansMetni(a.baslangic_tarihi, "").trim()}</b> tarihinde
      <b>${TL(a.nakit)}</b> nakitle açıldı. ${r.son_seans ? `Henüz hisse alınmadı (koşullar oluşmadı, para ${nakitYeri(a)}); sıradaki emir saati`
        : "İlk emirler"} <b>${kacis(uzunSeans(r.bekleyen.seans))}</b>${r.son_seans ? "." : " seansında verilecek."}</p>`}
    <div class="kart b-ana b-genis">${susDalga()}
      <div class="b-genis-ust"><div class="b-ana-yazi" id="ana-deger" aria-live="polite" aria-atomic="true">${anaDegerCiz(r)}</div>
        <div class="b-buyuk-yer"><div class="b-buyuk" id="buyuk-grafik"></div></div></div>
      <div class="b-genis-alt" id="dagilim">${dagilimCiz(r)}</div></div>
    ${hesapKartlari(r)}${olcuSeridi(olculer(r))}`;
}
// Özetin düğmeleri: dağılım hesabı, ölçü açıklaması, karttan ayrıntıya geçiş
function ozetDugmeleri(r) {
  const dagilim = document.getElementById("dagilim");
  dagilim.addEventListener("click", (e) => {
    const d = e.target.closest("[data-dagilim]");
    if (!d) return;
    dagilimSecili = d.dataset.dagilim;
    dagilim.innerHTML = dagilimCiz(r);
    document.getElementById("ana-deger").innerHTML = anaDegerCiz(r);
    grafikteSec?.(dagilimSecili);
    dagilim.querySelector(`[data-dagilim="${dagilimSecili}"]`)?.focus();       // yeniden çizilince klavye odağı kaybolmasın
  });
  const not = document.querySelector(".b-olcu-not");
  document.querySelector(".b-olculer").addEventListener("click", (e) => {
    const d = e.target.closest("[data-uzun]");
    if (!d) return;
    const acik = d.getAttribute("aria-expanded") === "true";
    document.querySelectorAll(".b-olcu[aria-expanded]").forEach((x) => x.setAttribute("aria-expanded", "false"));
    d.setAttribute("aria-expanded", String(!acik));
    not.hidden = acik;
    if (!acik) not.innerHTML = `<b>${d.querySelector("span").textContent}:</b> ${kacis(d.dataset.uzun)}`;
  });
  document.querySelectorAll(".b-hesap[data-golge]").forEach((a) => a.addEventListener("click", () => {
    const d = document.getElementById(`golge-${a.dataset.golge}`);
    if (d) d.open = true;
  }));
}

// ---- Büyük grafik: Kedi Gözü, G1–G4, ZBJ fonu ve BIST 30 Getiri; yakınlaştırma ve büyütme. BIST 100 çizgisi yok (kullanıcının
// kararı, 25 Aralık 2026); BIST 100 Getiri kıyası altı ölçüde duruyor.
const GRAFIK_EN_AZ_GUN = 6;                    // bundan daha dar aralığa yakınlaşılmaz
const GIZLI_ANAHTAR = "hesap-grafik-gizli-v3"; // gizlenen çizgiler tarayıcıda saklanır; v3: varsayılanda hepsi açık
function gizliCizgiler() {
  try { return new Set(JSON.parse(localStorage.getItem(GIZLI_ANAHTAR)) || []); } catch (_) { return new Set(); }
}
// "#a78bfa" + .28 → "rgba(167, 139, 250, .28)"
const saydamRenk = (renk, oran) => `rgba(${[1, 3, 5].map((i) => parseInt(renk.slice(i, i + 2), 16)).join(", ")}, ${oran})`;
let grafikteSec = null;                        // dağılımda seçilen hesabı grafikte öne çıkarır (buyukGrafikCiz kurar)
function buyukGrafikCiz(r) {
  grafikteSec = null;
  const kutu = document.getElementById("buyuk-grafik"), egri = r.egri;
  if (!egri.length) {
    kutu.innerHTML = `<p class="b-buyuk-bos">Grafik ilk emir saatinden sonra çizilir (${kacis(uzunSeans(r.bekleyen.seans))}). Bütün hesaplar, ZBJ fonu ve BIST 30 aynı andan başlar.</p>`;
    return;
  }
  const dugme = (is, ikon, ad) => `<button type="button" data-grafik="${is}" title="${ad}" aria-label="${ad}">${ikon}</button>`;
  kutu.innerHTML = `<div class="b-buyuk-ust"><b class="b-buyuk-baslik">Hesapların günlük değeri</b><div class="b-buyuk-arac" role="toolbar" aria-label="Grafik araçları">
      ${dugme("ay", "1 ay", "Son 1 ay")}${dugme("tumu", "Tümü", "Bütün geçmişi göster")}${dugme("yakin", cizgiIkon("arti", 15), "Yakınlaştır")}${dugme("uzak", cizgiIkon("eksi", 15), "Uzaklaştır")}
      ${dugme("buyut", cizgiIkon("buyut", 15), "Grafiği büyüt")}</div></div>
    <div class="b-buyuk-govde"><div class="b-buyuk-alan" tabindex="0" role="img" aria-label="Kedi Gözü, gölge hesaplar, ZBJ fonu ve BIST 30 getiri endeksinin günlük değeri. Artı ve eksi tuşları yakınlaştırır, oklar kaydırır, 0 hepsini gösterir."></div>
      <div class="b-etiketler" aria-hidden="true"></div></div>
    <div class="b-cizgiler" role="group" aria-label="Grafikte gösterilen çizgiler"></div>
    <p class="b-grafik-not">BIST 30: aynı parayla ilk emir saatinde temettü dahil getiri endeksi alınıp hiç satılmasaydı. ZBJ fonu: para hiç hisseye girmeseydi
      (stopaj sonrası). Değerler gün kapanışında; gün bitmediyse son fiyatla. Yakınlaştırmak için artı/eksi düğmeleri, iki parmak ya da Ctrl + tekerlek.</p>`;
  const alan = kutu.querySelector(".b-buyuk-alan"), etiketler = kutu.querySelector(".b-etiketler"), LW = LightweightCharts;
  const dar = DAR_EKRAN.matches;
  const grafik = LW.createChart(alan, {
    autoSize: true,
    layout: { background: { type: "solid", color: "transparent" }, textColor: kediRenk("#b8c4e2"), fontSize: 11, fontFamily: "Inter, Segoe UI, sans-serif" },
    grid: { vertLines: { visible: false }, horzLines: { color: kediRenk("rgba(207, 216, 246, .08)") } },
    leftPriceScale: { visible: !dar, borderVisible: false, scaleMargins: { top: .06, bottom: .06 } }, rightPriceScale: { visible: false },
    timeScale: { borderVisible: false, fixLeftEdge: true, fixRightEdge: true, lockVisibleTimeRangeOnResize: true, minBarSpacing: .5 },
    crosshair: { horzLine: { visible: false, labelVisible: false }, vertLine: { color: kediRenk("rgba(207, 216, 246, .45)"), labelVisible: false } },
    localization: { locale: "tr-TR", priceFormatter: (x) => sayi(x, 0) },
    ...GRAFIK_TEKERLEK,
  });
  ctrlTekerlek(grafik, alan);
  // Çizgiler hesabın açıldığı günde başlangıç parasından başlar; sonradan açılan hesap (G4) kendi gününden.
  const bas = r.ayar.baslangic_tarihi < egri[0].tarih ? [{ time: r.ayar.baslangic_tarihi, value: r.ayar.nakit }] : [];
  const cizgiler = [];                         // {kod, ad, kisa, renk, seri, veri}
  // Seçilen hesabın altındaki renkli dolgu: ilk eklenen seri olduğu için bütün çizgilerin arkasında kalır, onları boyamaz.
  // relativeGradient: geçiş grafiğin tepesine değil hesabın kendi tepesine göre; yoksa aşağıda seyreden hesapta dolgu görünmez.
  const dolgu = grafik.addSeries(LW.AreaSeries, { priceScaleId: "left", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, lineVisible: false,
    relativeGradient: true });
  const ekle = (kod, ad, kisa, renk, veri, secenek) => {
    if (!veri.length) return;
    const seri = grafik.addSeries(LW.LineSeries, { priceScaleId: "left", priceLineVisible: false, lastValueVisible: false, crosshairMarkerRadius: 3,
      pointMarkersVisible: veri.length < 2, ...secenek });
    seri.setData(veri);
    cizgiler.push({ kod, ad, kisa, renk, seri, veri, secenek });
  };
  const S = LW.LineStyle;
  const kiyas = (kod, ad, kisa, stil) => ekle(kod, ad, kisa, KIYAS_RENK[kod], [...bas, ...egri.filter((e) => e.kiyas?.[kod] !== null && e.kiyas?.[kod] !== undefined)
    .map((e) => ({ time: e.tarih, value: e.kiyas[kod] }))], { color: KIYAS_RENK[kod], lineWidth: 2, lineStyle: stil });
  if (r.kiyaslar[ENDEKS30]) kiyas(ENDEKS30, "BIST 30", "B30", S.Dashed);
  if (r.kiyaslar.NAKIT) kiyas("NAKIT", r.ayar.nakit_fonu ? `${r.ayar.nakit_fonu.kod} fonu` : "Nema", "Fon", S.Dotted);
  for (const g of r.golgeler || []) {
    const renk = GOLGE_RENK[g.ad] || "#a78bfa";
    ekle(g.ad, g.ad, g.ad, renk, [...(gecBasladi(g) ? [] : bas), ...g.egri.map((e) => ({ time: e.tarih, value: e.deger }))], { color: renk, lineWidth: 2 });
  }
  ekle("KG", "Kedi Gözü", "KG", HESAP_RENK, [...bas, ...egri.map((e) => ({ time: e.tarih, value: e.deger }))], { color: HESAP_RENK, lineWidth: 2 });
  cizgiler[cizgiler.length - 1].seri.createPriceLine({ price: r.ayar.nakit, color: kediRenk("rgba(207, 216, 246, .4)"), lineWidth: 1, lineStyle: S.Dashed, axisLabelVisible: false, title: "" });
  const zaman = grafik.timeScale();
  const gunSayisi = Math.max(...cizgiler.map((c) => c.veri.length));

  // Çizgi sonu etiketleri: görünen son günün değeriyle, üst üste binmeden
  const gizli = gizliCizgiler();
  const acikMi = (c) => !gizli.has(c.kod);
  const gorunenSon = (c) => {
    const a = zaman.getVisibleRange();
    if (!a) return c.veri[c.veri.length - 1];
    const son = String(a.to);
    return c.veri.filter((v) => v.time <= son).pop() || null;
  };
  let bekleyenKare = 0;
  const etiketle = () => {
    cancelAnimationFrame(bekleyenKare);
    bekleyenKare = requestAnimationFrame(() => {
      const boy = alan.clientHeight - zaman.height(), ara = kutu.closest("dialog") ? 19 : DAR_EKRAN.matches ? 14 : 17;
      const l = cizgiler.filter(acikMi).map((c) => { const s = gorunenSon(c); return s && { ...c, s, y: c.seri.priceToCoordinate(s.value) }; })
        .filter((c) => c && c.y !== null).sort((a, b) => a.y - b.y);
      l.forEach((c, i) => { c.y = Math.max(c.y, i ? l[i - 1].y + ara : ara / 2); });
      for (let i = l.length - 1; i >= 0; i--) l[i].y = Math.min(l[i].y, i === l.length - 1 ? boy - ara / 2 : l[i + 1].y - ara);
      etiketler.innerHTML = l.map((c) => `<span data-cizgi="${c.kod}" style="top:${c.y.toFixed(1)}px;color:${c.renk}"><b class="uzun">${kacis(c.ad)}</b><b class="kisa">${c.kisa}</b> ${yuzdeMetni(c.s.value / r.ayar.nakit - 1)}</span>`).join("");
    });
  };
  zaman.subscribeVisibleLogicalRangeChange(etiketle);
  zaman.subscribeSizeChange(etiketle);

  // Çizgileri aç / kapat
  const dugmeler = kutu.querySelector(".b-cizgiler");
  const sira = ["KG", ...(r.golgeler || []).map((g) => g.ad), "NAKIT", ENDEKS30];
  dugmeler.innerHTML = sira.map((k) => cizgiler.find((c) => c.kod === k)).filter(Boolean).map((c) => `<button type="button" data-cizgi="${c.kod}" aria-pressed="${acikMi(c)}"
    style="--renk:${c.renk}" title="${kacis(c.ad)}${GOLGE_ETIKET[c.kod] ? ` (${GOLGE_ETIKET[c.kod]})` : ""}: göster ya da gizle"><i></i>${kacis(c.ad)}</button>`).join("");
  const gorunurlukYaz = () => {
    dugmeler.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(!gizli.has(b.dataset.cizgi))));
    cizgiler.forEach((c) => c.seri.applyOptions({ visible: acikMi(c) }));
    dolgu.applyOptions({ visible: cizgiler.some((c) => c.kod === dagilimSecili && acikMi(c)) });
  };
  const gizliKaydet = () => { try { localStorage.setItem(GIZLI_ANAHTAR, JSON.stringify([...gizli])); } catch (_) { /* tarayıcı saklamaya izin vermiyor */ } };
  dugmeler.addEventListener("click", (e) => {
    const d = e.target.closest("button"), c = d && cizgiler.find((x) => x.kod === d.dataset.cizgi);
    if (!c) return;
    if (gizli.has(c.kod)) gizli.delete(c.kod); else gizli.add(c.kod);
    if (!cizgiler.some(acikMi)) gizli.clear();                    // son çizgi de kapatılırsa hepsi geri gelir: boş grafik kalmasın
    gorunurlukYaz();
    gizliKaydet();
    etiketle();
  });

  // Yakınlaştırma: sağ uç görünüyorsa sağ uç, değilse orta sabit kalır
  const araligaGit = (gun, sagda = true) => {
    const a = zaman.getVisibleLogicalRange();
    if (!a) return;
    const genislik = Math.max(GRAFIK_EN_AZ_GUN, gun), son = gunSayisi - 1;
    if (genislik >= gunSayisi) { zaman.fitContent(); return; }
    const to = sagda || a.to >= son - .5 ? son : Math.min(son, (a.from + a.to) / 2 + genislik / 2);
    zaman.setVisibleLogicalRange({ from: Math.max(0, to - genislik), to });
  };
  const ISLER = {
    ay: () => araligaGit(21),
    tumu: () => zaman.fitContent(),
    yakin: () => { const a = zaman.getVisibleLogicalRange(); if (a) araligaGit((a.to - a.from) / 1.5, false); },
    uzak: () => { const a = zaman.getVisibleLogicalRange(); if (a) araligaGit((a.to - a.from) * 1.5, false); },
    kaydir: (yon) => {
      const a = zaman.getVisibleLogicalRange(), adim = a && Math.max(1, (a.to - a.from) / 5) * yon;
      if (a && a.from + adim >= -1 && a.to + adim <= gunSayisi) zaman.setVisibleLogicalRange({ from: a.from + adim, to: a.to + adim });
    },
    buyut: () => (kutu.closest("dialog") ? kutu.closest("dialog").kapat() : grafigiBuyut(kutu)),
  };
  kutu.querySelector(".b-buyuk-arac").addEventListener("click", (e) => { const d = e.target.closest("[data-grafik]"); if (d) ISLER[d.dataset.grafik](); });
  alan.addEventListener("keydown", (e) => {
    const is = { "+": "yakin", "=": "yakin", "-": "uzak", 0: "tumu" }[e.key];
    if (is) ISLER[is](); else if (e.key === "ArrowLeft") ISLER.kaydir(-1); else if (e.key === "ArrowRight") ISLER.kaydir(1); else return;
    e.preventDefault();
  });

  // İmlecin altındaki günün değerleri
  const ipucu = document.createElement("div");
  ipucu.className = "b-ipucu";
  ipucu.hidden = true;
  alan.append(ipucu);
  grafik.subscribeCrosshairMove((p) => {
    const l = p.time && p.point ? cizgiler.filter(acikMi).map((c) => ({ ...c, v: p.seriesData.get(c.seri)?.value })).filter((c) => c.v !== undefined) : [];
    ipucu.hidden = !l.length;
    if (!l.length) return;
    ipucu.innerHTML = `<b>${tarihMetni(p.time)}</b>${l.sort((a, b) => b.v - a.v).map((c) => `<span><i style="background:${c.renk}"></i>${kacis(c.ad)}<em>${TL(c.v)}</em></span>`).join("")}`;
    const sol = zaman.width() / 2 < p.point.x;
    ipucu.style.left = sol ? `${alan.clientWidth - zaman.width() + 6}px` : "auto";
    ipucu.style.right = sol ? "auto" : "6px";
  });

  // Dağılımda seçilen hesap grafikte biraz kalın ve altı dolguludur (kullanıcının isteği, 25 Aralık 2026; önceden hep Kedi Gözü'ydü).
  // Hesap kartına ya da çizgi düğmesine gelince ise geçici olarak yalnız o çizgi parlar.
  const vurgula = (kod) => {
    const v = cizgiler.some((c) => c.kod === kod && acikMi(c)) ? kod : null;
    for (const c of cizgiler) {
      const soluk = v && c.kod !== v, secili = c.kod === dagilimSecili;
      c.seri.applyOptions({ color: soluk ? `${c.renk}33` : c.renk, lineWidth: secili || c.kod === v ? 3 : c.secenek.lineWidth });
      if (secili) dolgu.applyOptions({ topColor: saydamRenk(c.renk, soluk ? .04 : .24), bottomColor: saydamRenk(c.renk, soluk ? 0 : .06) });
    }
    etiketler.querySelectorAll("span").forEach((x) => { x.style.opacity = v && x.dataset.cizgi !== v ? ".25" : ""; });
  };
  document.querySelectorAll(".b-hesap, .b-cizgiler button").forEach((k) => {
    k.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") vurgula(k.dataset.cizgi); });
    k.addEventListener("pointerleave", () => vurgula(null));
    k.addEventListener("focus", () => { if (k.matches(":focus-visible")) vurgula(k.dataset.cizgi); });
    k.addEventListener("blur", () => vurgula(null));
  });
  grafikteSec = (kod, elle = true) => {
    const c = cizgiler.find((x) => x.kod === kod);
    dolgu.setData(c ? c.veri : []);
    if (c) c.seri.setSeriesOrder(cizgiler.length);              // en üstte: kesiştiği çizgiler üstünü örtmesin
    if (c && elle && gizli.delete(kod)) gizliKaydet();            // gizlenmiş hesap seçilirse çizgisi geri gelir
    gorunurlukYaz();
    vurgula(null);
    etiketle();
  };
  grafikteSec(dagilimSecili, false);
  DAR_EKRAN.addEventListener("change", () => { grafik.applyOptions({ leftPriceScale: { visible: !DAR_EKRAN.matches } }); etiketle(); });
  zaman.fitContent();
  etiketle();
}
// Grafiği bütün ekranda açar (Esc ya da aynı düğme kapatır); grafik taşınır, seçilen aralık ve çizgiler korunur
function grafigiBuyut(kutu) {
  const yer = kutu.parentElement, p = document.createElement("dialog");
  p.className = "b-grafik-pencere";
  p.setAttribute("aria-label", "Hesapların günlük değeri, büyük grafik");
  document.body.append(p);
  yer.style.minHeight = `${yer.offsetHeight}px`;               // kapanınca sayfa zıplamasın
  p.append(kutu);
  const d = kutu.querySelector('[data-grafik="buyut"]');
  const yaz = (ikon, ad) => { d.innerHTML = cizgiIkon(ikon, 15); d.title = ad; d.setAttribute("aria-label", ad); };
  yaz("kucult", "Grafiği küçült (Esc)");
  p.kapat = () => {                            // "close" olayı bir sonraki çizim karesinde gelir; grafik hemen yerine konur
    if (!p.isConnected) return;
    yer.append(kutu);
    yer.style.minHeight = "";
    yaz("buyut", "Grafiği büyüt");
    p.remove();
    d.focus({ preventScroll: true });
  };
  p.addEventListener("click", (e) => { if (e.target === p) p.kapat(); });
  p.addEventListener("cancel", (e) => { e.preventDefault(); p.kapat(); });      // Esc
  p.addEventListener("close", p.kapat);
  p.showModal();
  d.focus();
}

// ---- Gölge hesaplar: karşılaştırma tablo ya da kart olarak; ayrıntıların hepsi birden açılır / kapanır
function golgeAraclari() {
  const tablo = document.querySelector(".golge-ozet-tablo"), satir = document.querySelector("#golge-bolum .bolum-baslik");
  if (!tablo || satir.querySelector(".b-araclar")) return;
  const bas = [...tablo.querySelectorAll("thead th")].map((t) => t.textContent.trim());
  tablo.querySelectorAll("tbody tr").forEach((tr) => {
    [...tr.cells].forEach((td, i) => { td.dataset.alan = bas[i]; });
    tr.querySelector("a").addEventListener("click", () => { document.getElementById(`golge-${tr.dataset.kod}`).open = true; });
  });
  satir.insertAdjacentHTML("beforeend", `<div class="b-araclar"><div class="b-secici" role="group" aria-label="Görünüm">
    <button type="button" data-gor="tablo">${cizgiIkon("cubuk", 14)}Tablo</button><button type="button" data-gor="kart">${cizgiIkon("izgara", 14)}Kartlar</button></div>
    <button type="button" id="b-hepsi">${cizgiIkon("asagi", 14)}<span></span></button></div>`);
  const gor = (k) => {
    tablo.classList.toggle("b-kart-gorunum", k === "kart");
    satir.querySelectorAll("[data-gor]").forEach((d) => d.setAttribute("aria-pressed", String(d.dataset.gor === k)));
  };
  satir.addEventListener("click", (e) => { const d = e.target.closest("[data-gor]"); if (d) gor(d.dataset.gor); });
  gor("kart");
  const ayrintilar = [...document.querySelectorAll(".hesap-golge")], hepsi = document.getElementById("b-hepsi");
  const yaz = () => { hepsi.querySelector("span").textContent = ayrintilar.every((d) => d.open) ? "Tümünü kapat" : "Tümünü aç"; };
  ayrintilar.forEach((d) => d.addEventListener("toggle", yaz));
  hepsi.onclick = () => { const ac = !ayrintilar.every((d) => d.open); ayrintilar.forEach((d) => { d.open = ac; }); yaz(); };
  yaz();
}

// Halka arz hesabı: yakın arzlar ve hesaptaki durumları (motorlar/halka_arz.py → takvim)
function arzMetni(g) {
  const elde = new Map(g.pozisyonlar.map((p) => [p.kod, p]));
  const l = g.arzlar || [];
  if (!l.length) return "Kayıtlı halka arz yok.";
  const eski = l.every((x) => x.talep_son < g.baslangic_tarihi);
  const bugun = bugunTR();
  const satir = (x) => {
    const p = elde.get(x.kod);
    const durum = x.durum === "ertelendi" ? "ertelendi" : p ? (p.islem_bekliyor ? "pay alındı, borsada işlem görmesi bekleniyor" : "elde")
      : x.talep_bas < g.baslangic_tarihi ? "hesap açılmadan önceydi" : x.kisi_lot ? "" : x.talep_bas > bugun ? "talep başlamadı"
        : x.talep_son >= bugun ? "talep toplanıyor" : "dağıtım sonucu bekleniyor";
    return `<b>${kacis(x.kod || x.sirket || "")}</b> (talep ${tarihMetni(x.talep_son)}${x.fiyat ? `, ${sayi(x.fiyat, 2)} TL` : ""}${
      x.kisi_lot ? `, kişi başı ${sayi(Math.floor(x.kisi_lot), 0)} lot` : ""}${durum ? `; ${durum}` : ""}${
      x.fon_cikis && !x.kisi_lot ? `; para ${tarihMetni(x.fon_cikis)} günü fondan ${x.fon_cikis > bugun ? "çıkar" : "çıktı sayılıyor"}` : ""})`;
  };
  return eski ? `Yeni halka arz yok. Son arz: ${satir(l[0])}.` : `Yakın halka arzlar: ${l.map(satir).join(", ")}.`;
}

// Aday satış kuralı: G4 ile aynı arzlarda ölçülür, önceden yazılı ölçütü geçerse kural olur (motorlar/halka_arz.py → aday_karari)
function adaySatisMetni(s) {
  const ad = `her akşam kapanışın %${sayi(s.zarar_kes * 100, 0)} altına konan zarar kes`;
  const ort = s.n ? ` Şimdiye kadar arz başına ortalama ${s.ortalama >= 0 ? "+" : "−"}${sayi(Math.abs(s.ortalama), 1)} puan.` : "";
  if (s.kural_tarihi) return `Denenen satış kuralı işe yaradı: ${ad}, ${tarihMetni(s.kural_tarihi)} sonrasında alınan arzlarda geçerli.`;
  if (s.durum === "elendi") return `Denenen satış kuralı (${ad}) ${s.bakis} arzda yeterince iyi çıkmadı; hesabın kuralı değişmedi.`;
  return `Denenen satış kuralı: ${ad}. Aynı arzlarda bu hesapla kıyaslanıyor: ${s.n}/${s.bakis} arz bitti.${ort} ${s.bakis} arzda açıkça daha iyiyse hesabın kuralı olur.`;
}

// Halka arz hisseleri için %5 zarar kes önerisi (motorlar/hesap.py → arz_onerileri)
function arzOneriMetni(l) {
  return "<b>Öneri, halka arz zarar kesi:</b> " + l.map((o) => {
    const ne = o.islemde ? "kapanış" : "arz fiyatı";
    return `<b>${kacis(o.kod)}</b> ` + (o.seviye
      ? `${o.islemde ? tarihMetni(o.gun) : "ilk işlem günü"} için ${sayi(o.seviye, 2)} TL (${ne} ${sayi(o.taban, 2)} TL, −%${sayi(o.zarar_kes * 100, 0)})`
      : "son kapanış bekleniyor");
  }).join(", ") + ".";
}

// Emirler fiyatıyla yazılır (kullanıcının isteği, 28 Aralık 2026): kaçtan alınır ya da satılır, zarar kes kaçta, satış ne getirir.
// Henüz gerçekleşmediği için "~"; kesin fiyat emir saatinde belli olur ve hisse Eldeki hisseler'e geçer.
function golgeEmirTablosu(g) {
  const b = g.bekleyen, emirler = [...b.satis.map((e) => ({ ...e, yon: "SAT" })), ...b.alis.map((e) => ({ ...e, yon: "AL" }))];
  if (!emirler.length) return "";
  const kesVar = emirler.some((e) => e.yaklasik_zarar_kes), cikisVar = emirler.some((e) => e.cikis), satisVar = b.satis.length > 0;
  const satir = (e) => {
    const p = e.yon === "SAT" ? g.pozisyonlar.find((x) => x.kod === e.kod) : null, f = e.yaklasik_fiyat;
    const adet = e.yon === "SAT" ? e.adet : e.yaklasik_adet, tutar = e.yon === "SAT" ? (f && adet ? f * adet : null) : e.yaklasik_tutar;
    const maliyet = p && p.adet ? p.maliyet * adet / p.adet : null, kar = maliyet && tutar ? tutar - maliyet : null;
    return `<tr><td>${e.arz_fiyati ? `<b>${kacis(e.kod)}</b>` : hisseLinki(e.kod)}</td><td>${etiketRozeti(e.yon)}</td>
      <td class="sag">${f ? `${e.arz_fiyati ? "" : "~"}${sayi(f, 2)}` : "–"}</td>
      ${satisVar ? `<td class="sag">${p ? sayi(p.alis, 2) : "–"}</td><td class="sag ${kar === null ? "" : yonSinifi(kar)}">${kar === null ? "–" : `${TL(kar)}<br><span class="kucuk">${yuzdeMetni(kar / maliyet)}</span>`}</td>` : ""}
      ${kesVar ? `<td class="sag">${e.yaklasik_zarar_kes ? `~${sayi(e.yaklasik_zarar_kes, 2)}` : "–"}</td>` : ""}
      <td class="sag">${adet ? `${e.yon === "AL" ? "~" : ""}${sayi(adet, 0)} adet${tutar ? `<br><span class="kucuk soluk">~${TL(tutar)}</span>` : ""}` : "–"}</td>
      ${cikisVar ? `<td>${e.cikis ? seansMetni(e.cikis.tarih, e.cikis.seans) : "–"}</td>` : ""}
      <td class="soluk">${kacis(metinBicimi(e.neden || (e.yon === "SAT" ? "Kedi puanı SAT" : "")))}</td></tr>`;
  };
  return `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Hisse</th><th>Emir</th><th class="sag">Yaklaşık fiyat</th>
      ${satisVar ? '<th class="sag">Alış fiyatı</th><th class="sag">Kâr / zarar</th>' : ""}${kesVar ? `<th class="sag" title="Fiyat buraya inerse hisse zararına satılır (alış fiyatının %${sayi(g.zarar_kes * 100, 0)} altı)">Zarar kes</th>` : ""}
      <th class="sag">Adet / tutar</th>${cikisVar ? `<th title="Zarar kes çalışmazsa kuralla satılacağı gün ve saat (alıştan sonraki ${g.iceriden_alim?.tutma_gun || 5}. işlem günü; tatiller tahmin)">Kuralla satış</th>` : ""}<th>Neden</th></tr></thead>
      <tbody>${emirler.map(satir).join("")}</tbody></table></div>
    <p class="soluk kucuk">"~" son bilinen fiyata göre yaklaşıktır. Kesin ${kesVar ? "fiyat, adet ve zarar kes" : "fiyat"} emir saatinde belli olur.</p>`;
}

function golgeBekleyen(g) {
  const b = g.bekleyen;
  const tablo = golgeEmirTablosu(g);
  const ek = [];
  if (b.iceriden) {
    ek.push(b.iceriden.length
      ? `Önceki emir saatinden bu yana içeriden alım bildirimi: ${b.iceriden.map((o) => `<b>${kacis(o.kod)}</b> (${kacis((o.gorev || o.grup).slice(0, 40))})`).join(", ")}.`
      : "Önceki emir saatinden bu yana üst yönetim/ortak pay alımı bildirimi yok.");
  }
  if (genislikMetni(g)) ek.push(genislikMetni(g));
  if (g.halka_arz?.acik) ek.push(arzMetni(g));
  if (g.arz_onerileri?.length) ek.push(arzOneriMetni(g.arz_onerileri));
  if (g.aday_satis) ek.push(adaySatisMetni(g.aday_satis));
  return `<p><b>${kacis(uzunSeans(b.seans))}</b> seansında: ${tablo ? "" : "emir yok."}</p>
    ${tablo}
    ${ek.map((x) => `<p class="soluk kucuk">${x}</p>`).join("")}`;
}

function golgelerCiz(r) {
  const gl = r.golgeler || [];
  if (!gl.length) return "";
  const satirlar = gl.map((g) => {
    const fark = g.getiri - anaGetirisi(g, r);
    // Önemli sütunlar önde (genel site raporu, madde 6): değer ve kâr kuraldan önce
    return `<tr data-kod="${kacis(g.ad)}" style="--renk:${GOLGE_RENK[g.ad] || "#a78bfa"}"><td><a class="b-detay" href="#golge-${kacis(g.ad)}" title="${kacis(g.ad)} ayrıntılarını aç"><span class="golge-ad">${golgeAdiHtml(g.ad)}</span>${cizgiIkon("sonraki", 14)}</a></td>
      <td class="sag">${TL(g.toplam)}</td><td class="sag ${yonSinifi(g.getiri)}">${yuzdeMetni(g.getiri)}</td>
      <td class="sag ${yonSinifi(fark)}"${gecBasladi(g) ? ` title="İki hesabın da ${baslangicNotu(g)} getirisi"` : ""}>${isaretli(fark * 100, 2)} puan${gecBasladi(g) ? `<br><span class="soluk kucuk">${baslangicNotu(g)}</span>`
        : kuralDegisti(g) ? `<br><span class="soluk kucuk" title="Kuralı ${tarihMetni(g.kural_degisimi)} günü değişti; bu sayı iki hesabın o günden beri getiri farkı">yeni kuralla (${gunAyKisa(g.kural_degisimi)}'den beri) ${isaretli(yeniKuralFarki(g), 2)}</span>` : ""}</td>
      <td class="kucuk sarmal" title="${kacis(ekKuralMetni(g, r.ayar))}">${kacis(g.aciklama || ekKuralMetni(g, r.ayar))}</td>
      <td class="sag">${TL(g.nakit)}</td><td>${g.pozisyonlar.map((p) => kacis(p.kod)).join(", ") || "–"}</td>
      <td class="sag">${g.islem_sayisi}</td><td class="sag">${g.kazanan + g.kaybeden ? `${g.kazanan} / ${g.kaybeden}` : "–"}</td></tr>`;
  }).join("");
  // Telefonda gölge hesaplar yalnız bu kartlarla görünür (tablo gizli); özet satırı tablodaki ana sayıları taşır.
  // Masaüstünde sayılar tabloda olduğu için kartın özeti yalnız ayrıntıya götürür (site raporu, madde 17: tekrar yok).
  const detay = gl.map((g) => `<details class="hesap-golge" id="golge-${g.ad}" style="--renk:${GOLGE_RENK[g.ad] || "#a78bfa"}"><summary><span class="golge-ad">${golgeAdiHtml(g.ad)}</span>
      <span class="golge-ozet-kisa soluk">sıradaki emirler, eldeki hisseler ve son işlemler</span>
      <span class="golge-ozet-sayi">${kacis(g.aciklama || "")} · ${TL(g.toplam)} <span class="${yonSinifi(g.getiri)}">(${yuzdeMetni(g.getiri)})</span>
      <span class="soluk kucuk">· ${gecBasladi(g) ? `${baslangicNotu(g)} ` : ""}ana hesaba göre <span class="${yonSinifi(yuvarla((g.getiri - anaGetirisi(g, r)) * 100, 2))}">${isaretli((g.getiri - anaGetirisi(g, r)) * 100, 2)} puan</span>${kuralDegisti(g) ? ` (yeni kuralla ${isaretli(yeniKuralFarki(g), 2)})` : ""}
      · elde ${g.pozisyonlar.map((p) => kacis(p.kod)).join(", ") || "hisse yok"}</span></span></summary>
      <h4>Sıradaki emirler</h4>${golgeBekleyen(g)}
      <h4>Eldeki hisseler</h4>${g.pozisyonlar.length ? `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Hisse</th>
        <th class="sag">Adet</th><th>Alış</th><th class="sag">Alış fiyatı</th><th class="sag">Son fiyat</th><th class="sag">Değer</th>
        <th class="sag">Kâr / zarar</th><th class="sag">Zarar kes</th>${g.pozisyonlar.some((p) => p.cikis) ? `<th title="İçeriden alım kuralı: alıştan sonraki ${g.iceriden_alim?.tutma_gun || 5}. işlem gününün ilk emir saatinde satılır (tatiller tahmin)">Kuralla satış</th>` : ""}<th>Neden alındı</th></tr></thead><tbody>
        ${g.pozisyonlar.map((p) => `<tr><td>${p.islem_bekliyor ? `<span title="Borsada henüz işlem görmüyor">${kacis(p.kod)} ⏳</span>` : hisseLinki(p.kod)}</td><td class="sag">${sayi(p.adet, 0)}</td>
          <td>${seansMetni(p.alis_tarihi, p.alis_seans)}</td><td class="sag">${sayi(p.alis, 2)}</td><td class="sag" title="${p.fiyat_tarihi ? `Fiyatın saati: ${kacis(zamanMetni(p.fiyat_tarihi))}` : "Alış fiyatı (son fiyat yok)"}">${sayi(p.fiyat, 2)}</td>
          <td class="sag">${TL(p.deger)}</td><td class="sag ${yonSinifi(p.getiri)}">${yuzdeMetni(p.getiri)}</td>
          <td class="sag">${p.zarar_kes ? sayi(p.zarar_kes, 2) : "–"}</td>${g.pozisyonlar.some((q) => q.cikis) ? `<td>${p.cikis ? seansMetni(p.cikis.tarih, p.cikis.seans) : "–"}</td>` : ""}<td class="soluk kucuk">${kacis(metinBicimi(p.neden || ""))}</td></tr>`).join("")}
        </tbody></table></div>` : '<p class="soluk">Elde hisse yok; hesabın tamamı nakit.</p>'}
      <h4>Son işlemler</h4>${g.islemler.length ? `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Tarih</th><th>Hisse</th>
        <th>İşlem</th><th class="sag">Adet</th><th class="sag">Fiyat</th><th class="sag">Tutar</th><th class="sag" title="Yalnız satışlarda: satış, hissenin alış maliyetine göre ne kazandırdı ya da kaybettirdi">Kâr / zarar</th><th>Neden</th><th class="gizle-sutun"></th></tr></thead><tbody>
        ${g.islemler.map((i) => `<tr><td>${seansMetni(i.tarih, i.seans)}</td><td>${g.pozisyonlar.some((p) => p.kod === i.kod && p.islem_bekliyor) ? kacis(i.kod) : hisseLinki(i.kod)}</td><td>${i.yon === "BEDELSIZ" ? '<span class="rozet tut">SERMAYE ARTIRIMI</span>' : etiketRozeti(i.yon)}</td>
          ${i.yon === "BEDELSIZ" ? `<td class="sag">${isaretli(i.adet, 0)}</td><td class="sag">–</td><td class="sag">–</td>`
            : `<td class="sag">${sayi(i.adet, 0)}</td><td class="sag">${sayi(i.fiyat, 2)}</td><td class="sag">${TL(i.tutar)}</td>`}
          ${typeof i.kar === "number" ? `<td class="sag ${yonSinifi(i.kar)}">${TL(i.kar)} <span class="kucuk">(${yuzdeMetni(i.getiri)})</span><br><span class="kucuk soluk">alış ${sayi(i.alis, 2)}</span></td>` : '<td class="sag">–</td>'}
          <td class="soluk">${kacis(metinBicimi(i.neden || ""))}</td>
          <td class="gizle-sutun"><button type="button" class="islem-gizle" data-islem="${i.id}" title="Listeden kaldır (hesabın değeri değişmez)" aria-label="Listeden kaldır">×</button></td></tr>`).join("")}</tbody></table></div>
        <p class="soluk kucuk">Son ${g.islemler.length} işlem (en fazla 10). Çarpı yalnızca listeden kaldırır; işlem hesabın
          kayıtlarında kalır, nakit ve kâr/zarar değişmez.${g.gizlenen ? ` ${g.gizlenen} işlem listeden kaldırıldı.` : ""}</p>` : g.gizlenen
          ? `<p class="soluk">Son işlemlerin hepsi listeden kaldırıldı (${g.gizlenen} işlem). Hesabın kayıtlarında duruyorlar; değeri değiştirmezler.</p>`
          : '<p class="soluk">Henüz işlem yok.</p>'}
    </details>`).join("");
  const arzli = gl.filter((g) => g.halka_arz?.acik).map((g) => ` ${kacis(g.ad)} ayrı bir iş yapar: yalnız halka arzlara katılır, ana hesabın hisse kurallarını kullanmaz.`).join("");
  return `<p class="not">Ana hesabın bütün kurallarıyla, aynı gün ve aynı emir saatlerinde yürüyen ayrı sanal hesaplar; yalnızca
      ek kural farklı. Ana hesabı etkilemezler.${gl.some(gecBasladi) ? ` ${gl.filter(gecBasladi).map((g) => `${kacis(g.ad)} sonradan (${tarihMetni(g.baslangic_tarihi)}) açıldı; öbür hesaplarla farkı yalnız o günden beri ölçülür.`).join(" ")}` : ""}${arzli} 3 yıllık sınama sonuçları aşağıda, <b>Hesaplar nasıl çalışır ve sınama
      sonuçları</b> bölümünde; asıl sınav bu canlı kayıt.</p>
    <div class="tablo-kutu golge-ozet-tablo"><table class="sik golge-tablo"><thead><tr><th>Hesap</th><th class="sag">Değer</th>
      <th class="sag">Kâr / zarar</th><th class="sag">Ana hesaba göre</th><th>Kural</th><th class="sag">Nakit</th><th>Elde</th>
      <th class="sag">İşlem</th><th class="sag" title="Kapanan işlemler: kazançlı / zararlı">Kapanan</th></tr></thead>
      <tbody>${satirlar}</tbody></table></div>
    ${detay}
    <p class="not"><b>İçeriden alım:</b> şirketin yönetim kurulu üyesi, genel müdürü ya da büyük ortağı kendi parasıyla hisse
      aldığında KAP'a "Pay Alım Satım Bildirimi" gelir. Bir önceki emir saatinden bu yana böyle bir bildirim gelen hisse (takip
      listesinde olmasa da) boş bir yer kadar alınır, 5 işlem günü tutulup satılır; Kedi puanı bu hisseyi sattırmaz, zarar kes
      geçerli. Şirketin kendi hissesini geri alması ("Payların Geri Alınmasına İlişkin Bildirim", örneğin GARAN 3 Kasım 2026)
      sayılmaz.</p>`;
}

function nemaMetni(n, a) {
  if (!a.nakit_faizi || !n) return "";
  if (n.fon) return `Nakit getirisi (${kacis(n.fon.ad)}, TEFAS fiyatından son 30 gün): basit yıllık net %${sayi(n.net * 100, 2)} =
    brüt %${sayi(n.brut * 100, 2)} − stopaj %${sayi(n.stopaj * 100, 1)} (bireysel yatırımcı; stopaj nihai vergi, ayrıca beyanname yok)${
    n.net_bilesik === null || n.net_bilesik === undefined ? "" : `; aynı hızla bir yıl tutulursa bileşik net %${sayi(n.net_bilesik * 100, 1)}
    (yukarıdaki reel getiri kartı bunu kullanır)`}.`;
  if (n.elle) return `Nakit faizi (Midas nema, ayarlardan): net yıllık %${sayi(n.net * 100, 2)}.`;
  return `Nakit faizi (Midas nema tahmini): net yıllık %${sayi(n.net * 100, 2)} = brüt %${sayi(n.brut * 100, 2)}
    (politika faizi %${sayi(n.politika * 100, 2)} − ${sayi(a.nema_brut_fark, 1)} puan) − stopaj ve komisyon %${sayi(a.nema_kesinti * 100, 0)}.`;
}

function rejimMetni(b, a) {
  const rj = b.rejim;
  if (!a.reel_faiz_kurali || !rj) return "";
  const yz = (x) => (x === null || x === undefined ? "–" : yuzdeYaz(x * 100, 1, false));
  const reel = rj.reel === null ? "bilinmiyor" : `${rj.reel > 0 ? "+" : rj.reel < 0 ? "−" : ""}%${sayi(Math.abs(rj.reel) * 100, 1)}`;
  const dayanak = `politika reel faizi ${reel} = politika faizi ${yz(rj.politika)} − ${rj.kaynak ? kacis(rj.kaynak) : "enflasyon"} ${yz(rj.enflasyon)}
    <span class="soluk">(rejim kuralı bunu kullanır; Panel'deki fonlama reel faizi ve Değerleme'deki uzun vade reel faizi ayrı ölçüler)</span>`;
  if (rj.rejim === "faktor") {
    return `<p class="hesap-bilgi hesap-uyari"><b>Faiz rejimi (${kacis(rj.ay)}):</b> ${dayanak}. Faiz enflasyonun altında, nakit eriyor:
      bu ay para XU100'ün en iyi faktör hisselerinde (${rj.hedef.length ? rj.hedef.map(kacis).join(", ") : `piyasa filtresi SAT, bu ay ${nakitYeri(a)}`}).
      Ay içinde dokunulmaz; Kedi sinyalleri ve zarar kes bu ay uygulanmaz.</p>`;
  }
  return `<p class="hesap-bilgi"><b>Faiz rejimi (${kacis(rj.ay)}):</b> ${dayanak}. Faiz enflasyonun üstünde: Kedi kuralları; boş para ${nakitYeri(a)}.
    Reel faiz sıfırın altına inerse hesap ay başında XU100'ün en iyi 5 faktör hissesine geçer.</p>`;
}

function altinMetni(b, a) {
  const al = b.altin;
  if (!al) return "";
  const k = al.ayar, ay = al.bu_ay, s = al.simdi;
  const yz = (x) => (x === null || x === undefined ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}%${sayi(Math.abs(x) * 100, 1)}`);
  const olcu = (o) => `gram altın ${o.ivme_ay || k.ivme_ay} ayda ${yz(o.ivme)} (${nakitAdi(a)} ${yz(o.nema)}), sertifika primi ${yz(o.prim)} (sınır %${sayi(k.prim_sinir * 100, 0)})`;
  return `<p class="hesap-bilgi ${ay.sinyal ? "" : ""}"><b>Altın kolu (hesabın %${sayi(k.pay * 100, 0)} payı, ${kacis(k.kod)}):</b>
    ${kacis(ay.ay)} kararı <b>${ay.sinyal ? "altında kal" : `${nakitYeri(a)} bekle`}</b> (${kacis((ay.neden || "").replace(/(\d)\.(\d)/g, "$1,$2"))}).
    Bugünkü verilerle: ${s.sinyal ? "altın" : nakitAdi(a)} — ${olcu(s)}. Karar her ayın ilk işlem günü 10:15'te verilir.</p>`;
}

function piyasaDurumuCiz(r) {
  const b = r.bekleyen;
  const p = b.piyasa || {};
  const piyasaSatiri = r.ayar.piyasa_filtresi
    ? `<p class="hesap-bilgi ${p.engel ? "hesap-uyari" : ""}"><b>Piyasa filtresi:</b> BIST 100 TradingView günlük sinyali
        ${etiketRozeti(p.etiket)} (${kacis(zamanMetni(p.zaman))}). ${p.engel ? "Piyasa SAT'ta: <b>yeni hisse alınmaz</b>, para faizde bekler."
        : "Piyasa SAT'ta değil: filtreden geçen hisseler alınabilir."} ${nemaMetni(b.nema, r.ayar)}</p>` : "";
  const kurSatiri = r.ayar.nakit_dolar?.acik
    ? `<p class="hesap-bilgi"><b>Kur kuralı:</b> ${kacis(kurKarariMetni(r.dolar_karari))}. Karar her ayın ilk işlem günü verilir:
        geçen ay dolar nakitten fazla kazandırdıysa o ay boştaki nakit dolarda bekler.</p>` : "";
  return `${rejimMetni(b, r.ayar)}${altinMetni(b, r.ayar)}${kurSatiri}${piyasaSatiri}`;
}

function bekleyenCiz(r) {
  const b = r.bekleyen;
  const satirlar = [
    ...b.satis.map((e) => ({ ...e, yon: "SAT", tutar: null })),
    ...b.alis.map((e) => ({ ...e, yon: "AL", tutar: b.hedef })),
  ];
  const p = b.piyasa || {};
  const seans = `<b>${kacis(uzunSeans(b.seans))}</b> seansı için şu anki puanlara göre:`;
  const baslik = `<p class="hesap-emir-satiri">${seans}</p>`;
  // Hepsinin nedeni aynıysa (ör. piyasa filtresi) neden bir kez yazılır, her satırda tekrar edilmez (site raporu, madde 19).
  const nedenler = b.elenen.map((e) => e.engel.join("; "));
  const tekNeden = nedenler.length > 1 && nedenler.every((n) => n === nedenler[0]) ? nedenler[0] : null;
  const elenen = b.elenen.length
    ? `<h3>Puanı AL ama filtreye takılanlar</h3>${tekNeden ? `<p class="soluk kucuk">Hepsinin nedeni aynı: ${kacis(tekNeden)}.</p>` : ""}
        <div class="tablo-kutu"><table class="sik"><thead><tr><th>Hisse</th>
        ${tekNeden ? "" : "<th>Neden alınmıyor</th>"}<th class="sag" title="Günlük ve 4 saatlik karar puanının ortalaması; hesap bu ortalama +50'nin üstündeyken alır">Karar puanı (ortalama)</th><th>Günlük</th><th>4 saatlik</th></tr></thead>
        <tbody>${b.elenen.map((e) => `<tr><td>${hisseLinki(e.kod)}</td>${tekNeden ? "" : `<td class="sarmal">${e.engel.map(kacis).join("; ")}</td>`}
          <td class="sag">${e.puan === null ? "–" : puan100(e.puan)}</td>
          <td>${etiketRozeti(e.gunluk)}</td><td>${etiketRozeti(e.dort_saat)}</td></tr>`).join("")}</tbody></table></div>` : "";
  const engel = (b.bugun_islem_goren.length
    ? `<p class="not">Bugün işlem gördüğü için bu seansta dokunulmayacak: ${b.bugun_islem_goren.map(kacis).join(", ")}.</p>` : "") + elenen;
  if (!satirlar.length) {
    const takilan = b.elenen.length ? ` Puanı AL olan ${b.elenen.length} hisse (${b.elenen.map((e) => kacis(e.kod)).join(", ")}) bu yüzden alınmıyor.` : "";
    const neden = r.pozisyonlar.length >= r.ayar.en_cok_hisse ? `${r.ayar.en_cok_hisse} hisselik yer dolu ve eldekilerde satış sinyali yok.`
      : b.rejim?.rejim === "faktor" ? "bu ay faktör portföyü; ay içinde alım satım yapılmaz."
      : p.engel && r.ayar.piyasa_filtresi ? `BIST 100'ün günlük sinyali ${kacis(p.etiket || "SAT")}, piyasa filtresi yeni hisse alımını durduruyor; para ${nakitYeri(r.ayar)} bekliyor.${takilan}`
      : `puanı güçlü AL olup filtrelerden geçen hisse yok; para ${nakitYeri(r.ayar)} bekliyor.${takilan}`;
    return `<p class="hesap-bilgi hesap-emir-yok">${seans} <b>Emir yok</b>: ${neden}</p>${engel}`;
  }
  return `${baslik}<div class="tablo-kutu"><table class="sik"><thead><tr><th>Hisse</th><th>Emir</th>
      <th>Günlük puan</th><th>4 saatlik puan</th><th class="sag">Ortalama</th>
      <th class="sag" title="Son bilinen fiyat; işlem seans saatindeki ilk fiyattan yapılır">Yaklaşık fiyat</th>
      <th class="sag">Yaklaşık adet / tutar</th>
      <th class="sag" title="Yaklaşık fiyatın %5 altı; kesin seviye alış fiyatına göre, alımdan sonra yazılır">Yaklaşık zarar kes</th>
      <th>Neden</th></tr></thead>
      <tbody>${satirlar.map((e) => `<tr><td>${hisseLinki(e.kod)}</td><td>${etiketRozeti(e.yon)}</td>
        <td>${etiketRozeti(e.gunluk)}</td><td>${etiketRozeti(e.dort_saat)}</td>
        <td class="sag">${e.puan === null || e.puan === undefined ? "–" : sayi(e.puan, 2)}</td>
        <td class="sag">${e.yaklasik_fiyat ? `~${sayi(e.yaklasik_fiyat, 2)}` : "–"}</td>
        <td class="sag">${e.yon === "AL" ? (e.yaklasik_adet ? `~${sayi(e.yaklasik_adet, 0)} adet<br><span class="kucuk soluk">~${TL(e.yaklasik_tutar)}</span>` : "–")
          : `${sayi(e.adet, 0)} adet`}</td>
        <td class="sag">${e.yaklasik_zarar_kes ? `~${sayi(e.yaklasik_zarar_kes, 2)}` : "–"}</td>
        <td class="soluk">${kacis(metinBicimi(e.neden))}</td></tr>`).join("")}</tbody></table></div>
    <p class="not">Yaklaşık değerler son bilinen fiyata göredir; liste de kesin değil (4 saatlik puan seans saatine kadar değişebilir).
      İşlem seans saatindeki ilk fiyattan yapılır; kesin alış fiyatı, adet ve zarar kes seviyesi alımdan sonra belli
      olur. Kâr al emri yok.</p>${engel}`;
}

function kurallarCiz(a) {
  return `<ul class="hesap-kurallar">
      <li><b>Emir saatleri:</b> her işlem günü ${a.seanslar.join(" ve ")}. İşlem, o saatteki ilk fiyattan yapılır.</li>
      <li><b>Karar:</b> emir saatinden önce kesinleşmiş iki Kedi Gözü puanına bakılır. Biri dünkü kapanışın günlük puanı;
        diğeri o saatten önce kapanmış son 4 saatlik puan (10:15'te dünün son mumu, 14:15'te bugünün 13:00'te kapanan mumu).</li>
      <li><b>Al:</b> iki puan da AL ya da GÜÇLÜ AL <b>ve</b> ikisinin ortalaması ${sayi(a.alim_esigi, 1)}'in (GÜÇLÜ AL eşiği)
        üstündeyse. Alınan hisse en az bir gece tutulmak zorunda olduğu için zayıf AL'larda alınmaz, para nakitte bekler. En çok ${a.en_cok_hisse} hisse tutulur; her alım hesap değerinin
        ${a.hisse_payi ? '%' + sayi(a.hisse_payi * 100, 0) + "'si" : 'yaklaşık 1/' + a.en_cok_hisse + "'i"} kadardır (nakit yetmezse kalan nakit kadar); alımdan sonra büyüyen hisseye dokunulmaz. Yer azsa iki puanın ortalaması yüksek olan önce alınır.</li>
      ${a.reel_faiz_kurali ? `<li><b>Faiz rejimi (ayda bir):</b> ayın ilk işlem gününde reel faize bakılır (politika faizi − TCMB'nin
        12 aylık enflasyon beklentisi). Artıysa aşağıdaki Kedi kuralları geçerlidir, boş para ${nakitYeri(a)} bekler. Sıfır ya da eksiyse nakit enflasyon
        karşısında erir: para XU100'de sıralaması en iyi ${a.en_cok_hisse} hisseye eşit dağıtılır, ay boyunca tutulur, ay başında
        yenilenir (piyasa filtresi SAT ise o ay ${nakitYeri(a)}). Önceki sınamada (2022–2026, nakit Midas nema tahminiyle) +%1.068
        (BIST 100 +%340, nema +%214); rejim bu
        dönemde yalnız bir kez değiştiği için kanıt sınırlıdır.</li>` : ""}
      ${a.altin_kolu && a.altin_kolu.acik ? `<li><b>Altın kolu (hesabın %${sayi(a.altin_kolu.pay * 100, 0)} payı):</b> BIST 100'den bağımsız.
        Her ayın ilk işlem günü 10:15'te bakılır: gram altın son ${a.altin_kolu.ivme_ay} ayda ${nakitAdi(a)} getirisinden çok kazandırdıysa <b>ve</b>
        Darphane sertifikası altına göre %${sayi(a.altin_kolu.prim_sinir * 100, 0)}'dan pahalı değilse ${kacis(a.altin_kolu.kod)} tutulur;
        değilse satılır ve bu pay ${nakitYeri(a)} bekler. Kedi kuralları, piyasa filtresi ve zarar kes altına uygulanmaz; hisseler kalan
        %${sayi((1 - a.altin_kolu.pay) * 100, 0)} ile çalışır. Önceki sınamada (2023–2026, nakit Midas nema tahminiyle) +%702 (sertifika al-tut +%474, nema +%200),
        en büyük düşüş −%10; prim filtresi 2025 sonundaki %65'lik prim şişmesinden önce sattırdı.</li>` : ""}
      <li><b>Alım filtreleri</b> (puan AL olsa da şunlar yoksa alınmaz):
        ${a.piyasa_filtresi ? "<b>piyasa</b>: BIST 100'ün dünkü TradingView günlük sinyali SAT ya da GÜÇLÜ SAT ise hiç yeni alım yapılmaz; " : ""}
        ${a.kedi_isabet_esigi !== null ? `<b>Kedi isabeti</b>: Kedi puanı o hissede geçmişte rastgeleden belirgin iyi çalışmış olmalı (z ≥ ${sayi(a.kedi_isabet_esigi, 1)}); ` : ""}
        ${a.dusuk_oynaklik ? "<b>düşük oynaklık</b>: son 60 günde izlenen hisselerin ortancasından az oynamış olmalı." : ""}
        2024–2026 sınamasında bu filtreler Ekim 2026'daki −%7,8'lik kaybı +%3,1'e çevirdi ve en büyük düşüşü −%2,8'e indirdi.</li>
      ${a.nakit_dolar?.acik ? `<li><b>Kur kuralı (15 Kasım 2026):</b> her ayın ilk işlem günü, geçen ay doların TL getirisi
        nakdin (${a.nakit_fonu ? kacis(a.nakit_fonu.kod) + " fonu" : "nema"}) getirisinden fazlaysa o ay hisseye girmeyen nakit dolarda bekler ve
        USD/TRY'nin değişimiyle büyür (kur düşerse azalır); değilse fonda. Hisse kuralları değişmez. 2005–2026 simülasyonunda
        toplam getiriyi artırıp en büyük düşüşü −%34'ten −%28'e indirdi; 2005–2012'de etkisizdi. Dolar faizi hesaba
        katılmaz; ${a.nakit_dolar.alis_maliyeti ? `dolara geçişte %${sayi(a.nakit_dolar.alis_maliyeti * 100, 2)}, dönüşte %${sayi(a.nakit_dolar.satis_maliyeti * 100, 2)} çevirme maliyeti düşülür (23 Aralık 2026'dan beri; simülasyonda yoktu)` : "çevirme maliyeti de katılmaz"}. G1, G2 ve G3'te de aynı kural geçerli.</li>` : ""}
      ${a.nakit_faizi && a.nakit_fonu ? `<li><b>Nakit (${kacis(a.nakit_fonu.ad)}):</b> hisseye girmeyen her tutar
        ${kacis(a.nakit_fonu.kod)} para piyasası fonunda bekler ve fonun TEFAS'ta her gün yayımlanan birim fiyatıyla büyür (tahmin
        değil, gerçek fiyat). Bir emir anında bilinen fiyat önceki günün fiyatıdır. Kazançtan bireysel yatırımcı stopajı düşülür;
        oran payın alındığı döneme göre: Nisan 2024'e kadar %0, Mayıs–Ekim 2024 %7,5, Kasım 2024–Ocak 2025 %10, Şubat–8 Temmuz
        2025 %15, 9 Temmuz 2025'ten beri %17,5. Stopaj nihai vergidir; ayrıca yıllık beyanname yoktur. Kıyastaki nakit çizgisi
        de aynı fondur.</li>` : a.nakit_faizi ? `<li><b>Nakit faizi (Midas nema):</b> hisseye girmeyen her tutar, 50 TL bile olsa, Midas'ın TL
        nemalandırması gibi her gün faiz kazanır. Midas oranı yayımlamadığı için tahmin edilir: brüt = politika faizi −
        ${sayi(a.nema_brut_fark, 1)} puan (Midas, Takasbank gecelik faizini kullanıyor), net = brüt − %${sayi(a.nema_kesinti * 100, 0)}
        stopaj ve komisyon. Uygulamadaki oran farklıysa <code>ayarlar.yaml</code> → <code>hesap.nema_orani</code> yazılır.
        Türkiye'de nakitte beklemek sıfır getiri değildir; asıl kıyas "Midas nema"dır.</li>` : ""}
      <li><b>Sat:</b> emir saatinde (${a.seanslar.join(" ya da ")}) puanlardan biri SAT ya da GÜÇLÜ SAT ise eldeki hissenin tamamı o saatin fiyatından satılır. Hisse o gün alındıysa satış en erken ertesi günün ilk emir saatinde olur. Takip listesinden çıkarılan hisse de aynı kuralla satılır.</li>
      <li><b>Tut:</b> diğer durumlarda eldeki hisse tutulur, yeni alım yapılmaz.</li>
      ${a.zarar_kes ? `<li><b>Gün içi zarar kes:</b> aracı kurumdaki otomatik emir gibi; alımın ertesi gününden itibaren fiyat
        alış fiyatının %${sayi(a.zarar_kes * 100, 0)} altına inerse emir saatini beklemeden o seviyeden satılır (sabah seviyenin
        altında açılırsa açılıştan). Kâr al emri yok: sınamada kazanan hisseleri erken sattırdı.</li>` : ""}
      <li><b>Nakit:</b> paranın tamamı hisseye yatırılmak zorunda değil. Güçlü aday yoksa para nakitte bekler. Yeni hisse
        almak için eldeki hisse hiçbir zaman satılmaz; satış yalnızca o hissenin SAT sinyaliyle olur. Yer ya da nakit yetmezse
        alım yapılmaz.</li>
      <li><b>Neden ana panelden farklı:</b> ana paneldeki AL/SAT her mumda anında değişir; bu hesap yalnızca emir saatlerinde
        işlem yapabilir. Bu yüzden yalnızca güçlü AL'da alır ve her işlemde sinyalin belli olduğu andaki fiyatı da saklar.
        Aradaki fark "bekleme farkı" sütununda görünür: anında işlem yapılamamasının kazandırdığı ya da kaybettirdiği tutar.</li>
      <li><b>Bir hissede günde en çok bir işlem:</b> o gün alınan hisse en erken ertesi gün satılır; satılan hisse o gün geri alınmaz.</li>
      <li><b>Masraf:</b> ${a.komisyon ? `her alış ve satışta binde ${sayi(a.komisyon * 1000, 1)} komisyon düşülür` : "komisyon yok (aracı kurum hisse işleminde komisyon almıyor)"}. Adetler tam sayıdır.</li>
      <li><b>Kıyas:</b> hesabın ilk emir saatinde ${TL(a.nakit)} ile temettü dahil BIST 100 ya da BIST 30 getiri endeksi
        (XU100_CFNNTLTL, XU030_CFNNTLTL) alınıp hiç satılmasaydı, ya da para hiç hisseye girmeden nakitte (para piyasası fonunda)
        bekleseydi. Hesap temettüyü aldığı için kıyas da temettü dahildir. Hesap o gün hiç hisse almasa da kıyas o andan
        başlar.</li>
      <li>Bilgisayar kapalıyken kaçan seanslar açılınca işlenir. Yalnızca o saatte bilinen puanlar ve o saatin fiyatı kullanılır;
        sonuç o saatte işlenseydi alınacak sonuçla aynıdır. Yapılmış işlemler sonradan değişmez.</li>
    </ul>
    <p class="not">Gerçek alım satım değildir; yatırım tavsiyesi değildir. Kurallar <code>ayarlar.yaml</code> → <code>hesap</code>
      bölümündedir. Başlangıç tarihi ya da nakit değiştirilirse hesap sıfırlanıp yeniden başlar.</p>`;
}

// Ay ay ana hesap, gölge hesaplar ve nakit fonu (motorlar/hesap.aylik_tablo). 3 Aralık 2026, kullanıcının isteği: t değeri,
// güven aralığı, "ilk resmi bakış" kartı ve aynı paylarla kıyas kaldırıldı; G1, G2, G3 eklendi.
const AY_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const ayAdi = (ay) => `${AY_UZUN[Number(ay.slice(5, 7)) - 1]} ${ay.slice(0, 4)}`;

// Fark sütunu en iyi gölge hesapla (kullanıcının kararı, 3 Aralık 2026: G1 − fon; önce Kedi Gözü − fon idi).
const FARK_HESABI = "G1";

// Tabloda önce son 6 ay görünür; "Ayrıntılar" düğmesi bütün ayları açar (kullanıcının isteği, 9 Aralık 2026).
const AYLIK_EN_COK = 6;
let aylikHepsi = false;

function aylikTabloCiz(r) {
  const tum = r.aylik || [];
  const fazla = tum.length > AYLIK_EN_COK;
  const aylar = fazla && !aylikHepsi ? tum.slice(-AYLIK_EN_COK) : tum;
  if (!aylar.length) return '<p class="soluk">Aylık tablo ilk işlem gününden sonra çıkar.</p>';
  const golgeler = (r.golgeler || []).map((g) => g.ad);
  const getiri = (x) => (x === null || x === undefined ? '<span class="soluk">–</span>' : `<span class="${yonSinifi(x)}">${yuzde(x, 2)}</span>`);
  const fon = kacis(nakitAdi(r.ayar));
  const farkVar = golgeler.includes(FARK_HESABI);
  const fark = (m) => {
    const g = (m.golgeler || {})[FARK_HESABI];
    if (g === null || g === undefined || m.fon === null || m.fon === undefined) return "–";
    const f = g - m.fon;
    return `<b class="${yonSinifi(Math.round(f * 10000))}">${isaretli(f * 100, 2)} puan</b>`;
  };
  // Telefonda en çok bakılan karşılaştırma (Kedi Gözü, fon, fark) ilk ekranda (site raporu, madde 13).
  // Sütunlar: [başlık, hücre]. Masaüstünde Kedi Gözü, G1–G4, fon, fark; telefonda Kedi Gözü, fon, fark, G1–G4.
  const kedi = [`<th class="sag"><span class="golge-ad" style="--renk:${HESAP_RENK}">Kedi Gözü</span></th>`, (m) => `<td class="sag">${getiri(m.hesap)}</td>`];
  const golgeSutunlari = golgeler.map((ad) => [`<th class="sag" title="${kacis(golgeAdi(ad))}"><span class="golge-ad" style="--renk:${GOLGE_RENK[ad] || "#a78bfa"}">${kacis(ad)}</span>${GOLGE_ETIKET[ad] ? `<br><span class="golge-etiket">${kacis(GOLGE_ETIKET[ad])}</span>` : ""}</th>`,
    (m) => `<td class="sag">${getiri((m.golgeler || {})[ad])}</td>`]);
  const fonSutunu = [`<th class="sag">${fon}</th>`, (m) => `<td class="sag">${m.fon === null || m.fon === undefined ? "–" : yuzde(m.fon, 2)}</td>`];
  const farkSutunu = farkVar ? [[`<th class="sag" title="${kacis(golgeAdi(FARK_HESABI))} getirisi eksi ${fon} getirisi">${FARK_HESABI} − fon</th>`, (m) => `<td class="sag">${fark(m)}</td>`]] : [];
  const sutunlar = DAR_EKRAN.matches ? [kedi, fonSutunu, ...farkSutunu, ...golgeSutunlari] : [kedi, ...golgeSutunlari, fonSutunu, ...farkSutunu];
  return `<div class="tablo-kutu"><table class="sik aylik-tablo"><thead><tr><th>Ay</th>${sutunlar.map((s) => s[0]).join("")}</tr></thead><tbody>
      ${aylar.map((m) => `<tr><td>${ayAdi(m.ay)}</td>${sutunlar.map((s) => s[1](m)).join("")}</tr>`).join("")}
    </tbody></table></div>
    ${fazla ? `<p><button type="button" class="aylik-ayrinti" aria-expanded="${aylikHepsi}">${aylikHepsi
      ? `Yalnız son ${AYLIK_EN_COK} ay` : `Ayrıntılar: bütün aylar (${tum.length} ay)`}</button></p>` : ""}
    <p class="not">Canlı kayıt ${tarihMetni(r.ayar.baslangic_tarihi)} tarihinden beri; hesaplar aynı gün 100.000 TL ile açıldı${(r.golgeler || []).filter(gecBasladi).map((g) => ` (${kacis(g.ad)} ${tarihMetni(g.baslangic_tarihi)} günü; ilk ayı kısmi)`).join("")}. Ayın getirisi:
      ayın son kapanışındaki değer / önceki ayın son kapanışındaki değer; içinde bulunulan ay bugüne kadar. Komisyon ve vergi
      hesaptaki gibidir.${farkVar ? ` Fark sütunu ${kacis(golgeAdi(FARK_HESABI))} ile: ${kacis(FARK_HESABI)}, 3 yıllık sınamada ve canlı kaydın ilk
      ayında en iyi göründüğü için seçildi; kayıt kısa olduğundan sıralama değişebilir.` : ""}${fazla
      ? ` Önce son ${AYLIK_EN_COK} ay görünür; bütün aylar için "Ayrıntılar".` : ""}</p>`;
}

// Hesapların çalışma özeti ve sınama sonuçları (Kurallar'ın üstünde). Sınama: bugünkü motor ve ayarlarla (hisse başına
// %20, komisyonsuz (aracı kurum komisyon almıyor; ayarlar.yaml → hesap.komisyon), temettü dahil), her hesap Kasım 2023'te 100.000 TL ile; 3 Kasım 2026'da yapıldı. Takvim yılı 2023
// sınanamıyor: 4 saatlik Kedi puanı Aralık 2023'te başlıyor.
const HESAP_OZET = [
  { ad: "Kedi Gözü", renk: HESAP_RENK, fark: "Ana hesap",
    ozet: "Günlük ve 4 saatlik Kedi puanı birlikte güçlü AL verince hisse alınır (her biri hesabın %20'si, en çok 5 hisse); "
      + "puan SAT'a dönünce ya da fiyat alıştan %5 düşünce satılır. BIST 100 SAT'tayken yeni hisse alınmaz; oynaklığı yüksek "
      + "ya da Kedi'nin geçmişte isabetsiz olduğu hisseler alınmaz (isabet filtresi). Boş para ZBJ para piyasası fonunda büyür; "
      + "geçen ay dolar fondan fazla kazandırdıysa o ay dolarda bekler (kur kuralı). Bir payı altın kuralıyla yönetilir." },
  { ad: "G1", fark: "Ana kural + yönetici alımı",
    ozet: "Ana hesabın aynısı; ek olarak KAP'ta yönetim kurulu üyesi, genel müdür ya da büyük ortak kendi parasıyla hisse "
      + "aldığını bildirirse o hisse (BIST 100'deyse) boş bir yer kadar alınır, 5 işlem günü tutulup satılır." },
  { ad: "G2", fark: "Değer/kârlılık ve genişlik süzgeci, zarar kes yok",
    ozet: "Ana hesabın aynısı, ama isabet filtresi yerine her ay başında Ziraat Yatırım çarpanlarıyla şirketin ucuzluğu "
      + "(PD/DD, F/K) ve kârlılığı (özkaynak kârlılığı) hem BIST 100'e hem kendi sektörüne göre sıralanır; alt yarıda kalan "
      + "hisse o ay alınmaz. %5 zarar kes yok: bu hisselerdeki düşüşler sınamada çoğunlukla geri döndü. 24 Aralık 2026'dan beri "
      + "piyasaya BIST 100'ün sinyaliyle değil hisselerin genel hâliyle bakar: BIST 100 hisselerinin yarısından azı kendi 22 "
      + "günlük ortalamasının üstündeyse yeni hisse almaz, eldekileri de satıp nakitte bekler. 2005–2026 sınamasında bu ek "
      + "ayda 0,87 puan kazandırdı ve en büyük düşüşü %46'dan %21'e indirdi; yabancı borsalarda ise yalnız düşüşler küçüldü." },
  { ad: "G3", fark: "Senin seçimin + sistemin zamanlaması",
    ozet: "Hisseleri sen seçersin: takip listendeki her BIST 100 hissesi alınabilir; isabet ve oynaklık süzgeçleri kapalı. "
      + "Ne zaman alınıp satılacağına sistem karar verir: piyasa filtresi, Kedi puanının AL/SAT kuralları ve %5 zarar kes ana "
      + "hesapla aynı. Geçmişte sınanamaz (bugün seçilen liste geçmişin kazananlarını bilir); asıl sınav canlı kayıt." },
  { ad: "G4", fark: "Yalnız halka arzlar",
    ozet: "Her halka arza bir kişi olarak, arz fiyatından ve kişi başına düşen ortalama lotla katılır; seçim yapmaz. Kapanışı "
      + "tavan olmayan ilk günün ertesi günü 10:15'te hepsini satar. Boş para ZBJ fonunda bekler; gereken para talep "
      + "başlamadan bir iş günü önce fondan çıkar, kaçırdığı fon getirisi masraf olarak düşülür. 2020–2026'da 240 arzın %88'i "
      + "kârlıydı ve yedi yılın yedisi de artıydı (100.000 TL'lik hesapta toplam net 146.131 TL). Kazanç kişi başına düşen lotla sınırlıdır, hesap büyüyünce büyümez; "
      + "bazı arzlara yalnız belli aracı kurumlardan girilebilir." },
];
const SINAMA_DONEM = ["Kas 23 – Eki 24", "Kas 24 – Eki 25", "Kas 25 – Eki 26"];
const SINAMA_AYLAR = ["May", "Haz", "Tem", "Ağu", "Eyl", "Eki"];   // 2026
// SINAMA_BAS (scratchpad tum_sim.json'dan üretildi, 5 Kasım 2026; nakit ZBJ fonu, stopaj sonrası)
const SINAMA = [
  {"ad": "Kedi Gözü", "yil": [51.8, 47.2, 46.6], "ay": [1.0, 1.9, 9.1, 2.8, 2.7, 2.4], "uc": 227.6, "dusus": -1.8, "not": "3 yılda fonu 15,6 puan geçti; 2/3 yılda fonu geçti; en büyük düşüş −%1,8."},
  {"ad": "G1", "yil": [60.3, 48.7, 50.6], "ay": [2.5, 2.5, 8.3, 2.8, 2.2, 1.3], "uc": 259.1, "dusus": -2.6, "not": "3 yılda fonu 47,2 puan geçti; 3/3 yılda fonu geçti; en büyük düşüş −%2,6. Ana hesaba göre +31,6 puan. Takip dışı hisselerin sınama fiyatı yaklaşık."},
  {"ad": "G2", "yil": [54.6, 49.3, 48.0], "ay": [1.9, 4.1, 0.9, 5.0, 2.7, 2.4], "uc": 241.4, "dusus": -6.6, "not": "3 yılda fonu 29,5 puan geçti; 2/3 yılda fonu geçti; en büyük düşüş −%6,6. Ana hesaba göre +13,9 puan. Eski kuralla: 24 Aralık 2026'da eklenen genişlik süzgeci bu satırda yok."},
  {"ad": "G3", "yil": [56.8, 55.0, 18.3], "ay": [-10.8, -2.5, 6.1, 2.2, -1.4, 2.2], "uc": 187.4, "dusus": -17.7, "not": "3 yılda fonun 24,5 puan gerisinde; 2/3 yılda fonu geçti; en büyük düşüş −%17,7. Ana hesaba göre −40,1 puan. Takip listesi Ekim 2026'da seçildiği için geçmişin kazananlarını biliyor; sonuç olduğundan iyi görünür. Asıl sınav canlı kayıt."},
  {"ad": "ZBJ fonu", "kiyas": true, "yil": [55.6, 46.5, 36.8], "ay": [2.3, 3.2, 2.8, 2.6, 2.7, 2.4], "uc": 211.9, "dusus": -0.1},
  {"ad": "BIST 100 Getiri al-tut", "kiyas": true, "yil": [20.0, 26.5, -0.3], "ay": [-5.3, 3.5, -4.7, 6.5, -16.5, -9.8], "uc": 51.3, "dusus": -28.6},
];
// BIST 100 satırı temettü dahil getiri endeksiyle (XU100_CFNNTLTL), 3 Aralık 2026 (site raporu, madde 3). Sınamadaki fiyat
// endeksi satırı (+%17,1, +%23,8, −%1,9; 3 yılda +%42,2) aynı dönemin temettü katkısıyla çarpıldı: katkı = getiri endeksinin
// değişimi / fiyat endeksinin değişimi, dönem sonu kapanışlarıyla (yıllar 1,0244, 1,0218, 1,0166; 3 yıl 1,0642). Böylece
// sınamanın başlangıç anı (Kasım 2023'ün ilk emir saati) korunur. En büyük düşüş getiri endeksinin günlük kapanışlarından.
// SINAMA_SON

function golgeFarklariCiz(r) {
  const var_ = new Set(["Kedi Gözü", ...(r.golgeler || []).map((g) => g.ad)]);
  const rozet = (ad) => {
    const renk = ad === "Kedi Gözü" ? HESAP_RENK : GOLGE_RENK[ad];
    return renk ? `<span class="golge-ad" style="--renk:${renk}">${golgeAdiHtml(ad)}</span>` : `<span class="soluk">${kacis(ad)}</span>`;
  };
  const yuzde = (x) => yuzdeYaz(x, 1);
  const nema = SINAMA.find((s) => s.ad === "ZBJ fonu");
  // Renk işarete göre (artı yeşil, eksi kırmızı); aynı dönemde nakit fonunu geçen hesap hücresi kalın ve ▲ işaretli.
  const hucre = (x, n, kiyas) => {
    const renk = x > 0 ? "arti" : x < 0 ? "eksi" : "";
    const gecti = !kiyas && x > n;
    return `<td class="sag ${renk}${kiyas ? " soluk" : ""}"${gecti ? ' title="ZBJ fonunu geçti"' : ""}>${gecti
      ? `<b>▲ ${yuzde(x)}</b>` : yuzde(x)}</td>`;
  };
  const ozet = HESAP_OZET.filter((h) => var_.has(h.ad));
  const satirlar = SINAMA.filter((s) => s.kiyas || var_.has(s.ad));
  // "2/3 yılda fonu geçti" yerine yıllık farkın t değeri (becerisiz bir kural 2/3'ü yaklaşık yarı yarıya geçer)
  const tDegeri = (s) => {
    const d = s.yil.map((x, i) => x - nema.yil[i]);
    const ort = d.reduce((a, b) => a + b, 0) / d.length;
    const ss = Math.sqrt(d.reduce((a, b) => a + (b - ort) ** 2, 0) / (d.length - 1));
    return ss ? ort / (ss / Math.sqrt(d.length)) : null;
  };
  // t değeri her satırda kısa; ne anlama geldiği tablonun altında bir kez yazılır (site raporu, madde 18).
  const tMetni = (t) => `${t < 0 ? "−" : ""}${sayi(Math.abs(t), 2)}`;
  const notMetni = (s) => {
    const t = tDegeri(s);
    return s.not.replace(/;?\s*\d\/3 yılda fonu geçti/, "")
      + (t === null ? "" : ` Fona göre yıllık farkın t değeri ${tMetni(t)}.`);
  };
  const tler = satirlar.filter((s) => s.not).map(tDegeri).filter((t) => t !== null);
  const gecen = tler.filter((t) => Math.abs(t) >= 4.3).length;
  return `<ul class="hesap-ozet">${ozet.map((h) => `<li>${rozet(h.ad)} <b>${kacis(h.fark)}:</b> ${kacis(h.ozet)}</li>`).join("")}</ul>
    <p class="not">Ayrıntılar aşağıda <b>Kurallar</b> bölümünde. G1, G2 ve G3 ana hesabın kurallarını yukarıdaki farklarla
      kullanır; G4 ayrı çalışır, yalnız halka arzlara katılır. Canlı hesapların hepsi 31 Ekim 2026'da 100.000 TL ile başlar.</p>
    <p class="hesap-bilgi hesap-uyari"><b>Bütün satırlar için uyarı:</b> sınama, Ekim 2026'da seçilmiş takip listesiyle yapıldı
      (yalnız G3 değil, ana hesap, G1 ve G2 de). Liste geçmişin kazananlarını bildiği için bütün sonuçlar olduğundan iyi görünür.
      Bu tabloya gelene kadar <b>100'ü aşkın kural ve çeşit</b> denendi (16 Kasım'a kadar 90'ı aşkın, sonra en az 10 sınama daha);
      çok deneme yapıldığında en iyi görünen sonuç şansla da çıkabilir. Asıl sınav canlı kayıt (yukarıdaki aylık tablo).</p>
    <div class="tablo-kutu"><table class="sik golge-tablo golge-fark sinama-tablo"><thead>
      <tr><th rowspan="2">Hesap</th><th class="orta" colspan="3">Yıl yıl (Kasım – Ekim)</th>
        <th class="orta ay-bas" colspan="6">Son 6 ay (2026)</th><th class="sag ay-bas" rowspan="2" title="Parantez içi: 3 yılda en büyük düşüş">3 yılın kazancı</th></tr>
      <tr>${SINAMA_DONEM.map((d) => `<th class="sag">${d}</th>`).join("")}${SINAMA_AYLAR.map((a, i) =>
        `<th class="sag${i ? "" : " ay-bas"}">${a}</th>`).join("")}</tr></thead><tbody>
      ${satirlar.map((s) => `<tr${s.kiyas ? ' class="soluk"' : ""}><td>${rozet(s.ad)}</td>
        ${s.yil.map((x, i) => hucre(x, nema.yil[i], s.kiyas)).join("")}
        ${s.ay.map((x, i) => hucre(x, nema.ay[i], s.kiyas).replace("<td class=\"", `<td class="${i ? "" : "ay-bas "}`)).join("")}
        ${hucre(s.uc, nema.uc, s.kiyas).replace('<td class="', '<td class="ay-bas ').replace("</td>",
          `${s.dusus ? `<br><span class="soluk kucuk" title="3 yılda en büyük düşüş">(${yuzde(s.dusus)})</span>` : ""}</td>`)}</tr>`).join("")}
    </tbody></table></div>
    <ul class="sinama-not">${satirlar.filter((s) => s.not).map((s) => `<li>${rozet(s.ad)} ${kacis(notMetni(s))}</li>`).join("")}</ul>
    ${tler.length ? `<p class="not"><b>t değeri:</b> fona göre yıllık farkın ortalaması bölü standart hatası. Yalnız 3 yıl olduğu için
      farkın şanstan ayrılması (%95 güvenle) için t'nin 4,3'ü geçmesi gerekir; ${gecen ? `${gecen} satır geçiyor` : "hiçbir satır geçmiyor, farklar şanstan ayırt edilemiyor"}.</p>` : ""}
    <p class="not">Sınama: bugünkü kurallarla (hisse başına %20, komisyonsuz, temettü dahil), her hesap Kasım 2023'te
      100.000 TL ile. Yeşil artı, kırmızı eksi getiri; <b>▲ kalın</b>: aynı dönemde ZBJ fonunu geçti. Nakit ZBJ fonunda, stopaj sonrası.
      BIST 100 satırı temettü dahil getiri endeksi (XU100_CFNNTLTL). 2023 takvim yılı sınanamıyor, çünkü
      4 saatlik Kedi puanı Aralık 2023'te başlıyor. Bu yıllar kural seçerken çok kez kullanıldı; asıl sınav canlı kayıt.</p>`;
}

// Gölge hesap "Son işlemler": çarpıyla listeden kaldır (hesap defterinde kalır)
document.addEventListener("click", async (olay) => {
  const d = olay.target.closest(".islem-gizle");
  if (!d) return;
  d.disabled = true;
  try {
    const y = await fetch(`/api/hesap/islem_gizle/${d.dataset.islem}`, { method: "POST" });
    if (!y.ok) throw new Error(await y.text());
    d.closest("tr").remove();
  } catch (e) {
    d.disabled = false;
    alert("İşlem listeden kaldırılamadı: " + e.message);
  }
});

// Bir bölüm çizilemezse ötekiler yine çizilir; neden, o bölümün kutusunda yazar.
function bolumCiz(kutuId, ciz) {
  try {
    ciz();
  } catch (e) {
    console.error(e);
    const kutu = kutuId && document.getElementById(kutuId), bolum = kutu?.closest("section");
    if (bolum) bolum.hidden = false;
    if (kutu) kutu.innerHTML = `<p class="eksi">Bu bölüm çizilemedi: ${kacis(e.message)}</p>`;
  }
}

async function yukle() {
  let r;
  try {
    r = await getir("/api/hesap");
  } catch (e) {
    document.getElementById("ozet").innerHTML = `<p class="eksi">Alınamadı: ${kacis(e.message)}</p>`;
    return;
  }
  bolumCiz("ozet", () => { document.getElementById("ozet").innerHTML = ozetCiz(r); });
  bolumCiz(null, () => ozetDugmeleri(r));
  bolumCiz("canli-karne", () => {
    document.getElementById("karne-bolum").hidden = false;
    const karne = document.getElementById("canli-karne");
    karne.innerHTML = aylikTabloCiz(r);
    DAR_EKRAN.addEventListener("change", () => { karne.innerHTML = aylikTabloCiz(r); });
    karne.onclick = (olay) => {
      if (!olay.target.closest(".aylik-ayrinti")) return;
      aylikHepsi = !aylikHepsi;
      karne.innerHTML = aylikTabloCiz(r);
    };
  });
  bolumCiz("buyuk-grafik", () => buyukGrafikCiz(r));
  bolumCiz("bekleyen", () => {
    document.getElementById("emir-bolum").hidden = false;
    document.getElementById("bekleyen").innerHTML = bekleyenCiz(r);
  });
  if ((r.golgeler || []).length) {
    bolumCiz("golgeler", () => {
      document.getElementById("golge-bolum").hidden = false;
      document.getElementById("golgeler").innerHTML = golgelerCiz(r);
    });
    bolumCiz(null, golgeAraclari);
  }
  bolumCiz("piyasa-durumu", () => { document.getElementById("piyasa-durumu").innerHTML = piyasaDurumuCiz(r); });
  bolumCiz("golge-farklar", () => {
    const farklar = golgeFarklariCiz(r);
    if (!farklar) return;
    document.getElementById("golge-fark-bolum").hidden = false;
    document.getElementById("golge-farklar").innerHTML = farklar;
  });
  bolumCiz("kurallar", () => { document.getElementById("kurallar").innerHTML = kurallarCiz(r.ayar); });
}

yukle();

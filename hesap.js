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

function kutucuk(baslik, deger, alt = "", sinif = "") {
  return `<div class="kart hesap-kutu"><div class="etiket">${baslik}</div><div class="deger ${sinif}">${deger}</div>
    ${alt ? `<div class="alt soluk">${alt}</div>` : ""}</div>`;
}

// Grafik çizgileri, kıyas kutuları ve dağılım çubuğu aynı renkleri kullanır.
const HESAP_RENK = "#34d399";
// Kıyaslar temettü dahil getiri endeksleri (motorlar/hesap.KIYASLAR) ve nakit fonu.
const ENDEKS = "XU100_CFNNTLTL", ENDEKS30 = "XU030_CFNNTLTL";
const KIYAS_RENK = { [ENDEKS]: "#fb923c", [ENDEKS30]: "#facc15", NAKIT: "#60a5fa" };
const DAGILIM_RENK = { hisse: "#34d399", altin: "#f5b83d", dolar: "#2dd4bf", nema: "#60a5fa" };

function renkliKutu(renk, baslik, deger, alt = "", sinif = "") {
  return `<div class="kart hesap-kutu renkli" style="--renk:${renk}"><div class="etiket">${baslik}</div>
    <div class="deger ${sinif}">${deger}</div>${alt ? `<div class="alt soluk">${alt}</div>` : ""}</div>`;
}

// Nakdin durduğu yer: para piyasası fonu tanımlıysa fon (ör. "ZBJ fonu"), değilse Midas nema.
const nakitAdi = (a) => (a && a.nakit_fonu ? `${a.nakit_fonu.kod} fonu` : "nema");
const nakitYeri = (a) => (a && a.nakit_fonu ? `${a.nakit_fonu.kod} fonunda` : "nemada");

function dagilimCiz(r) {
  // Paranın nerede durduğu: hisseler, altın kolu ve nakit (para piyasası fonunda ya da Midas nemasında büyür).
  const altinKodu = r.ayar.altin_kolu?.acik ? r.ayar.altin_kolu.kod : null;
  const altin = r.pozisyonlar.filter((p) => p.kod === altinKodu).reduce((t, p) => t + p.deger, 0);
  const hisse = r.hisse_degeri - altin;
  const toplam = r.toplam || 1;
  const hisseKodlari = r.pozisyonlar.filter((p) => p.kod !== altinKodu).map((p) => p.kod);
  const dolarda = Boolean(r.ayar.nakit_dolar?.acik && r.dolar_karari?.dolar);   // kur kuralı: bu ay nakit dolarda
  const parcalar = [
    { ad: "Hissede", renk: DAGILIM_RENK.hisse, tl: hisse,
      acik: hisseKodlari.length ? `${hisseKodlari.length} hisse (${hisseKodlari.join(", ")})` : "elde hisse yok" },
    ...(altinKodu ? [{ ad: "Altında", renk: DAGILIM_RENK.altin, tl: altin, acik: altin ? "Darphane sertifikası" : `altın kolu ${nakitYeri(r.ayar)} bekliyor` }] : []),
    ...(r.ayar.nakit_dolar?.acik ? [{ ad: "Dolarda", renk: DAGILIM_RENK.dolar, tl: dolarda ? r.nakit : 0,
      acik: `kur kuralı: ${kurKarariMetni(r.dolar_karari)}` }] : []),
    { ad: r.ayar.nakit_fonu ? `${r.ayar.nakit_fonu.kod} fonunda (nakit)` : "Nemada (nakit)", renk: DAGILIM_RENK.nema,
      tl: dolarda ? 0 : r.nakit,
      acik: dolarda ? `kur kuralı gereği bu ay nakit dolarda bekliyor` : `${r.ayar.nakit_fonu ? "fon getirisi" : "faiz geliri"} ${TL(r.faiz_toplam)}` },
  ];
  return `<div class="kart hesap-dagilim">
      <div class="ust-satir"><b>Paranın dağılımı</b><span class="soluk kucuk">toplam ${TL(r.toplam)}</span></div>
      <div class="dagilim-cubuk">${parcalar.filter((p) => p.tl > 0)
        .map((p) => `<span style="width:${(p.tl / toplam) * 100}%;background:${p.renk}" title="${kacis(p.ad)}"></span>`).join("")}</div>
      <div class="dagilim-satirlari">${parcalar.map((p) => `<div class="dagilim-satir"><i style="background:${p.renk}"></i>
        <span>${kacis(p.ad)} <span class="acik">· ${kacis(p.acik)}</span></span>
        <span class="yuzde">%${sayi((p.tl / toplam) * 100, 1)}</span><span class="tl">${TL(p.tl)}</span></div>`).join("")}</div>
    </div>`;
}

function ozetCiz(r) {
  const a = r.ayar;
  const kar = r.toplam - a.nakit;
  const islemYok = !r.islemler.length;
  const kiyasKutusu = (kod, farkAdi = "Kedi Gözü farkı", ipucu = "") => {
    const k = r.kiyaslar[kod];
    if (!k) return "";
    const fark = k.getiri === null ? null : r.getiri - k.getiri;
    return renkliKutu(KIYAS_RENK[kod], `<span title="${kacis(ipucu)}">${kacis(k.ad)} aynı dönemde</span>`, yuzdeMetni(k.getiri),
      fark === null ? "İlk emir saatinden sonra hesaplanır"
        : `${farkAdi}: <b class="${yonSinifi(yuvarla(fark * 100, 2))}">${isaretli(fark * 100, 2)} puan</b>`, yonSinifi(k.getiri));
  };
  const rn = r.reel_nakit;
  // Bileşik yıllık (bir yıl tutulursa) net getiri; sayfanın altındaki "basit yıllık" orandan ayrı adla (site raporu, madde 1-2).
  const reelKutu = rn ? renkliKutu("#2dd4bf", '<span title="Hisse–fon kararının asıl karşılaştırması: fonda bir yıl beklemenin vergi ve enflasyon sonrası getirisi">Nakdin reel getirisi (vergi sonrası)</span>',
    yuzde(rn.reel, 1), `${kacis(nakitAdi(a))} son 30 günün hızıyla bir yıl tutulursa bileşik net ${yuzde(rn.net, 1).replace("+", "")} (stopaj %${sayi((rn.stopaj || 0) * 100, 1)} sonrası)
      − 12 ay enflasyon beklentisi %${sayi(rn.enflasyon * 100, 1)}. Bugünkü faiz sürerse; faiz indirilirse daha düşük.`, yonSinifi(rn.reel)) : "";
  return `${islemYok ? `<p class="hesap-bilgi">Hesap <b>${seansMetni(a.baslangic_tarihi, "").trim()}</b> tarihinde
      <b>${TL(a.nakit)}</b> nakitle açıldı. ${r.son_seans ? `Henüz hisse alınmadı (koşullar oluşmadı, para ${nakitYeri(a)}); sıradaki emir saati`
        : "İlk emirler"} <b>${kacis(uzunSeans(r.bekleyen.seans))}</b>${r.son_seans ? "." : " seansında verilecek."}</p>` : ""}
    <div class="hesap-ust">
      <div class="kart hesap-ana">
        <div class="etiket">Kedi Gözü hesabının değeri</div>
        <div class="buyuk" aria-live="polite" aria-atomic="true">${TL(r.toplam)}</div>
        <span class="kar ${yonSinifi(kar)}">${isaretli(kar)} TL <span>${yuzdeMetni(r.getiri)}</span></span>
        <div class="alt soluk">Başlangıç ${TL(a.nakit)} · ${seansMetni(a.baslangic_tarihi, "").trim()}</div>
      </div>
      ${dagilimCiz(r)}
    </div>
    ${hesaplarSeridi(r)}
    <div class="hesap-ozet">
      ${kiyasKutusu("NAKIT")}
      ${kiyasKutusu(ENDEKS, "Kedi Gözü farkı", "Temettü dahil BIST 100 getiri endeksi (XU100_CFNNTLTL), ilk emir saatinde alınıp tutulsaydı")}
      ${kiyasKutusu(ENDEKS30, "Kedi Gözü farkı", "Temettü dahil BIST 30 getiri endeksi (XU030_CFNNTLTL)")}
      ${reelKutu}
      ${renkliKutu("#a78bfa", "Kapanan işlemler", `${r.kazanan + r.kaybeden}`,
        r.kazanan + r.kaybeden ? `${r.kazanan} kazançlı · ${r.kaybeden} zararlı` : "Henüz satış yok")}
      ${renkliKutu("#f472b6", "Bekleme farkı", islemYok ? "–" : `${isaretli(r.bekleme_toplam)} TL`,
        "Sinyal anında değil emir saatinde işlem yapmanın etkisi", islemYok ? "" : yonSinifi(r.bekleme_toplam))}
    </div>`;
}
let grafik = null;
function grafikCiz(r) {
  const egri = r.egri;
  const kutu = document.getElementById("grafik-kutu");
  kutu.hidden = false;
  const alan = document.getElementById("hesap-grafik");
  if (!egri.length) {
    alan.hidden = true;
    document.getElementById("grafik-lejant").innerHTML = `<p class="soluk">Grafik ilk emir saatinden sonra çizilir
      (${kacis(uzunSeans(r.bekleyen.seans))}). Kedi Gözü hesabı, nakit kıyası, BIST 100 ve BIST 30 aynı andan başlar.</p>`;
    return;
  }
  alan.hidden = false;
  const LW = LightweightCharts;
  if (!grafik) {
    grafik = LW.createChart(document.getElementById("hesap-grafik"), {
      autoSize: true,
      layout: { background: { type: "solid", color: "#111a2c" }, textColor: "#a3b0c8", fontFamily: "Inter, Segoe UI, sans-serif" },
      grid: { vertLines: { color: "#162038" }, horzLines: { color: "#162038" } },
      // Pencere ya da panel boyu değişince görünen tarih aralığı korunur (yoksa kısa geçmişte çizgiler bir kenara sıkışır).
      rightPriceScale: { borderColor: "#24314d" }, timeScale: { borderColor: "#24314d", lockVisibleTimeRangeOnResize: true },
      localization: { locale: "tr-TR", priceFormatter: (x) => `${sayi(x, 0)} TL` },
      ...GRAFIK_TEKERLEK,
    });
    ctrlTekerlek(grafik, document.getElementById("hesap-grafik"));
  }
  // Bütün çizgiler hesabın açıldığı günde başlangıç parasından başlar (ilk gün tek nokta kalmasın).
  const bas = r.ayar.baslangic_tarihi < egri[0].tarih ? [{ time: r.ayar.baslangic_tarihi, value: r.ayar.nakit }] : [];
  // Görünen her çizginin son değeri sağ eksende kendi renginde, kısa adıyla (doğrudan etiket; lejanta bakmak gerekmez)
  const sade = { priceLineVisible: false, lastValueVisible: true };
  // Önce kıyaslar ve gölgeler, en son (en üstte) Kedi Gözü. Lejanttaki her düğme kendi çizgisini açıp kapatır.
  const cizgiler = [];   // {anahtar, ad, renk, seri, son}
  const ekle = (anahtar, ad, kisa, renk, secenek, veri, grup = anahtar) => {
    const seri = grafik.addSeries(LW.LineSeries, { color: renk, title: kisa, ...secenek });
    seri.setData([...bas, ...veri]);
    cizgiler.push({ anahtar, ad, renk, seri, grup, son: veri.length ? veri[veri.length - 1].value : null });
    return seri;
  };
  const KISA = { NAKIT: "Fon", [ENDEKS]: "BIST 100 G", [ENDEKS30]: "BIST 30 G" };
  for (const [kod, k] of Object.entries(r.kiyaslar)) {
    const veri = egri.filter((e) => e.kiyas[kod] !== null && e.kiyas[kod] !== undefined).map((e) => ({ time: e.tarih, value: e.kiyas[kod] }));
    if (!veri.length) continue;
    const nakit = kod === "NAKIT";
    ekle(kod, nakit ? `${k.ad} (hiç hisse almadan)` : `${k.ad} al-tut (temettü dahil)`, KISA[kod] || k.ad,
      KIYAS_RENK[kod] || "#94a3b8", { ...sade, lineWidth: 2, lineStyle: nakit ? LW.LineStyle.Dotted : LW.LineStyle.Dashed }, veri);
  }
  for (const g of r.golgeler || []) {
    if (!g.egri.length) continue;
    ekle(g.ad, GOLGE_ETIKET[g.ad] ? golgeAdi(g.ad) : `${g.ad}${g.aciklama ? ` (${g.aciklama})` : " gölge hesap"}`, g.ad,
      GOLGE_RENK[g.ad] || "#a78bfa", { ...sade, lineWidth: 2, lineStyle: LW.LineStyle.LargeDashed },
      g.egri.map((e) => ({ time: e.tarih, value: e.deger })), "GOLGE");
  }
  const hesapSeri = ekle("HESAP", "Kedi Gözü hesabı", "Kedi Gözü", HESAP_RENK, { lineWidth: 3, priceLineVisible: false, lastValueVisible: true },
    egri.map((e) => ({ time: e.tarih, value: e.deger })));
  hesapSeri.createPriceLine({ price: r.ayar.nakit, color: "#33446a", lineWidth: 1, lineStyle: LW.LineStyle.Dotted, axisLabelVisible: false, title: "" });
  cizgiler.unshift(cizgiler.pop());   // lejantta Kedi Gözü başta
  // Varsayılan görünüm sade: Kedi Gözü, fon ve BIST 100 Getiri. Gölge hesaplar tek düğmeyle açılır.
  const gizli = gizliCizgiler();
  const gorunur = (c) => !gizli.has(c.grup);
  for (const c of cizgiler) c.seri.applyOptions({ visible: gorunur(c) });
  const gruplar = [];
  for (const c of cizgiler) {
    if (c.grup === "GOLGE") {
      const g = gruplar.find((x) => x.grup === "GOLGE");
      if (g) { g.renkler.push(c.renk); continue; }
      gruplar.push({ grup: "GOLGE", ad: `Gölge hesaplar (${(r.golgeler || []).filter((x) => x.egri.length).length})`, renkler: [c.renk], son: null });
    } else gruplar.push({ grup: c.grup, ad: c.ad, renkler: [c.renk], son: c.son });
  }
  const lejant = document.getElementById("grafik-lejant");
  lejant.innerHTML = gruplar.map((g) => `<button type="button" class="cizgi-dugme${gizli.has(g.grup) ? " kapali" : ""}"
      data-grup="${kacis(g.grup)}" aria-pressed="${!gizli.has(g.grup)}" title="Grafikte göster / gizle">
      ${g.renkler.map((rk) => `<i style="background:${rk}"></i>`).join("")}${kacis(g.ad)}${g.son !== null ? ` <b>${TL(g.son)}</b>` : ""}</button>`).join("");
  lejant.onclick = (e) => {
    const d = e.target.closest(".cizgi-dugme");
    if (!d) return;
    const acik = d.classList.toggle("kapali") === false;
    d.setAttribute("aria-pressed", String(acik));
    for (const c of cizgiler.filter((x) => x.grup === d.dataset.grup)) c.seri.applyOptions({ visible: acik });
    if (acik) gizli.delete(d.dataset.grup); else gizli.add(d.dataset.grup);
    try { localStorage.setItem(GIZLI_ANAHTAR, JSON.stringify([...gizli])); } catch (_) { /* tarayıcı saklamaya izin vermiyor */ }
  };
  grafik.timeScale().fitContent();
}

// Gizli çizgiler tarayıcıda saklanır. Yeni anahtar (v2): varsayılan görünümde gölge hesaplar ve BIST 30 Getiri kapalı.
const GIZLI_ANAHTAR = "hesap-grafik-gizli-v2";
function gizliCizgiler() {
  try {
    const kayit = localStorage.getItem(GIZLI_ANAHTAR);
    return new Set(kayit === null ? ["GOLGE", ENDEKS30] : JSON.parse(kayit));
  } catch (_) { return new Set(["GOLGE", ENDEKS30]); }
}

// G3 turuncuydu ve BIST 100 kıyasıyla aynı renkti (genel site raporu); artık camgöbeği.
const GOLGE_RENK = { G1: "#a78bfa", G2: "#f472b6", G3: "#22d3ee" };
// Yalnız sitede: gölge hesabın adının yanında parantezle kısa adı (Telegram'da yok; kullanıcının kararı, 15 Kasım 2026)
const GOLGE_ETIKET = { G1: "Yönetici Alımı", G2: "Değer Süzgeci", G3: "Kendi Seçimin" };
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
  const p = [];
  if (g.kedi_isabet_esigi === null) p.push("Kedi isabet filtresi yok");
  if (g.dusuk_oynaklik === false) p.push("oynaklık süzgeci yok");
  if (g.deger_suzgeci?.acik) p.push(`değer/kârlılık süzgeci (${g.deger_suzgeci.kip === "karma" ? "BIST 100'e ve sektörüne göre" : g.deger_suzgeci.kip === "sektor" ? "sektörüne göre" : "BIST 100'e göre"}, alt yarı alınmaz)`);
  if (g.zarar_kes === null) p.push("zarar kes yok");
  if (g.iceriden_alim?.acik) p.push(`içeriden alım (${g.iceriden_alim.tutma_gun} işlem günü tut)`);
  if (g.nakit_dolar?.acik && !ana.nakit_dolar?.acik) p.push(`kur kuralı: ${kurKarariMetni(g.dolar_karari)}`);
  if (g.nakit_dolar && !g.nakit_dolar.acik && ana.nakit_dolar?.acik) p.push("kur kuralı yok (ana hesapta var; nakit hep fonda)");
  return p.join(" + ") || "ek kural yok";
}

// Dört hesabın kısa özeti, sayfanın ilk ekranında (10 Aralık 2026 inceleme raporu, site madde 2). G1'in içeriden alım
// pozisyonları kuralla satılacakları günle (alıştan sonraki 5. işlem gününün ilk emir saati; motorlar/hesap.iceriden_cikis).
// Ayrıntı aşağıda, "Gölge hesaplar" bölümünde; gölge hesabın kutusu oradaki ayrıntıyı açar.
const gunAy = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
function hesaplarSeridi(r) {
  const gl = r.golgeler || [];
  if (!gl.length) return "";
  const fon = r.kiyaslar?.NAKIT?.getiri;
  const fonFarki = (g) => (fon === null || fon === undefined ? ""
    : `fona göre <b class="${yonSinifi(yuvarla((g - fon) * 100, 2))}">${isaretli((g - fon) * 100, 2)} puan</b>`);
  const elde = (poz) => (poz.length
    ? `elde ${poz.map((p) => (p.cikis
      ? `<span title="İçeriden alım: ${kacis(seansMetni(p.cikis.tarih, p.cikis.seans))} seansında kuralla satılır (alıştan sonraki ${p.cikis.tutma_gun}. işlem günü; tatiller tahmin)">${kacis(p.kod)} → ${gunAy(p.cikis.tarih)}</span>`
      : kacis(p.kod))).join(", ")}`
    : "elde hisse yok");
  const hucre = (ad, renk, toplam, getiri, poz, golge) => {
    const etiket = golge ? `a href="#golge-${golge}" data-golge="${golge}"` : "div";
    return `<${etiket} class="hesap-serit-hucre" style="--renk:${renk}">
      <span class="hesap-serit-ad">${ad}</span>
      <span class="hesap-serit-deger">${TL(toplam)} <span class="${yonSinifi(getiri)}">${yuzdeMetni(getiri)}</span></span>
      <span class="soluk kucuk">${[fonFarki(getiri), elde(poz)].filter(Boolean).join(" · ")}</span></${golge ? "a" : "div"}>`;
  };
  return `<div class="hesap-serit" role="group" aria-label="Dört hesabın özeti">
    ${hucre("<b>Kedi Gözü</b>", "var(--vurgu)", r.toplam, r.getiri, r.pozisyonlar)}
    ${gl.map((g) => hucre(`<span class="golge-ad" style="--renk:${GOLGE_RENK[g.ad] || "#a78bfa"}">${golgeAdiHtml(g.ad)}</span>`,
      GOLGE_RENK[g.ad] || "#a78bfa", g.toplam, g.getiri, g.pozisyonlar, g.ad)).join("")}
  </div>`;
}

function golgeBekleyen(g) {
  const b = g.bekleyen;
  const satir = [];
  for (const e of b.satis) satir.push(`<li><span class="rozet sat">SAT</span> ${hisseLinki(e.kod)} <span class="soluk">${kacis(e.neden || "Kedi puanı SAT")}</span></li>`);
  for (const e of b.alis) satir.push(`<li><span class="rozet al">AL</span> ${hisseLinki(e.kod)} <span class="soluk">${kacis(metinBicimi(e.neden || ""))}</span></li>`);
  const ek = [];
  if (b.iceriden) {
    ek.push(b.iceriden.length
      ? `Önceki emir saatinden bu yana içeriden alım bildirimi: ${b.iceriden.map((o) => `<b>${kacis(o.kod)}</b> (${kacis((o.gorev || o.grup).slice(0, 40))})`).join(", ")}.`
      : "Önceki emir saatinden bu yana üst yönetim/ortak pay alımı bildirimi yok.");
  }
  return `<p><b>${kacis(uzunSeans(b.seans))}</b> seansında: ${satir.length ? "" : "emir yok."}</p>
    ${satir.length ? `<ul class="hesap-kurallar">${satir.join("")}</ul>` : ""}
    ${ek.map((x) => `<p class="soluk kucuk">${x}</p>`).join("")}`;
}

function golgelerCiz(r) {
  const gl = r.golgeler || [];
  if (!gl.length) return "";
  const satirlar = gl.map((g) => {
    const fark = g.getiri - r.getiri;
    // Önemli sütunlar önde (genel site raporu, madde 6): değer ve kâr kuraldan önce
    return `<tr><td><span class="golge-ad" style="--renk:${GOLGE_RENK[g.ad] || "#a78bfa"}">${golgeAdiHtml(g.ad)}</span></td>
      <td class="sag">${TL(g.toplam)}</td><td class="sag ${yonSinifi(g.getiri)}">${yuzdeMetni(g.getiri)}</td>
      <td class="sag ${yonSinifi(fark)}">${isaretli(fark * 100, 2)} puan</td>
      <td class="kucuk sarmal" title="${kacis(ekKuralMetni(g, r.ayar))}">${kacis(g.aciklama || ekKuralMetni(g, r.ayar))}</td>
      <td class="sag">${TL(g.nakit)}</td><td>${g.pozisyonlar.map((p) => kacis(p.kod)).join(", ") || "–"}</td>
      <td class="sag">${g.islem_sayisi}</td><td class="sag">${g.kazanan + g.kaybeden ? `${g.kazanan} / ${g.kaybeden}` : "–"}</td></tr>`;
  }).join("");
  // Telefonda gölge hesaplar yalnız bu kartlarla görünür (tablo gizli); özet satırı tablodaki ana sayıları taşır.
  // Masaüstünde sayılar tabloda olduğu için kartın özeti yalnız ayrıntıya götürür (site raporu, madde 17: tekrar yok).
  const detay = gl.map((g) => `<details class="hesap-golge" id="golge-${g.ad}" style="--renk:${GOLGE_RENK[g.ad] || "#a78bfa"}"><summary><span class="golge-ad">${golgeAdiHtml(g.ad)}</span>
      <span class="golge-ozet-kisa soluk">sıradaki emirler, eldeki hisseler ve son işlemler</span>
      <span class="golge-ozet-sayi">${kacis(g.aciklama || "")} · ${TL(g.toplam)} <span class="${yonSinifi(g.getiri)}">(${yuzdeMetni(g.getiri)})</span>
      <span class="soluk kucuk">· ana hesaba göre <span class="${yonSinifi(yuvarla((g.getiri - r.getiri) * 100, 2))}">${isaretli((g.getiri - r.getiri) * 100, 2)} puan</span>
      · elde ${g.pozisyonlar.map((p) => kacis(p.kod)).join(", ") || "hisse yok"}</span></span></summary>
      <h4>Sıradaki emirler</h4>${golgeBekleyen(g)}
      <h4>Eldeki hisseler</h4>${g.pozisyonlar.length ? `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Hisse</th>
        <th class="sag">Adet</th><th>Alış</th><th class="sag">Alış fiyatı</th><th class="sag">Son fiyat</th><th class="sag">Değer</th>
        <th class="sag">Kâr / zarar</th><th class="sag">Zarar kes</th>${g.pozisyonlar.some((p) => p.cikis) ? `<th title="İçeriden alım kuralı: alıştan sonraki ${g.iceriden_alim?.tutma_gun || 5}. işlem gününün ilk emir saatinde satılır (tatiller tahmin)">Kuralla satış</th>` : ""}<th>Neden alındı</th></tr></thead><tbody>
        ${g.pozisyonlar.map((p) => `<tr><td>${hisseLinki(p.kod)}</td><td class="sag">${sayi(p.adet, 0)}</td>
          <td>${seansMetni(p.alis_tarihi, p.alis_seans)}</td><td class="sag">${sayi(p.alis, 2)}</td><td class="sag">${sayi(p.fiyat, 2)}</td>
          <td class="sag">${TL(p.deger)}</td><td class="sag ${yonSinifi(p.getiri)}">${yuzdeMetni(p.getiri)}</td>
          <td class="sag">${p.zarar_kes ? sayi(p.zarar_kes, 2) : "–"}</td>${g.pozisyonlar.some((q) => q.cikis) ? `<td>${p.cikis ? seansMetni(p.cikis.tarih, p.cikis.seans) : "–"}</td>` : ""}<td class="soluk kucuk">${kacis(metinBicimi(p.neden || ""))}</td></tr>`).join("")}
        </tbody></table></div>` : '<p class="soluk">Elde hisse yok; hesabın tamamı nakit.</p>'}
      <h4>Son işlemler</h4>${g.islemler.length ? `<div class="tablo-kutu"><table class="sik"><thead><tr><th>Tarih</th><th>Hisse</th>
        <th>İşlem</th><th class="sag">Adet</th><th class="sag">Fiyat</th><th class="sag">Tutar</th><th>Neden</th><th class="gizle-sutun"></th></tr></thead><tbody>
        ${g.islemler.map((i) => `<tr><td>${seansMetni(i.tarih, i.seans)}</td><td>${hisseLinki(i.kod)}</td><td>${etiketRozeti(i.yon)}</td>
          <td class="sag">${sayi(i.adet, 0)}</td><td class="sag">${sayi(i.fiyat, 2)}</td><td class="sag">${TL(i.tutar)}</td>
          <td class="soluk">${kacis(metinBicimi(i.neden || ""))}</td>
          <td class="gizle-sutun"><button type="button" class="islem-gizle" data-islem="${i.id}" title="Listeden kaldır (hesabın değeri değişmez)" aria-label="Listeden kaldır">×</button></td></tr>`).join("")}</tbody></table></div>
        <p class="soluk kucuk">Son ${g.islemler.length} işlem (en fazla 10). Çarpı yalnızca listeden kaldırır; işlem hesabın
          kayıtlarında kalır, nakit ve kâr/zarar değişmez.${g.gizlenen ? ` ${g.gizlenen} işlem listeden kaldırıldı.` : ""}</p>` : g.gizlenen
          ? `<p class="soluk">Son işlemlerin hepsi listeden kaldırıldı (${g.gizlenen} işlem). Hesabın kayıtlarında duruyorlar; değeri değiştirmezler.</p>`
          : '<p class="soluk">Henüz işlem yok.</p>'}
    </details>`).join("");
  return `<p class="not">Ana hesabın bütün kurallarıyla, aynı gün ve aynı emir saatlerinde yürüyen ayrı sanal hesaplar; yalnızca
      ek kural farklı. Ana hesabı etkilemezler. 3 yıllık sınama sonuçları aşağıda, <b>Hesaplar nasıl çalışır ve sınama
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
        toplam getiriyi artırıp en büyük düşüşü −%34'ten −%28'e indirdi; 2005–2012'de etkisizdi. Dolar faizi ve çevirme
        maliyeti hesaba katılmaz. Gölge hesaplarda (G1–G3) da aynı kural geçerli.</li>` : ""}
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
// Telefonda en çok bakılan karşılaştırma (Kedi Gözü, fon, fark) ilk ekranda: sütun sırası öne alınır (site raporu, madde 13).
const DAR_EKRAN = window.matchMedia("(max-width: 760px)");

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
  // Sütunlar: [başlık, hücre]. Masaüstünde Kedi Gözü, G1–G3, fon, fark; telefonda Kedi Gözü, fon, fark, G1–G3.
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
    <p class="not">Canlı kayıt ${tarihMetni(r.ayar.baslangic_tarihi)} tarihinden beri; bütün hesaplar aynı gün 100.000 TL ile açıldı. Ayın getirisi:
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
  { ad: "G2", fark: "Değer/kârlılık süzgeci, zarar kes yok",
    ozet: "Ana hesabın aynısı, ama isabet filtresi yerine her ay başında Ziraat Yatırım çarpanlarıyla şirketin ucuzluğu "
      + "(PD/DD, F/K) ve kârlılığı (özkaynak kârlılığı) hem BIST 100'e hem kendi sektörüne göre sıralanır; alt yarıda kalan "
      + "hisse o ay alınmaz. %5 zarar kes yok: bu hisselerdeki düşüşler sınamada çoğunlukla geri döndü, hisse Kedi SAT "
      + "verince satılır." },
  { ad: "G3", fark: "Senin seçimin + sistemin zamanlaması",
    ozet: "Hisseleri sen seçersin: takip listendeki her BIST 100 hissesi alınabilir; isabet ve oynaklık süzgeçleri kapalı. "
      + "Ne zaman alınıp satılacağına sistem karar verir: piyasa filtresi, Kedi puanının AL/SAT kuralları ve %5 zarar kes ana "
      + "hesapla aynı. Geçmişte sınanamaz (bugün seçilen liste geçmişin kazananlarını bilir); asıl sınav canlı kayıt." },
];
const SINAMA_DONEM = ["Kas 23 – Eki 24", "Kas 24 – Eki 25", "Kas 25 – Eki 26"];
const SINAMA_AYLAR = ["May", "Haz", "Tem", "Ağu", "Eyl", "Eki"];   // 2026
// SINAMA_BAS (scratchpad tum_sim.json'dan üretildi, 5 Kasım 2026; nakit ZBJ fonu, stopaj sonrası)
const SINAMA = [
  {"ad": "Kedi Gözü", "yil": [51.8, 47.2, 46.6], "ay": [1.0, 1.9, 9.1, 2.8, 2.7, 2.4], "uc": 227.6, "dusus": -1.8, "not": "3 yılda fonu 15,6 puan geçti; 2/3 yılda fonu geçti; en büyük düşüş −%1,8."},
  {"ad": "G1", "yil": [60.3, 48.7, 50.6], "ay": [2.5, 2.5, 8.3, 2.8, 2.2, 1.3], "uc": 259.1, "dusus": -2.6, "not": "3 yılda fonu 47,2 puan geçti; 3/3 yılda fonu geçti; en büyük düşüş −%2,6. Ana hesaba göre +31,6 puan. Takip dışı hisselerin sınama fiyatı yaklaşık."},
  {"ad": "G2", "yil": [54.6, 49.3, 48.0], "ay": [1.9, 4.1, 0.9, 5.0, 2.7, 2.4], "uc": 241.4, "dusus": -6.6, "not": "3 yılda fonu 29,5 puan geçti; 2/3 yılda fonu geçti; en büyük düşüş −%6,6. Ana hesaba göre +13,9 puan."},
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
  const yuzde = (x) => `${x >= 0 ? "+" : "−"}%${Math.abs(x).toFixed(1).replace(".", ",")}`;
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
    <p class="not">Ayrıntılar aşağıda <b>Kurallar</b> bölümünde. Gölge hesaplar ana hesabın bütün kurallarını aynen kullanır;
      yukarıdaki tek fark dışında. Canlı hesapların hepsi 31 Ekim 2026'da 100.000 TL ile açıldı.</p>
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

async function yukle() {
  let r;
  try {
    r = await getir("/api/hesap");
  } catch (e) {
    document.getElementById("ozet").innerHTML = `<p class="eksi">Alınamadı: ${kacis(e.message)}</p>`;
    return;
  }
  document.getElementById("ozet").innerHTML = ozetCiz(r);
  document.getElementById("karne-bolum").hidden = false;
  const karne = document.getElementById("canli-karne");
  karne.innerHTML = aylikTabloCiz(r);
  DAR_EKRAN.onchange = () => { karne.innerHTML = aylikTabloCiz(r); };
  karne.onclick = (olay) => {
    if (!olay.target.closest(".aylik-ayrinti")) return;
    aylikHepsi = !aylikHepsi;
    karne.innerHTML = aylikTabloCiz(r);
  };
  grafikCiz(r);
  document.getElementById("bekleyen").innerHTML = bekleyenCiz(r);
  if ((r.golgeler || []).length) {
    document.getElementById("golge-bolum").hidden = false;
    document.getElementById("golgeler").innerHTML = golgelerCiz(r);
    document.querySelectorAll(".hesap-serit-hucre[data-golge]").forEach((a) => a.addEventListener("click", () => {
      const d = document.getElementById(`golge-${a.dataset.golge}`);
      if (d) d.open = true;
    }));
  }
  document.getElementById("piyasa-durumu").innerHTML = piyasaDurumuCiz(r);
  const farklar = golgeFarklariCiz(r);
  if (farklar) {
    document.getElementById("golge-fark-bolum").hidden = false;
    document.getElementById("golge-farklar").innerHTML = farklar;
  }
  document.getElementById("kurallar").innerHTML = kurallarCiz(r.ayar);
}

yukle();

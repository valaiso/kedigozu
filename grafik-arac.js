// Hisse grafiği: ƒx Göstergeler menüsü (arama, yıldızlı liste), Katmanlar menüsü, TradingView'e benzer lejant ve ekstra
// göstergelerin çizimi. Hesaplar grafik-hesap.js'te. Ekstra göstergeler yalnız görsel bilgidir: karar puanını, sinyalleri
// ve hesap kurallarını değiştirmez. Seçimler bu tarayıcıda saklanır (hisse.js → grafikDepoOku / grafikDepoYaz).

const GH = GrafikHesap;
const GR = { yesil: "#089981", kirmizi: "#f23645", mavi: "#2962ff", turuncu: "#ff6d00", mor: "#7e57c2", sari: "#fbc02d",
  gri: "#787b86", camgobegi: "#26c6da", eflatun: "#ab47bc", pembe: "#e91e63", acikYesil: "#22c55e" };
const sonlu = Number.isFinite;

// --- çizim katmanı (Lightweight Charts series primitive): dolgu, kutu, çizgi ve yazı ------------------------------------
class CizimKatmani {
  constructor(alt = [], ust = []) {
    this.alt = alt;
    this.ust = ust;
    const cizici = (liste) => ({ draw: (hedef) => this._ciz(hedef, liste) });
    this._gorunumler = [
      { zOrder: () => "bottom", renderer: () => cizici(this.alt) },
      { zOrder: () => "top", renderer: () => cizici(this.ust) },
    ];
  }
  attached({ chart, series }) { this._grafik = chart; this._seri = series; }
  detached() { this._grafik = null; this._seri = null; }
  updateAllViews() {}
  paneViews() { return this._gorunumler; }
  _ciz(hedef, liste) {
    if (!this._grafik || !liste.length) return;
    hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      const ts = this._grafik.timeScale();
      const aralik = ts.getVisibleLogicalRange();
      if (!aralik) return;
      const g = {
        x: (i) => ts.logicalToCoordinate(i), y: (f) => this._seri.priceToCoordinate(f),
        genislik: mediaSize.width, yukseklik: mediaSize.height,
        bas: Math.max(0, Math.floor(aralik.from) - 1), son: Math.ceil(aralik.to) + 1,
      };
      for (const f of liste) {
        ctx.save();
        try { f(ctx, g); } finally { ctx.restore(); }
      }
    });
  }
}

function yaziCiz(ctx, metin, x, y, renk, boyut = 10, hiza = "center", taban = "bottom") {
  ctx.font = `${boyut}px Inter, Segoe UI, sans-serif`;
  ctx.fillStyle = renk;
  ctx.textAlign = hiza;
  ctx.textBaseline = taban;
  ctx.fillText(metin, x, y);
}

// İki dizi arasındaki alanı doldurur (Bollinger bandı gibi); eksik değerde dolgu kesilir.
const bantDolgusu = (ust, alt, renk) => (ctx, g) => {
  ctx.fillStyle = renk;
  ctx.beginPath();
  let parca = [];
  const kapat = () => {
    if (parca.length > 1) {
      ctx.moveTo(parca[0][0], parca[0][1]);
      for (const p of parca) ctx.lineTo(p[0], p[1]);
      for (let q = parca.length - 1; q >= 0; q--) ctx.lineTo(parca[q][0], parca[q][2]);
      ctx.closePath();
    }
    parca = [];
  };
  for (let i = g.bas; i <= Math.min(g.son, ust.length - 1); i++) {
    const x = g.x(i), yu = sonlu(ust[i]) ? g.y(ust[i]) : null, ya = sonlu(alt[i]) ? g.y(alt[i]) : null;
    if (x === null || yu === null || ya === null) { kapat(); continue; }
    parca.push([x, yu, ya]);
  }
  kapat();
  ctx.fill();
};

// Yatay bant: iki fiyat düzeyi arası bütün genişlikte (RSI 30–70 gibi)
const yatayBant = (ust, alt, renk) => (ctx, g) => {
  const y1 = g.y(ust), y2 = g.y(alt);
  if (y1 === null || y2 === null) return;
  ctx.fillStyle = renk;
  ctx.fillRect(0, Math.min(y1, y2), g.genislik, Math.abs(y2 - y1));
};

// --- gösterge tanımları ---------------------------------------------------------------------------------------------
// panel: false → fiyat üstüne, true → kendi alt panelinde. degerler(v, i): lejantta gösterilen [değer, renk, basamak].
const GOSTERGE_TANIMLARI = [
  {
    kod: "bb", ad: "Bollinger Bantları", kisa: "BB", param: "20 SMA kapanış 2", ara: "bollinger bands bant",
    aciklama: "20 barlık ortalama ve ± 2 standart sapma bandı (TradingView yerleşik tanımı).",
    hesapla: (m) => GH.bollinger(m),
    kur(c, v) {
      c.katman(mumSerisi, [bantDolgusu(v.ust, v.alt, "rgba(41,98,255,.07)")]);
      c.cizgi(v.orta, GR.mavi);
      c.cizgi(v.ust, GR.kirmizi);
      c.cizgi(v.alt, GR.yesil);
    },
    degerler: (v, i) => [[v.orta[i], GR.mavi], [v.ust[i], GR.kirmizi], [v.alt[i], GR.yesil]],
  },
  {
    kod: "vixfix", ad: "CM_Williams_Vix_Fix", yazar: "ChrisMoody", kisa: "CM_Williams_Vix_Fix", param: "22 20 2 50 0,85", panel: true,
    ara: "williams vix fix dip korku", aciklama: "Larry Williams'ın Vix Fix'i: kapanışın 22 barlık zirvesinden düşüş yüzdesi. Yeşil çubuk olası dip bölgesi (bant ya da 50 barlık uç aşıldı).",
    hesapla: (m) => GH.vixFix(m),
    kur(c, v) { c.histogram(v.wvf, (x, i) => (v.uyari[i] ? GR.acikYesil : "rgba(120,123,134,.75)")); },
    degerler: (v, i) => [[v.wvf[i], v.uyari[i] ? GR.acikYesil : GR.gri]],
  },
  {
    kod: "fisher", ad: "Fisher Transform", kisa: "Fisher", param: "9", panel: true, ara: "fisher ehlers",
    aciklama: "Ehlers'ın Fisher dönüşümü (hl2, 9 bar); turuncu çizgi bir önceki barın değeri (tetik).",
    hesapla: (m) => GH.fisher(m),
    kur(c, v) {
      const s = c.cizgi(v.fisher, GR.mavi, { kapsa: [-1.6, 1.6] });
      c.cizgi(v.tetik, GR.turuncu);
      for (const [f, r] of [[1.5, GR.pembe], [0.75, GR.gri], [0, GR.pembe], [-0.75, GR.gri], [-1.5, GR.pembe]]) c.seviye(s, f, r);
    },
    degerler: (v, i) => [[v.fisher[i], GR.mavi], [v.tetik[i], GR.turuncu]],
  },
  {
    kod: "vwma", ad: "Hacim ağırlıklı hareketli ortalama (VWMA)", kisa: "VWMA", param: "20 kapanış", ara: "vwma volume weighted hacim ortalama",
    aciklama: "Son 20 barın hacimle ağırlıklandırılmış kapanış ortalaması (TradingView yerleşik tanımı).",
    hesapla: (m) => GH.vwma(m),
    kur(c, v) { c.cizgi(v.vwma, GR.camgobegi, { kalinlik: 2 }); },
    degerler: (v, i) => [[v.vwma[i], GR.camgobegi]],
  },
  {
    kod: "kama", ad: "Kaufman Adaptive Moving Average (KAMA)", yazar: "HPotter", kisa: "KAMA", param: "21", ara: "kaufman adaptive kama ortalama",
    aciklama: "Kaufman'ın uyarlanır ortalaması: fiyat kararlı gidince hızlanır, yatayda yavaşlar (21 bar, hızlı 2, yavaş 30).",
    hesapla: (m) => GH.kama(m),
    kur(c, v) { c.cizgi(v.kama, GR.eflatun, { kalinlik: 2 }); },
    degerler: (v, i) => [[v.kama[i], GR.eflatun]],
  },
  {
    kod: "lorentzian", ad: "Machine Learning: Lorentzian Classification (sade sürüm)", yazar: "jdehorty", kisa: "Lorentzian · sade sürüm",
    param: "8 komşu", panel: true, ara: "lorentzian machine learning makine öğrenmesi knn sınıflandırma",
    aciklama: "Sadeleştirilmiş sürüm: bugüne en çok benzeyen geçmiş 8 durumda fiyat 4 bar sonra nereye gitti? Çubuk −8 … +8 oy toplamı; fiyattaki çizgi çekirdek regresyonu. Orijinaldeki yaklaşık komşu araması ve oynaklık, rejim, ADX süzgeçleri yok.",
    hesapla: (m) => GH.lorentzian(m),
    kur(c, v) {
      const s = c.histogram(v.tahmin, (x) => (x > 0 ? `rgba(8,153,129,${0.3 + 0.7 * Math.min(1, x / 8)})` : x < 0 ? `rgba(242,54,69,${0.3 + 0.7 * Math.min(1, -x / 8)})` : GR.gri), { basamak: 0, kapsa: [-8, 8] });
      c.seviye(s, 0, GR.gri, LW.LineStyle.Dotted);
      c.cizgi(v.cekirdek, GR.gri, { pane: 0, kalinlik: 2, renkFn: (x, i) => (i && x >= v.cekirdek[i - 1] ? "#009988" : "#cc3311"), sonDeger: false });
    },
    degerler: (v, i) => [[v.tahmin[i], v.tahmin[i] > 0 ? GR.yesil : v.tahmin[i] < 0 ? GR.kirmizi : GR.gri, 0, true], [v.cekirdek[i], GR.gri]],
  },
  {
    kod: "rsi", ad: "RSI (Göreli güç endeksi)", kisa: "RSI", param: "14 kapanış", panel: true, ara: "rsi relative strength göreli güç",
    aciklama: "14 barlık göreli güç endeksi (RMA ile) ve 14 barlık ortalaması; 70 üstü aşırı alım, 30 altı aşırı satım bölgesi.",
    hesapla: (m) => GH.rsiGosterge(m),
    kur(c, v) {
      const s = c.cizgi(v.rsi, GR.mor, { kapsa: [25, 75] });
      c.cizgi(v.ort, GR.sari);
      c.katman(s, [yatayBant(70, 30, "rgba(126,87,194,.08)")]);
      c.seviye(s, 70, GR.gri);
      c.seviye(s, 50, "rgba(120,123,134,.6)", LW.LineStyle.Dotted);
      c.seviye(s, 30, GR.gri);
    },
    degerler: (v, i) => [[v.rsi[i], GR.mor], [v.ort[i], GR.sari]],
  },
  {
    kod: "smc", ad: "Smart Money Concepts", yazar: "LuxAlgo", kisa: "SMC", param: "50 5", ara: "smart money concepts smc order block bos choch luxalgo arz talep",
    aciklama: "Piyasa yapısı: BOS (yapı kırılımı) ve CHoCH (karakter değişimi) çizgileri, iç yapının silinmemiş son 5 order block'u (mavi talep, kırmızı arz), eşit tepe/dipler ve güçlü/zayıf uçlar. LuxAlgo'nun kavramları burada yeniden yazıldı.",
    hesapla: (m) => GH.smc(m),
    kur(c, v) { c.katman(mumSerisi, [smcBloklari(v)], [smcCizgileri(v)]); },
    degerler: (v) => [[v.trend > 0 ? "ana yapı ↑" : v.trend < 0 ? "ana yapı ↓" : "ana yapı –", v.trend > 0 ? GR.yesil : v.trend < 0 ? GR.kirmizi : GR.gri],
      [v.icTrend > 0 ? "iç yapı ↑" : v.icTrend < 0 ? "iç yapı ↓" : "iç yapı –", v.icTrend > 0 ? GR.yesil : v.icTrend < 0 ? GR.kirmizi : GR.gri]],
  },
  {
    kod: "smie", ad: "SMI Ergodic", kisa: "SMII", param: "5 20 5", panel: true, ara: "smi ergodic tsi",
    aciklama: "SMI Ergodic göstergesi: TSI (5, 20) ve 5 barlık EMA sinyal çizgisi (TradingView yerleşik tanımı).",
    hesapla: (m) => GH.smiErgodic(m),
    kur(c, v) {
      const s = c.cizgi(v.smi, GR.mavi, { basamak: 3 });
      c.cizgi(v.sinyal, GR.turuncu, { basamak: 3 });
      c.seviye(s, 0, "rgba(120,123,134,.6)", LW.LineStyle.Dotted);
    },
    degerler: (v, i) => [[v.smi[i], GR.mavi, 3], [v.sinyal[i], GR.turuncu, 3]],
  },
  {
    kod: "supertrend", ad: "SuperTrend", yazar: "KivancOzbilgic", kisa: "SuperTrend", param: "10 3", ara: "supertrend süpertrend atr",
    aciklama: "ATR(10) × 3 uzaklıkta izleyen çizgi: yeşil yükseliş, kırmızı düşüş; yuvarlak yön dönüşü.",
    hesapla: (m) => GH.supertrend(m),
    kur(c, v) {
      // Tek seri: Lightweight Charts boş noktada çizgiyi kesmez; yön dönen barın parçası saydam çizilir (orijinaldeki kesinti)
      c.katman(mumSerisi, [supertrendDolgusu(v)]);
      const n = v.yon.length;
      const s = c.cizgi(v.cizgi, v.yon[n - 1] === 1 ? GR.yesil : GR.kirmizi, { kalinlik: 2,
        renkFn: (x, i) => (v.donus[i] || (i && !sonlu(v.cizgi[i - 1])) ? "rgba(0,0,0,0)" : v.yon[i] === 1 ? GR.yesil : GR.kirmizi) });
      const zaman = grafikMumlari.map((mm) => mm.time);
      c.isaretler(s, v.donus.flatMap((d, i) => (d ? [{ time: zaman[i], position: "atPriceMiddle", price: v.cizgi[i],
        shape: "circle", size: 0.6, color: d > 0 ? GR.yesil : GR.kirmizi }] : [])));
    },
    degerler: (v, i) => [[v.cizgi[i], v.yon[i] === 1 ? GR.yesil : GR.kirmizi]],
  },
  {
    kod: "wavetrend", ad: "WaveTrend with Crosses", yazar: "LazyBear", kisa: "WT_CROSS_LB", param: "10 21 60 53 −60 −53", panel: true,
    ara: "wavetrend wave trend lazybear wt",
    aciklama: "LazyBear'ın WaveTrend'i: yeşil wt1, kırmızı wt2, mavi alan farkları; noktalar kesişim (yeşil yukarı, kırmızı aşağı).",
    hesapla: (m) => GH.wavetrend(m),
    kur(c, v) {
      c.taban(v.fark, "rgba(41,98,255,.35)");
      const s1 = c.cizgi(v.wt1, GR.yesil, { kapsa: [-65, 65] });
      const s2 = c.cizgi(v.wt2, GR.kirmizi);
      for (const [f, r] of [[60, GR.kirmizi], [53, GR.kirmizi], [0, GR.gri], [-53, GR.yesil], [-60, GR.yesil]]) c.seviye(s1, f, r, f === 0 ? LW.LineStyle.Solid : LW.LineStyle.Dashed);
      const zaman = grafikMumlari.map((mm) => mm.time);
      c.isaretler(s2, v.kesisim.flatMap((k, i) => (k ? [{ time: zaman[i], position: "atPriceMiddle", price: v.wt2[i], shape: "circle", size: 0.6,
        color: k > 0 ? GR.yesil : GR.kirmizi }] : [])));
    },
    degerler: (v, i) => [[v.wt1[i], GR.yesil], [v.wt2[i], GR.kirmizi], [v.fark[i], GR.mavi]],
  },
];
const GOSTERGE = Object.fromEntries(GOSTERGE_TANIMLARI.map((t) => [t.kod, t]));

function supertrendDolgusu(v) {
  return (ctx, g) => {
    for (let i = Math.max(1, g.bas); i <= Math.min(g.son, v.cizgi.length - 1); i++) {
      if (v.yon[i] !== v.yon[i - 1] || !sonlu(v.cizgi[i - 1]) || !sonlu(v.cizgi[i])) continue;
      const x0 = g.x(i - 1), x1 = g.x(i);
      const a0 = g.y(v.orta[i - 1]), a1 = g.y(v.orta[i]), b0 = g.y(v.cizgi[i - 1]), b1 = g.y(v.cizgi[i]);
      if ([x0, x1, a0, a1, b0, b1].includes(null)) continue;
      ctx.fillStyle = v.yon[i] === 1 ? "rgba(8,153,129,.10)" : "rgba(242,54,69,.10)";
      ctx.beginPath();
      ctx.moveTo(x0, a0); ctx.lineTo(x1, a1); ctx.lineTo(x1, b1); ctx.lineTo(x0, b0);
      ctx.closePath();
      ctx.fill();
    }
  };
}

function smcBloklari(v) {
  return (ctx, g) => {
    for (const b of v.bloklar) {
      const x = g.x(b.i), y1 = g.y(b.ust), y2 = g.y(b.alt);
      if (x === null || y1 === null || y2 === null || b.i > g.son) continue;
      ctx.fillStyle = b.yon > 0 ? "rgba(49,121,245,.20)" : "rgba(247,124,128,.20)";
      ctx.fillRect(x, Math.min(y1, y2), g.genislik - x, Math.max(1, Math.abs(y2 - y1)));
    }
  };
}

function smcCizgileri(v) {
  return (ctx, g) => {
    for (const c of v.cizgiler) {
      if (c.i2 < g.bas || c.i1 > g.son) continue;
      const x1 = g.x(c.i1), x2 = g.x(c.i2), y = g.y(c.fiyat);
      if (x1 === null || x2 === null || y === null) continue;
      const renk = c.yon > 0 ? GR.yesil : GR.kirmizi;
      ctx.strokeStyle = renk;
      ctx.lineWidth = 1;
      ctx.setLineDash(c.ic ? [3, 3] : []);
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      yaziCiz(ctx, c.etiket, (x1 + x2) / 2, c.yon > 0 ? y - 2 : y + 2, renk, c.ic ? 9 : 11, "center", c.yon > 0 ? "bottom" : "top");
    }
    for (const e of v.esitler) {
      if (e.i2 < g.bas || e.i1 > g.son) continue;
      const x1 = g.x(e.i1), x2 = g.x(e.i2), y = g.y(e.fiyat);
      if (x1 === null || x2 === null || y === null) continue;
      const renk = e.yon > 0 ? GR.yesil : GR.kirmizi;
      ctx.strokeStyle = renk;
      ctx.setLineDash([1, 2]);
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      yaziCiz(ctx, e.etiket, (x1 + x2) / 2, e.yon > 0 ? y + 2 : y - 2, renk, 9, "center", e.yon > 0 ? "top" : "bottom");
    }
    if (v.uclar) {
      ctx.setLineDash([]);
      for (const [u, renk, ust] of [[v.uclar.tepe, GR.kirmizi, true], [v.uclar.dip, GR.yesil, false]]) {
        const x = g.x(u.i), y = g.y(u.fiyat);
        if (x === null || y === null) continue;
        ctx.strokeStyle = renk;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(g.genislik, y); ctx.stroke();
        yaziCiz(ctx, u.etiket, g.genislik - 4, ust ? y - 2 : y + 2, renk, 10, "right", ust ? "bottom" : "top");
      }
    }
  };
}

// --- çizim bağlamı: bir göstergenin serileri ve katmanları ----------------------------------------------------------------
function cizimBaglami(pane) {
  const seriler = [], katmanlar = [];
  const zaman = grafikMumlari.map((m) => m.time);
  const veri = (d, renkFn) => d.map((x, i) => (sonlu(x) ? { time: zaman[i], value: x, ...(renkFn ? { color: renkFn(x, i) } : {}) } : { time: zaman[i] }));
  const ortak = (ek) => ({
    priceLineVisible: false, lastValueVisible: ek.sonDeger !== false, crosshairMarkerVisible: false,
    priceFormat: turkceFiyat(ek.basamak ?? 2),
    ...(ek.kapsa ? { autoscaleInfoProvider: (asil) => {
      const r = asil();
      if (r?.priceRange) {
        r.priceRange.minValue = Math.min(r.priceRange.minValue, ek.kapsa[0]);
        r.priceRange.maxValue = Math.max(r.priceRange.maxValue, ek.kapsa[1]);
      }
      return r;
    } } : {}),
  });
  const ekle = (tur, secenek, ek) => {
    const s = grafik.addSeries(tur, { ...ortak(ek), ...secenek }, ek.pane ?? pane);
    seriler.push(s);
    return s;
  };
  return {
    seriler, katmanlar,
    cizgi(d, renk, ek = {}) {
      const s = ekle(LW.LineSeries, { color: renk, lineWidth: ek.kalinlik ?? 1 }, ek);
      s.setData(veri(d, ek.renkFn));
      return s;
    },
    histogram(d, renkFn, ek = {}) {
      const s = ekle(LW.HistogramSeries, { color: GR.gri }, ek);
      s.setData(veri(d, renkFn));
      return s;
    },
    taban(d, renk, ek = {}) {
      const s = ekle(LW.BaselineSeries, { baseValue: { type: "price", price: 0 }, topFillColor1: renk, topFillColor2: renk, bottomFillColor1: renk,
        bottomFillColor2: renk, topLineColor: "rgba(0,0,0,0)", bottomLineColor: "rgba(0,0,0,0)", lastValueVisible: false }, ek);
      s.setData(veri(d));
      return s;
    },
    seviye(seri, fiyat, renk, stil = LW.LineStyle.Dashed) {
      seri.createPriceLine({ price: fiyat, color: renk, lineWidth: 1, lineStyle: stil, axisLabelVisible: false });
    },
    isaretler(seri, liste) { if (liste.length) LW.createSeriesMarkers(seri, liste); },
    katman(seri, alt = [], ust = []) {
      const k = new CizimKatmani(alt, ust);
      seri.attachPrimitive(k);
      katmanlar.push([seri, k]);
    },
  };
}

// --- seçim, saklama ve çizim -----------------------------------------------------------------------------------------------
let aktifGostergeler = grafikDepoOku("gostergeler", []).filter((k) => GOSTERGE[k]);
let yildizlilar = grafikDepoOku("yildizlilar", GOSTERGE_TANIMLARI.map((t) => t.kod)).filter((k) => GOSTERGE[k]);
let ekCizimler = [];
const hesapOnbellegi = new Map();
let onbellekAnahtari = "";
const telefonMu = () => window.matchMedia("(max-width: 760px)").matches;
const ekPanelBoyu = () => (telefonMu() ? 96 : 120);

function ekGostergeleriCiz() {
  for (const c of ekCizimler) {
    for (const [seri, k] of c.katmanlar) if (seri === mumSerisi) mumSerisi.detachPrimitive(k);
    for (const s of c.seriler) grafik.removeSeries(s);
  }
  ekCizimler = [];
  const paneller = grafik.panes();
  for (let i = paneller.length - 1; i >= 2; i--) if (!paneller[i].getSeries().length) grafik.removePane(i);

  const n = grafikMumlari.length;
  if (n) {
    const son = grafikMumlari[n - 1];
    const anahtar = `${zd}|${n}|${son.time}|${son.close}`;
    if (anahtar !== onbellekAnahtari) { hesapOnbellegi.clear(); onbellekAnahtari = anahtar; }
    const m = GH.diziler(grafikMumlari);
    let pane = 2;
    for (const kod of aktifGostergeler) {
      const t = GOSTERGE[kod];
      if (!hesapOnbellegi.has(kod)) hesapOnbellegi.set(kod, t.hesapla(m));
      const v = hesapOnbellegi.get(kod);
      const c = cizimBaglami(t.panel ? pane : 0);
      t.kur(c, v);
      ekCizimler.push({ kod, t, v, pane: t.panel ? pane : 0, seriler: c.seriler, katmanlar: c.katmanlar });
      if (t.panel) pane++;
    }
  }
  grafikBoyutla();
  lejantKur();
}

// Paneller oranla bölünür: fiyat paneli tabanın kalanı, alt panel 110, her ekstra panel ekPanelBoyu piksel. Grafik kutusu
// ekstra panel sayısı kadar uzar; oran kullanıldığı için grafik yeni boyunu ne zaman alırsa alsın paylar doğru kalır.
function panelleriOranla() {
  const p = grafik.panes();
  const altKapali = document.getElementById("alt-panel").value === "kapali";
  p[0]?.setStretchFactor((telefonMu() ? 420 : 560) - 140 + (altKapali ? 110 : 0));
  p[1]?.setStretchFactor(altKapali ? 0.001 : 110);
  p.slice(2).forEach((x) => x.setStretchFactor(ekPanelBoyu()));
  requestAnimationFrame(lejantKonumla);
}

function grafikBoyutla() {
  const ekPanel = ekCizimler.filter((c) => c.t.panel).length;
  const kutu = document.getElementById("grafik");
  kutu.style.height = ekPanel ? `${(telefonMu() ? 420 : 560) + ekPanel * ekPanelBoyu()}px` : "";
  panelleriOranla();
}

function gostergeDegistir(kod) {
  aktifGostergeler = aktifGostergeler.includes(kod) ? aktifGostergeler.filter((k) => k !== kod) : [...aktifGostergeler, kod];
  grafikDepoYaz("gostergeler", aktifGostergeler);
  ekGostergeleriCiz();
  menuCiz();
  sayacGuncelle();
}

function sayacGuncelle() {
  document.getElementById("gosterge-hepsini-kapat").hidden = !aktifGostergeler.length;
  const s = document.getElementById("gosterge-sayac");
  s.hidden = !aktifGostergeler.length;
  s.textContent = aktifGostergeler.length;
}

// --- lejant: sol üstte sembol ve OHLC, her panelin başında gösterge adı ve değerleri ---------------------------------------
const grafikKutusu = document.getElementById("grafik");
let lejantlar = [];               // [{pane, kok, satirlar: [{guncelle(i, p)}]}]
let sonImlec = null;

function lejantKutusu(pane) {
  const kok = document.createElement("div");
  kok.className = "tv-lejant";
  kok.dataset.pane = pane;
  grafikKutusu.appendChild(kok);
  return kok;
}

function degerHtml(liste) {
  return liste.map(([d, renk, basamak = 2, isaretli]) => {
    if (typeof d === "string") return `<span style="color:${renk}">${kacis(d)}</span>`;
    if (!sonlu(d)) return '<span class="soluk">∅</span>';
    const metin = `${isaretli && d > 0 ? "+" : ""}${sayi(d, basamak)}`;
    return `<span style="color:${renk}">${metin}</span>`;
  }).join(" ");
}

function lejantKur() {
  for (const l of lejantlar) if (l.pane !== 0) l.kok.remove();
  const ipucu = grafikKutusu.querySelector(".grafik-ipucu");
  let ana = lejantlar.find((l) => l.pane === 0)?.kok;
  if (!ana) ana = lejantKutusu(0);
  ana.innerHTML = "";
  lejantlar = [{ pane: 0, kok: ana, satirlar: [] }];
  const satir = (kok, ad, param, degerFn, kod, baslik) => {
    const d = document.createElement("div");
    d.className = "lj-satir";
    d.innerHTML = `<span class="lj-ad" ${baslik ? `title="${kacis(baslik)}"` : ""}>${kacis(ad)}</span>${param ? `<span class="lj-param">${kacis(param)}</span>` : ""}
      <span class="lj-degerler"></span>${kod ? `<button type="button" class="lj-kapat" data-kaldir="${kod}" title="Kaldır" aria-label="${kacis(GOSTERGE[kod].ad)} göstergesini kaldır">×</button>` : ""}`;
    kok.appendChild(d);
    const yer = d.querySelector(".lj-degerler");
    return { guncelle: (i, p) => { yer.innerHTML = degerFn(i, p); } };
  };
  // Sembol ve OHLC
  const mumSatiri = satir(ana, `${kod} · ${ZD_ADLARI[zd]}`, "", (i) => {
    const m = grafikMumlari[i];
    if (!m) return "";
    const o = grafikMumlari[i - 1];
    const renk = m.close >= m.open ? GR.yesil : GR.kirmizi;
    const fark = o ? m.close - o.close : null;
    const b = 2;
    return `<span class="lj-etiket">A</span><span style="color:${renk}">${sayi(m.open, b)}</span> <span class="lj-etiket">Y</span><span style="color:${renk}">${sayi(m.high, b)}</span>
      <span class="lj-etiket">D</span><span style="color:${renk}">${sayi(m.low, b)}</span> <span class="lj-etiket">K</span><span style="color:${renk}">${sayi(m.close, b)}</span>
      ${fark === null ? "" : `<span style="color:${fark >= 0 ? GR.yesil : GR.kirmizi}">${fark > 0 ? "+" : ""}${sayi(fark, b)} (${yuzde(fark / o.close)})</span>`}`;
  });
  mumSatiri.ana = true;
  lejantlar[0].satirlar.push(mumSatiri);
  for (const c of ekCizimler.filter((x) => !x.t.panel)) {
    lejantlar[0].satirlar.push(satir(ana, c.t.kisa, c.t.param, (i) => degerHtml(c.t.degerler(c.v, i)), c.kod, c.t.aciklama));
  }
  if (ipucu) ana.appendChild(ipucu);
  // Alt panel (karar puanı ya da seçilen eklenti)
  const altKok = lejantKutusu(1);
  const altSecim = document.getElementById("alt-panel");
  const altSatir = satir(altKok, "", "", (i, p) => {
    const ad = altSecim.selectedOptions[0]?.textContent || "";
    altKok.querySelector(".lj-ad").textContent = ad;
    const deger = (s) => (p?.seriesData?.get(s) ?? s.data().at(-1))?.value;
    const puan = deger(puanSerisi);
    const ek = typeof ekSeri !== "undefined" && ekSeri.getPane().paneIndex() === 1 && ekSeri.data().length ? deger(ekSeri) : undefined;
    return degerHtml([[puan, puan > 0.1 ? GR.yesil : puan < -0.1 ? GR.kirmizi : GR.gri], ...(ek === undefined ? [] : [[ek, "#5b9cf6"]])]);
  });
  lejantlar.push({ pane: 1, kok: altKok, satirlar: [altSatir] });
  // Ekstra gösterge panelleri
  for (const c of ekCizimler.filter((x) => x.t.panel)) {
    const k = lejantKutusu(c.pane);
    lejantlar.push({ pane: c.pane, kok: k, satirlar: [satir(k, c.t.kisa, c.t.param, (i) => degerHtml(c.t.degerler(c.v, i)), c.kod, c.t.aciklama)] });
  }
  lejantGuncelle(sonImlec);
  lejantKonumla();
}

function lejantGuncelle(p) {
  const n = grafikMumlari.length;
  if (!n) return;
  let i = p && p.point && p.logical !== undefined && p.logical !== null ? Math.round(p.logical) : n - 1;
  i = Math.max(0, Math.min(n - 1, i));
  const imlec = p && p.point ? p : null;
  for (const l of lejantlar) for (const s of l.satirlar) s.guncelle(i, imlec);
}

function lejantKonumla() {
  const ust = grafikKutusu.getBoundingClientRect().top;
  const paneller = grafik.panes();
  for (const l of lejantlar) {
    const el = paneller[l.pane]?.getHTMLElement();
    if (!el) { l.kok.hidden = true; continue; }
    l.kok.hidden = l.pane === 1 && document.getElementById("alt-panel").value === "kapali";
    l.kok.style.top = `${Math.round(el.getBoundingClientRect().top - ust) + (l.pane ? 3 : 6)}px`;
  }
}

grafik.subscribeCrosshairMove((p) => { sonImlec = p && p.point ? p : null; lejantGuncelle(sonImlec); });
puanSerisi.subscribeDataChanged(() => lejantGuncelle(sonImlec));
if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => lejantKonumla()).observe(grafikKutusu);
grafikKutusu.addEventListener("pointerup", () => requestAnimationFrame(lejantKonumla));     // panel ayırıcısı sürüklenince
window.matchMedia("(max-width: 760px)").addEventListener("change", () => grafikBoyutla());
grafikKutusu.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-kaldir]");
  if (b) gostergeDegistir(b.dataset.kaldir);
});
document.getElementById("alt-panel").addEventListener("change", () => setTimeout(() => { lejantGuncelle(sonImlec); lejantKonumla(); }, 400));

// --- ƒx Göstergeler menüsü -------------------------------------------------------------------------------------------------
const gostergeMenu = document.getElementById("gosterge-menu");
const gostergeDugme = document.getElementById("gosterge-dugme");
const gostergeAra = document.getElementById("gosterge-ara");
let menuFiltre = "hepsi";
const kucukHarf = (s) => s.toLocaleLowerCase("tr-TR");

function menuCiz() {
  const ara = kucukHarf(gostergeAra.value.trim());
  const liste = GOSTERGE_TANIMLARI
    .filter((t) => (menuFiltre !== "yildiz" || yildizlilar.includes(t.kod)) && (menuFiltre !== "acik" || aktifGostergeler.includes(t.kod)))
    .filter((t) => !ara || kucukHarf(`${t.ad} ${t.kisa} ${t.yazar || ""} ${t.ara}`).includes(ara))
    .sort((a, b) => (yildizlilar.includes(b.kod) - yildizlilar.includes(a.kod)) || a.ad.localeCompare(b.ad, "tr"));
  document.querySelectorAll(".gm-filtre button").forEach((b) => {
    b.classList.toggle("secili", b.dataset.filtre === menuFiltre);
    b.setAttribute("aria-selected", b.dataset.filtre === menuFiltre);
  });
  document.getElementById("gosterge-liste").innerHTML = liste.map((t) => {
    const acik = aktifGostergeler.includes(t.kod), yildiz = yildizlilar.includes(t.kod);
    return `<li class="gm-satir${acik ? " acik" : ""}">
        <button type="button" class="gm-yildiz${yildiz ? " dolu" : ""}" data-yildiz="${t.kod}" aria-pressed="${yildiz}" title="${yildiz ? "Yıldızı kaldır" : "Yıldızla"}" aria-label="${kacis(t.ad)}: ${yildiz ? "yıldızı kaldır" : "yıldızla"}">★</button>
        <button type="button" class="gm-ad" data-gosterge="${t.kod}" aria-pressed="${acik}" title="${kacis(t.aciklama)}">
          <span class="gm-baslik">${kacis(t.ad)}</span>${t.yazar ? `<span class="gm-yazar">${kacis(t.yazar)}</span>` : ""}
          <span class="gm-yer">${t.panel ? "alt panel" : "fiyat üstü"}</span></button>
        <span class="gm-tik" aria-hidden="true">${acik ? "✓" : ""}</span></li>`;
  }).join("") || `<li class="gm-bos">${menuFiltre === "acik" ? "Açık gösterge yok." : menuFiltre === "yildiz" && !ara ? "Yıldızlı gösterge yok." : "Eşleşen gösterge yok."}</li>`;
}

function menuAc(ac) {
  gostergeMenu.hidden = !ac;
  gostergeDugme.setAttribute("aria-expanded", ac);
  if (ac) {
    katmanMenuAc(false);
    menuCiz();
    if (!telefonMu()) gostergeAra.focus();
  }
}
gostergeDugme.addEventListener("click", () => menuAc(gostergeMenu.hidden));
document.getElementById("gosterge-kapat").addEventListener("click", () => { menuAc(false); gostergeDugme.focus(); });
gostergeAra.addEventListener("input", menuCiz);
gostergeMenu.querySelector(".gm-filtre").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-filtre]");
  if (!b) return;
  menuFiltre = b.dataset.filtre;
  menuCiz();
});
document.getElementById("gosterge-hepsini-kapat").addEventListener("click", () => {
  aktifGostergeler = [];
  grafikDepoYaz("gostergeler", aktifGostergeler);
  ekGostergeleriCiz();
  menuCiz();
  sayacGuncelle();
});
document.getElementById("gosterge-liste").addEventListener("click", (e) => {
  const y = e.target.closest("button[data-yildiz]");
  if (y) {
    const k = y.dataset.yildiz;
    yildizlilar = yildizlilar.includes(k) ? yildizlilar.filter((x) => x !== k) : [...yildizlilar, k];
    grafikDepoYaz("yildizlilar", yildizlilar);
    menuCiz();
    document.querySelector(`#gosterge-liste button[data-yildiz="${k}"]`)?.focus();
    return;
  }
  const g = e.target.closest("button[data-gosterge]");
  if (g) {
    gostergeDegistir(g.dataset.gosterge);
    document.querySelector(`#gosterge-liste button[data-gosterge="${g.dataset.gosterge}"]`)?.focus();
  }
});

// --- Katmanlar menüsü ------------------------------------------------------------------------------------------------------
const katmanMenu = document.getElementById("katman-menu");
const katmanDugme = document.getElementById("katman-dugme");
function katmanMenuAc(ac) {
  katmanMenu.hidden = !ac;
  katmanDugme.setAttribute("aria-expanded", ac);
  if (ac) {
    gostergeMenu.hidden = true;
    gostergeDugme.setAttribute("aria-expanded", false);
    const kutu = document.getElementById("tv-kutu").getBoundingClientRect();
    katmanMenu.style.left = telefonMu() ? "" : `${Math.round(katmanDugme.getBoundingClientRect().left - kutu.left)}px`;
  }
}
katmanDugme.addEventListener("click", () => katmanMenuAc(katmanMenu.hidden));

// Dışarı tıklanınca menüler kapanır. Tıklanan öğe liste yeniden çizilince sayfadan çıkmış olabilir; bu yüzden tıklama
// anındaki yol (composedPath) kullanılır, yoksa her seçimde menü kapanırdı.
document.addEventListener("click", (e) => {
  const yol = e.composedPath();
  if (!gostergeMenu.hidden && !yol.includes(gostergeMenu) && !yol.includes(gostergeDugme)
      && !yol.some((x) => x.dataset?.kaldir)) menuAc(false);
  if (!katmanMenu.hidden && !yol.includes(katmanMenu) && !yol.includes(katmanDugme)) katmanMenuAc(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!gostergeMenu.hidden) { menuAc(false); gostergeDugme.focus(); }
  if (!katmanMenu.hidden) { katmanMenuAc(false); katmanDugme.focus(); }
});

sayacGuncelle();
lejantKur();
if (grafikMumlari.length) ekGostergeleriCiz();

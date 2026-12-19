// Grafiğin ekstra göstergeleri: mum verisinden tarayıcıda hesaplanır. Yalnız görsel bilgidir; karar puanını, sinyalleri ve
// hesap kurallarını değiştirmez. Formüller yayımlanmış tanımlara göre burada yeniden yazıldı (topluluk betiklerinin kaynak
// kodu kopyalanmadı). Pine'daki ta.* davranışı motorlar/pine.py ile aynıdır: ema ve rma ilk değerini ilk n değerin basit
// ortalamasından alır, eksik değer NaN taşınır. testler/test_grafik_hesap.py bu dosyayı pine.py ve gösterge eklentileriyle
// karşılaştırır.

(function (kok) {
  "use strict";

  const bosDizi = (n) => new Array(n).fill(NaN);
  const gecerli = (x) => typeof x === "number" && !Number.isNaN(x);

  // --- Pine ta.* karşılıkları --------------------------------------------------------------------------------------------
  // Pencere fonksiyonları: penceredeki n değerin hepsi geçerliyse hesaplanır (pandas rolling(n, min_periods=n) gibi).
  function pencere(x, n, f) {
    const s = bosDizi(x.length);
    for (let i = n - 1; i < x.length; i++) {
      let tamam = true;
      for (let j = i - n + 1; j <= i; j++) if (!gecerli(x[j])) { tamam = false; break; }
      if (tamam) s[i] = f(x, i - n + 1, i);
    }
    return s;
  }
  const sma = (x, n) => pencere(x, n, (a, b, e) => { let t = 0; for (let j = b; j <= e; j++) t += a[j]; return t / n; });
  const toplam = (x, n) => pencere(x, n, (a, b, e) => { let t = 0; for (let j = b; j <= e; j++) t += a[j]; return t; });
  const highest = (x, n) => pencere(x, n, (a, b, e) => { let m = -Infinity; for (let j = b; j <= e; j++) m = Math.max(m, a[j]); return m; });
  const lowest = (x, n) => pencere(x, n, (a, b, e) => { let m = Infinity; for (let j = b; j <= e; j++) m = Math.min(m, a[j]); return m; });
  // ta.stdev: yanlı (nüfus) standart sapma
  const stdev = (x, n) => pencere(x, n, (a, b, e) => {
    let t = 0; for (let j = b; j <= e; j++) t += a[j];
    const o = t / n; let v = 0; for (let j = b; j <= e; j++) v += (a[j] - o) ** 2;
    return Math.sqrt(v / n);
  });

  function ozyinelemeli(x, n, alfa) {
    const s = bosDizi(x.length);
    let deger = NaN, pencereDegerleri = [];
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (Number.isNaN(deger)) {
        if (!gecerli(v)) { pencereDegerleri = []; continue; }
        pencereDegerleri.push(v);
        if (pencereDegerleri.length >= n) {
          const son = pencereDegerleri.slice(-n);
          deger = son.reduce((a, b) => a + b, 0) / n;
          s[i] = deger;
        }
      } else {
        if (gecerli(v)) deger = alfa * v + (1 - alfa) * deger;
        s[i] = deger;
      }
    }
    return s;
  }
  const ema = (x, n) => ozyinelemeli(x, n, 2 / (n + 1));
  const rma = (x, n) => ozyinelemeli(x, n, 1 / n);
  const fark = (x) => x.map((v, i) => (i ? v - x[i - 1] : NaN));
  const islem = (a, b, f) => a.map((v, i) => f(v, Array.isArray(b) ? b[i] : b));

  function rsi(x, n) {
    const d = fark(x);
    const yukari = rma(d.map((v) => (gecerli(v) ? Math.max(v, 0) : NaN)), n);
    const asagi = rma(d.map((v) => (gecerli(v) ? Math.max(-v, 0) : NaN)), n);
    return yukari.map((u, i) => {
      const a = asagi[i];
      if (!gecerli(u) || !gecerli(a)) return NaN;
      return a === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / a);
    });
  }

  // ta.tr(handle_na): önceki kapanış yoksa handle_na doğruysa yüksek − düşük
  function tr(y, d, k, eksikteAralik) {
    return y.map((h, i) => {
      if (i === 0 || !gecerli(k[i - 1])) return eksikteAralik ? h - d[i] : NaN;
      return Math.max(h - d[i], Math.abs(h - k[i - 1]), Math.abs(d[i] - k[i - 1]));
    });
  }
  const atr = (y, d, k, n) => rma(tr(y, d, k, true), n);

  function cci(x, n) {
    const o = sma(x, n);
    const sapma = pencere(x, n, (a, b, e) => {
      let t = 0; for (let j = b; j <= e; j++) t += a[j];
      const ort = t / n; let s = 0; for (let j = b; j <= e; j++) s += Math.abs(a[j] - ort);
      return s / n;
    });
    return x.map((v, i) => (v - o[i]) / (0.015 * sapma[i]));
  }

  function adx(y, d, k, diN, adxN) {
    const yu = fark(y), as = fark(d).map((v) => -v);
    const artiDm = yu.map((u, i) => (!gecerli(u) ? NaN : u > as[i] && u > 0 ? u : 0));
    const eksiDm = as.map((a, i) => (!gecerli(a) ? NaN : a > yu[i] && a > 0 ? a : 0));
    const g = rma(tr(y, d, k, false), diN);
    const arti = islem(rma(artiDm, diN), g, (a, b) => (100 * a) / b);
    const eksi = islem(rma(eksiDm, diN), g, (a, b) => (100 * a) / b);
    const oran = arti.map((a, i) => { const t = a + eksi[i]; return Math.abs(a - eksi[i]) / (t === 0 ? 1 : t); });
    return rma(oran, adxN).map((v) => 100 * v);
  }

  // ta.tsi: change'in önce uzun, sonra kısa EMA ile çift yumuşatılmış hâlinin mutlak değerinkine oranı (−1 … +1)
  function tsi(x, kisa, uzun) {
    const d = fark(x);
    const ust = ema(ema(d, uzun), kisa);
    const alt = ema(ema(d.map((v) => Math.abs(v)), uzun), kisa);
    return islem(ust, alt, (a, b) => a / b);
  }

  // --- mum dizileri -------------------------------------------------------------------------------------------------------
  function diziler(mumlar) {
    return {
      a: mumlar.map((m) => +m.open), y: mumlar.map((m) => +m.high), d: mumlar.map((m) => +m.low),
      k: mumlar.map((m) => +m.close), h: mumlar.map((m) => (m.volume === null || m.volume === undefined ? NaN : +m.volume)),
      n: mumlar.length,
    };
  }

  // --- göstergeler -------------------------------------------------------------------------------------------------------
  // Bollinger Bantları (TradingView yerleşik): orta = SMA(kapanış, 20), bantlar ± 2 × yanlı standart sapma
  function bollinger(m, n = 20, carpan = 2) {
    const orta = sma(m.k, n), sd = stdev(m.k, n);
    return { orta, ust: islem(orta, sd, (o, s) => o + carpan * s), alt: islem(orta, sd, (o, s) => o - carpan * s) };
  }

  // Hacim ağırlıklı hareketli ortalama (TradingView yerleşik): SMA(kapanış × hacim) / SMA(hacim)
  function vwma(m, n = 20) {
    const ust = sma(islem(m.k, m.h, (k, h) => k * h), n), alt = sma(m.h, n);
    return { vwma: islem(ust, alt, (a, b) => (b ? a / b : NaN)) };
  }

  // Kaufman Adaptive Moving Average: verim oranı ER = |k − k[n]| / Σ|Δk|; katsayı = (ER × (2/3 − 2/31) + 2/31)²;
  // KAMA = önceki + katsayı × (k − önceki). HPotter'ın TradingView sürümündeki uzunluk 21 (hızlı 2, yavaş 30).
  function kama(m, n = 21, hizli = 2, yavas = 30) {
    const c = m.k, s = bosDizi(m.n);
    const oynaklik = toplam(fark(c).map((v) => (gecerli(v) ? Math.abs(v) : NaN)), n);
    const hs = 2 / (hizli + 1), ys = 2 / (yavas + 1);
    let onceki = NaN;
    for (let i = n; i < m.n; i++) {
      if (!gecerli(oynaklik[i])) continue;
      const er = oynaklik[i] ? Math.abs(c[i] - c[i - n]) / oynaklik[i] : 0;
      const sc = (er * (hs - ys) + ys) ** 2;
      onceki = Number.isNaN(onceki) ? c[i] : onceki + sc * (c[i] - onceki);
      s[i] = onceki;
    }
    return { kama: s };
  }

  // SuperTrend (KivancOzbilgic): kaynak hl2, ATR(10) (ta.atr), çarpan 3. Alt bant yükselişte yalnız yukarı, üst bant
  // düşüşte yalnız aşağı kayar; kapanış önceki üst bandı aşınca yön yukarı, önceki alt bandın altına inince aşağı döner.
  function supertrend(m, periyot = 10, carpan = 3) {
    const a = atr(m.y, m.d, m.k, periyot);
    const alt = bosDizi(m.n), ust = bosDizi(m.n), yon = new Array(m.n).fill(1);
    for (let i = 0; i < m.n; i++) {
      const kaynak = (m.y[i] + m.d[i]) / 2;
      let al = kaynak - carpan * a[i], us = kaynak + carpan * a[i];
      const oAl = i && gecerli(alt[i - 1]) ? alt[i - 1] : al;
      const oUs = i && gecerli(ust[i - 1]) ? ust[i - 1] : us;
      if (i && m.k[i - 1] > oAl) al = Math.max(al, oAl);
      if (i && m.k[i - 1] < oUs) us = Math.min(us, oUs);
      alt[i] = al; ust[i] = us;
      const oYon = i ? yon[i - 1] : 1;
      yon[i] = oYon === -1 && m.k[i] > oUs ? 1 : oYon === 1 && m.k[i] < oAl ? -1 : oYon;
    }
    const cizgi = yon.map((y, i) => (y === 1 ? alt[i] : ust[i]));
    const donus = yon.map((y, i) => (i && gecerli(cizgi[i]) && gecerli(cizgi[i - 1]) && y !== yon[i - 1] ? y : 0));
    return { cizgi, yon, donus, orta: m.k.map((k, i) => (m.a[i] + m.y[i] + m.d[i] + k) / 4) };
  }

  // Fisher Transform (TradingView yerleşik, Ehlers): hl2'nin 9 barlık aralıktaki konumu yumuşatılır, ±0,999'da kırpılır ve
  // 0,5 × ln((1 + x) / (1 − x)) + 0,5 × önceki ile dönüştürülür. Tetik bir önceki barın Fisher değeri.
  function fisher(m, n = 9) {
    const hl2 = m.y.map((y, i) => (y + m.d[i]) / 2);
    const ust = highest(hl2, n), alt = lowest(hl2, n);
    const f = bosDizi(m.n);
    let deger = 0, onceki = 0;
    for (let i = 0; i < m.n; i++) {
      if (!gecerli(ust[i])) continue;
      const aralik = ust[i] - alt[i];
      const oran = aralik ? (hl2[i] - alt[i]) / aralik - 0.5 : 0;
      deger = 0.66 * oran + 0.67 * deger;
      deger = deger > 0.99 ? 0.999 : deger < -0.99 ? -0.999 : deger;
      onceki = 0.5 * Math.log((1 + deger) / (1 - deger)) + 0.5 * onceki;
      f[i] = onceki;
    }
    return { fisher: f, tetik: f.map((_, i) => (i ? f[i - 1] : NaN)) };
  }

  // RSI (TradingView yerleşik): RMA ile 14, yanında 14 barlık basit ortalaması
  function rsiGosterge(m, n = 14, ortN = 14) {
    const r = rsi(m.k, n);
    return { rsi: r, ort: sma(r, ortN) };
  }

  // SMI Ergodic (TradingView yerleşik): SMI = ta.tsi(kapanış, 5, 20), sinyal = EMA(SMI, 5)
  function smiErgodic(m, kisa = 5, uzun = 20, sinyalN = 5) {
    const smi = tsi(m.k, kisa, uzun);
    return { smi, sinyal: ema(smi, sinyalN) };
  }

  // WaveTrend (LazyBear): ap = hlc3, esa = EMA(ap, 10), d = EMA(|ap − esa|, 10), ci = (ap − esa) / (0,015 × d),
  // wt1 = EMA(ci, 21), wt2 = SMA(wt1, 4). Kesişim noktası wt2'nin üstüne konur: wt1 aşağı keserse kırmızı, yukarı yeşil.
  function wavetrend(m, n1 = 10, n2 = 21) {
    const ap = m.y.map((y, i) => (y + m.d[i] + m.k[i]) / 3);
    const esa = ema(ap, n1);
    const d = ema(islem(ap, esa, (a, b) => Math.abs(a - b)), n1);
    const ci = ap.map((v, i) => (v - esa[i]) / (0.015 * d[i]));
    const wt1 = ema(ci, n2), wt2 = sma(wt1, 4);
    const fk = islem(wt1, wt2, (a, b) => a - b);
    const kesisim = fk.map((v, i) => (i && gecerli(v) && gecerli(fk[i - 1]) && ((v > 0 && fk[i - 1] <= 0) || (v < 0 && fk[i - 1] >= 0)) ? (v > 0 ? 1 : -1) : 0));
    return { wt1, wt2, fark: fk, kesisim };
  }

  // Williams Vix Fix (Larry Williams; ChrisMoody'nin TradingView sürümündeki varsayılanlar): wvf = (22 barın en yüksek
  // kapanışı − düşük) / o en yüksek × 100. wvf, 20 barlık ortalama + 2 standart sapmayı ya da 50 barın en yükseğinin
  // %85'ini aşınca çubuk yeşil (olası dip bölgesi), değilse gri.
  function vixFix(m, periyot = 22, bbN = 20, carpan = 2, geriye = 50, tepeOrani = 0.85) {
    const ey = highest(m.k, periyot);
    const wvf = m.d.map((d, i) => ((ey[i] - d) / ey[i]) * 100);
    const o = sma(wvf, bbN), sd = stdev(wvf, bbN);
    const ust = islem(o, sd, (a, b) => a + carpan * b);
    const tepe = highest(wvf, geriye).map((v) => v * tepeOrani);
    const uyari = wvf.map((v, i) => (gecerli(v) && ((gecerli(ust[i]) && v >= ust[i]) || (gecerli(tepe[i]) && v >= tepe[i]))));
    return { wvf, ust, tepe, uyari };
  }

  // Lorentzian Classification, SADE SÜRÜM (jdehorty'nin kavramı; gostergeler/lorentzian.py ile aynı hesap):
  // Özellikler RSI(14), WaveTrend(10, 11), CCI(20), ADX(20), RSI(9), 0–1 aralığına ölçeklenir. Her barda geçmişteki
  // örnekler (her 4 bardan biri, en fazla 2000 bar geri) arasından Lorentz uzaklığına (Σ ln(1 + |fark|)) göre en yakın 8
  // komşu seçilir; komşunun etiketi o örnekten 4 bar sonra fiyatın yönüdür ve yalnız o 4 bar kapanmışsa kullanılır.
  // Tahmin = etiketlerin toplamı (−8 … +8). Orijinaldeki yaklaşık komşu araması, oynaklık/rejim/ADX süzgeçleri yok.
  // Fiyat üstündeki çizgi rasyonel ikinci dereceden çekirdekle (bakış 8, göreli ağırlık 8, 25 bar) Nadaraya-Watson tahmini.
  function lorentzian(m, komsu = 8, geriye = 2000, ileri = 4) {
    const c = m.k, n = m.n;
    const hlc3 = m.y.map((y, i) => (y + m.d[i] + c[i]) / 3);
    const esa = ema(hlc3, 10);
    const sapma = ema(islem(hlc3, esa, (h, e) => Math.abs(h - e)), 10);
    const ci = hlc3.map((v, i) => (v - esa[i]) / (0.015 * sapma[i]));
    const wt1 = ema(ci, 11), wt2 = sma(wt1, 4);
    const olcekle = (s) => {     // o ana kadarki en düşük / en yüksek değere göre 0–1 (geleceğe bakmaz)
      let enD = Infinity, enY = -Infinity;
      return s.map((v) => {
        if (!gecerli(v)) return NaN;
        enD = Math.min(enD, v); enY = Math.max(enY, v);
        return enY - enD ? (v - enD) / (enY - enD) : NaN;
      });
    };
    const ozellikler = [
      rsi(c, 14).map((v) => v / 100), olcekle(islem(wt1, wt2, (a, b) => a - b)), olcekle(cci(c, 20)),
      adx(m.y, m.d, c, 20, 20).map((v) => v / 100), rsi(c, 9).map((v) => v / 100),
    ];
    const tamam = c.map((_, i) => ozellikler.every((o) => gecerli(o[i])));
    const etiket = c.map((v, i) => (i + ileri < n ? Math.sign(c[i + ileri] - v) : NaN));
    const tahmin = bosDizi(n);
    for (let i = 0; i < n; i++) {
      if (!tamam[i]) continue;
      const bas = Math.max(0, i - geriye);
      const adaylar = [];
      for (let j = i - ileri; j >= bas; j -= 4) {
        if (j < 0 || !tamam[j] || !gecerli(etiket[j])) continue;
        let u = 0;
        for (const o of ozellikler) u += Math.log1p(Math.abs(o[j] - o[i]));
        adaylar.push([u, etiket[j]]);
      }
      if (adaylar.length < komsu) continue;
      adaylar.sort((x, y) => x[0] - y[0]);
      let t = 0;
      for (let q = 0; q < komsu; q++) t += adaylar[q][1];
      tahmin[i] = t;
    }
    // Rasyonel ikinci dereceden çekirdek: ağırlık(i) = (1 + i² / (2 × r × h²))^(−r)
    const h = 8, r = 8, bar = 25;
    const agirlik = Array.from({ length: bar + 2 }, (_, i) => (1 + (i * i) / (h * h * 2 * r)) ** -r);
    const cekirdek = c.map((_, i) => {
      if (i < bar + 1) return NaN;
      let ust = 0, alt = 0;
      for (let q = 0; q < agirlik.length; q++) { ust += c[i - q] * agirlik[q]; alt += agirlik[q]; }
      return ust / alt;
    });
    return { tahmin, cekirdek };
  }

  // Smart Money Concepts (LuxAlgo'nun kavramları, burada yeniden yazıldı):
  // - Salınım: high[u] son u barın hepsinden yüksekse u bar önce tepe oluşmuştur (dip için tersi); yeni tepe yalnız
  //   "bacak" yön değiştirince kaydedilir. İç yapı u = 5, ana yapı u = 50.
  // - Kapanış son tepeyi yukarı kırarsa yapı yükselişe döner: önceki yapı düşüşteyse CHoCH (karakter değişimi), değilse
  //   BOS (yapı kırılımı). Dip için tersi. Çizgi tepeden kırılım barına çekilir.
  // - Order block (talep / arz bölgesi): yükseliş kırılımında tepe ile kırılım arasındaki en düşük dipli mum; çok oynak
  //   mumlar (aralık ≥ 2 × ATR(200)) seçilmez. Fiyat bölgenin dibinin altına inince (arzda tepesinin üstüne çıkınca)
  //   bölge silinir. İç yapının silinmemiş son 5 bölgesi gösterilir.
  // - Eşit tepe / dip: 3 barlık salınımlar arasındaki fark 0,1 × ATR(200)'den küçükse.
  // - Güçlü / zayıf tepe ve dip: son ana salınımdan beri görülen en yüksek ve en düşük fiyat; trende karşı olan uç güçlüdür.
  function smc(m, ana = 50, ic = 5, blokSayisi = 5, esitUzunluk = 3, esitEsik = 0.1) {
    const { y, d, k, n } = m;
    const atr200 = atr(y, d, k, 200);
    const cizgiler = [], bloklar = [], esitler = [];

    // u barlık salınım noktaları (bacak değişimi): {i, tur: "tepe"|"dip", fiyat, onay}
    function salinimlar(u) {
      const s = [];
      let bacak = -1;            // −1 tepeden sonraki düşüş bacağı, +1 dipten sonraki yükseliş bacağı (başta düşüş)
      for (let i = u; i < n; i++) {
        const p = i - u;
        let ey = -Infinity, ed = Infinity;
        for (let j = p + 1; j <= i; j++) { ey = Math.max(ey, y[j]); ed = Math.min(ed, d[j]); }
        const yeni = y[p] > ey ? -1 : d[p] < ed ? 1 : bacak;
        if (yeni !== bacak) s.push(yeni === -1 ? { i: p, tur: "tepe", fiyat: y[p], onay: i } : { i: p, tur: "dip", fiyat: d[p], onay: i });
        bacak = yeni;
      }
      return s;
    }

    function yapi(u, icYapi, anaNoktalar) {
      const noktalar = salinimlar(u);
      let q = 0, tepe = null, dip = null, trend = 0;
      const bloklarBu = [];
      for (let i = 0; i < n; i++) {
        while (q < noktalar.length && noktalar[q].onay === i) {
          const p = noktalar[q++];
          if (p.tur === "tepe") tepe = { ...p, kirildi: false }; else dip = { ...p, kirildi: false };
        }
        // İç yapıda ana yapıyla aynı seviyedeki kırılım ayrıca çizilmez
        const anaTepe = icYapi && anaNoktalar.tepe(i), anaDip = icYapi && anaNoktalar.dip(i);
        if (tepe && !tepe.kirildi && k[i] > tepe.fiyat && (i ? k[i - 1] <= tepe.fiyat : true)) {
          tepe.kirildi = true;
          if (!(icYapi && anaTepe === tepe.fiyat)) {
            cizgiler.push({ i1: tepe.i, i2: i, fiyat: tepe.fiyat, etiket: trend < 0 ? "CHoCH" : "BOS", yon: 1, ic: icYapi });
            bloklarBu.push(blokBul(tepe.i, i, 1, icYapi));
          }
          trend = 1;
        }
        if (dip && !dip.kirildi && k[i] < dip.fiyat && (i ? k[i - 1] >= dip.fiyat : true)) {
          dip.kirildi = true;
          if (!(icYapi && anaDip === dip.fiyat)) {
            cizgiler.push({ i1: dip.i, i2: i, fiyat: dip.fiyat, etiket: trend > 0 ? "CHoCH" : "BOS", yon: -1, ic: icYapi });
            bloklarBu.push(blokBul(dip.i, i, -1, icYapi));
          }
          trend = -1;
        }
      }
      return { noktalar, trend, bloklar: bloklarBu.filter(Boolean) };
    }

    function blokBul(bas, son, yon, icYapi) {
      let sec = -1;
      for (let j = bas; j < son; j++) {
        const oynak = gecerli(atr200[j]) && y[j] - d[j] >= 2 * atr200[j];
        if (oynak) continue;
        if (sec < 0 || (yon > 0 ? d[j] < d[sec] : y[j] > y[sec])) sec = j;
      }
      if (sec < 0) return null;
      let bitis = null;
      for (let j = son + 1; j < n; j++) {
        if (yon > 0 ? d[j] < d[sec] : y[j] > y[sec]) { bitis = j; break; }
      }
      return { i: sec, olusum: son, ust: y[sec], alt: d[sec], yon, ic: icYapi, bitis };
    }

    // Ana yapı önce: iç yapı kendi kırılımını ana seviyeyle karşılaştırır
    const anaS = yapi(ana, false, null);
    const anaSeviye = (tur) => {
      const liste = anaS.noktalar.filter((p) => p.tur === tur);
      return (i) => { let f = null; for (const p of liste) { if (p.onay > i) break; f = p.fiyat; } return f; };
    };
    const icS = yapi(ic, true, { tepe: anaSeviye("tepe"), dip: anaSeviye("dip") });
    bloklar.push(...icS.bloklar.filter((b) => b.bitis === null).slice(-blokSayisi));

    // Eşit tepe ve dipler
    const esN = salinimlar(esitUzunluk);
    let oTepe = null, oDip = null;
    for (const p of esN) {
      const o = p.tur === "tepe" ? oTepe : oDip;
      const esik = esitEsik * atr200[p.onay];
      if (o && gecerli(esik) && Math.abs(o.fiyat - p.fiyat) < esik) {
        esitler.push({ i1: o.i, i2: p.i, fiyat: p.fiyat, etiket: p.tur === "tepe" ? "eşit tepe" : "eşit dip", yon: p.tur === "tepe" ? -1 : 1 });
      }
      if (p.tur === "tepe") oTepe = p; else oDip = p;
    }

    // Güçlü / zayıf uçlar: son ana tepeden (dipten) beri en yüksek (en düşük) fiyat
    const sonTepe = anaS.noktalar.filter((p) => p.tur === "tepe").at(-1);
    const sonDip = anaS.noktalar.filter((p) => p.tur === "dip").at(-1);
    let uclar = null;
    if (sonTepe && sonDip) {
      let ti = sonTepe.i, di = sonDip.i;
      for (let j = sonTepe.i; j < n; j++) if (y[j] > y[ti]) ti = j;
      for (let j = sonDip.i; j < n; j++) if (d[j] < d[di]) di = j;
      uclar = {
        tepe: { i: ti, fiyat: y[ti], etiket: anaS.trend < 0 ? "Güçlü tepe" : "Zayıf tepe" },
        dip: { i: di, fiyat: d[di], etiket: anaS.trend > 0 ? "Güçlü dip" : "Zayıf dip" },
      };
    }
    return { cizgiler, bloklar, esitler, uclar, trend: anaS.trend, icTrend: icS.trend };
  }

  const GrafikHesap = {
    sma, ema, rma, stdev, highest, lowest, rsi, atr, cci, adx, tsi, diziler,
    bollinger, vwma, kama, supertrend, fisher, rsiGosterge, smiErgodic, wavetrend, vixFix, lorentzian, smc,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = GrafikHesap;
  else kok.GrafikHesap = GrafikHesap;
})(typeof window !== "undefined" ? window : globalThis);

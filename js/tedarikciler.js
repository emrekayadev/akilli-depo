// tedarikciler.js — Tedarikçiler
// Veri: v_tedarikci_ozet (yetkili, telefon, e-posta, şehir, web, ürün ve kritik stok sayıları; GROUP BY'lı View)
//       v_depo_stok      (her tedarikçinin ürünleri ve stok durumları)
// v_tedarikci_ozet bir sebeple okunamazsa firmalar v_depo_stok'tan çıkarılır, iletişim bilgileri görünmez.

iskeletiKur();

const ekran = { arama: '', firmalar: [], ozetVar: false };

// Hızlı aramadan gelince (tedarikciler.html?ara=Firma) arama kutusu dolu açılır
(function () {
  const ara = new URLSearchParams(location.search).get('ara');
  if (ara) { ekran.arama = ara.trim(); document.getElementById('arama').value = ekran.arama; }
})();

document.getElementById('arama-ikon').outerHTML = ikon('ara');
document.getElementById('liste').innerHTML = yukleniyorHtml(8);
document.getElementById('olcumler').innerHTML = [1, 2, 3].map(() => '<div class="olcum">' + yukleniyorHtml(2) + '</div>').join('');

yenileDugmesi(yukle);
yukle();
document.addEventListener('veri-degisti', yukle);

document.getElementById('arama').addEventListener('input', function () {
  ekran.arama = this.value.trim();
  kartlariCiz();
});

// Kartın altındaki "Sipariş aç": firmanın kritik ürünleri (en çok eksiği olan depo için) forma hazır gelir
document.getElementById('liste').addEventListener('click', function (e) {
  const b = e.target.closest('[data-firma-siparis]');
  if (!b) return;
  const f = ekran.firmalar.find(x => x.firma_adi === b.dataset.firmaSiparis);
  if (!f) return;
  const eksikler = f.eksikler || [];
  const depolar = {};
  eksikler.forEach(s => { depolar[s.depo_adi] = (depolar[s.depo_adi] || 0) + 1; });
  const depo = Object.keys(depolar).sort((a, b) => depolar[b] - depolar[a])[0];
  siparisFormunuAc({
    tedarikciAdi: f.firma_adi,
    depoAdi: depo,
    kalemler: eksikler.filter(s => s.depo_adi === depo).map(s => ({ urunAdi: s.urun_adi, miktar: siparisOnerisi(s.miktar, s.kritik_stok) })),
  });
});

document.addEventListener('keydown', function (e) {
  if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    e.preventDefault();
    document.getElementById('arama').focus();
  }
});

async function yukle() {
  tedarikciSozu = null;   // Yenile'ye basınca yeniden çekilsin
  try {
    const sonuc = await Promise.all([
      tedarikcileriGetir(),
      getir(db.from('v_depo_stok').select('*').order('urun_adi')),
      katalogGetir(),
    ]);
    const ozetler = sonuc[0], stoklar = sonuc[1];
    ekran.ozetVar = !!(ozetler && ozetler.length);

    // Her firmanın ürünleri: ürün adı -> en kötü stok durumu
    const firmaUrunleri = {};
    stoklar.forEach(function (s) {
      const f = firmaUrunleri[s.tedarikci] || (firmaUrunleri[s.tedarikci] = { urunler: {}, toplam: 0, kritik: 0, eksikler: [] });
      f.toplam += s.miktar;
      if (s.durum !== 'Yeterli') { f.kritik++; f.eksikler.push(s); }
      const onceki = f.urunler[s.urun_adi];
      if (!onceki || durumBilgisi(s.durum).sira < durumBilgisi(onceki).sira) f.urunler[s.urun_adi] = s.durum;
    });

    const kaynak = ekran.ozetVar
      ? ozetler
      : Object.keys(firmaUrunleri).map(ad => ({ firma_adi: ad }));

    ekran.firmalar = kaynak.map(function (f) {
      const u = firmaUrunleri[f.firma_adi] || { urunler: {}, toplam: 0, kritik: 0, eksikler: [] };
      return Object.assign({}, f, {
        urunler: u.urunler,
        eksikler: u.eksikler,
        urunSayisi: f.urun_sayisi ?? Object.keys(u.urunler).length,
        kritikSayisi: f.kritik_stok_sayisi ?? u.kritik,
        toplam: u.toplam,
      });
    }).sort((a, b) => a.firma_adi.localeCompare(b.firma_adi, 'tr'));

    ozetiCiz();
    kartlariCiz();
    guncellemeYaz();
  } catch (hata) {
    document.getElementById('olcumler').innerHTML = '';
    hataGoster(document.getElementById('liste'), hata, yukle);
  }
}

function ozetiCiz() {
  const firmalar = ekran.firmalar;
  const sorunlu = firmalar.filter(f => f.kritikSayisi > 0).length;
  const sehirler = new Set(firmalar.map(f => f.sehir).filter(Boolean)).size;
  const urunToplam = firmalar.reduce((t, f) => t + f.urunSayisi, 0);

  document.getElementById('olcumler').innerHTML =
    '<div class="olcum"><span class="ad">' + ikon('firma') + 'Tedarikçi</span>' +
      '<span class="deger">' + sayi(firmalar.length) + '</span>' +
      '<div class="alt">' + (sehirler ? sehirler + ' farklı şehirde' : 'Bütün firmalar') + '</div></div>' +
    '<div class="olcum"><span class="ad">' + ikon('urun') + 'Sağlanan ürün</span>' +
      '<span class="deger">' + sayi(urunToplam) + '</span>' +
      '<div class="alt">Firma başına ortalama ' + (firmalar.length ? (urunToplam / firmalar.length).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : 0) + '</div></div>' +
    '<div class="olcum"><span class="ad">' + ikon('uyari', 'kritik') + 'Sipariş gerekebilir</span>' +
      '<span class="deger">' + sayi(sorunlu) + ' <small>firma</small></span>' +
      '<div class="alt">Ürünlerinden biri kritik seviyenin altında</div></div>';
}

function aramaMetni(f) {
  return [f.firma_adi, f.yetkili_adi, f.sehir, f.eposta].concat(Object.keys(f.urunler).map(markaliAd))
    .join(' ').toLocaleLowerCase('tr');
}

function kartlariCiz() {
  const yer = document.getElementById('liste');
  const aranan = ekran.arama.toLocaleLowerCase('tr');
  const firmalar = ekran.firmalar.filter(f => aramaMetni(f).includes(aranan));
  document.getElementById('sonuc').textContent = firmalar.length + ' firma gösteriliyor';

  if (firmalar.length === 0) {
    yer.innerHTML = '<div class="tablo-kutu">' + bosHtml('Eşleşen firma yok', 'Aramayı değiştirip tekrar deneyin.') + '</div>';
    return;
  }

  yer.innerHTML = '<div class="firma-izgara">' + firmalar.map(function (f) {
    const iletisim = iletisimHtml(f) || '<p class="bilgi-yok">İletişim bilgisi henüz girilmemiş.</p>';
    const cipler = Object.keys(f.urunler).sort((a, b) => a.localeCompare(b, 'tr')).map(function (ad) {
      const d = durumBilgisi(f.urunler[ad]);
      const nokta = d.sinif === 'iyi' ? '' : '<i class="' + d.sinif + '" title="' + kacir(f.urunler[ad]) + '"></i>';
      return '<button type="button" class="urun-cip" data-urun="' + kacir(ad) + '">' + nokta + kacir(markaliAd(ad)) + '</button>';
    }).join('');

    return '<article class="firma-kart">' +
      '<div class="firma-bas">' + firmaLogosu(f.firma_adi, 'buyuk') +
        '<div><h2>' + kacir(f.firma_adi) + '</h2><span>' + kacir(f.sehir || (f.urunSayisi + ' ürün sağlıyor')) + '</span></div>' +
      '</div>' +
      iletisim +
      '<dl class="firma-sayilar">' +
        '<div><dt>Ürün</dt><dd>' + sayi(f.urunSayisi) + '</dd></div>' +
        '<div><dt>Stok (adet)</dt><dd>' + sayi(f.toplam) + '</dd></div>' +
        '<div><dt>Kritik stok</dt><dd' + (f.kritikSayisi ? ' class="kritik"' : '') + '>' + sayi(f.kritikSayisi) + '</dd></div>' +
      '</dl>' +
      '<div class="urun-cipleri">' + cipler + '</div>' +
      '<div class="firma-alt">' +
        '<button type="button" class="dugme kucuk' + (f.kritikSayisi ? ' birincil' : '') + '" data-firma-siparis="' + kacir(f.firma_adi) + '">' +
          ikon('siparis') + '<span>' + (f.kritikSayisi ? 'Eksikler için sipariş aç' : 'Sipariş aç') + '</span></button>' +
      '</div>' +
    '</article>';
  }).join('') + '</div>';
}

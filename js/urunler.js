// urunler.js — Ürün kataloğu, ürün ekleme (SCRUM-38), düzenleme ve silme (SCRUM-39)
// Okuma: v_urun_katalog (marka, kategori, fiyat, açıklama, fotoğraf, tedarikçi, toplam stok)
//        v_depo_stok     (her ürünün depolardaki stoğu ve durumu)
// Yazma: urunler tablosu (formlar ortak.js'de: urunFormunuAc, urunSilmeyiSor)

iskeletiKur();

const ekran = { kategori: 'hepsi', arama: '', siralama: 'ad', urunler: [], katalogVar: false };

document.getElementById('arama-ikon').outerHTML = ikon('ara');
document.getElementById('secim-ok').outerHTML = ikon('asagi');
document.getElementById('yeni-urun').innerHTML = ikon('arti') + '<span>Yeni ürün</span>';
document.getElementById('liste').innerHTML = yukleniyorHtml(8);

yenileDugmesi(yukle);
yukle();

// Form kaydedilince ya da giriş / çıkış yapılınca liste yenilenir
document.addEventListener('veri-degisti', yukle);

document.getElementById('yeni-urun').addEventListener('click', function () { urunFormunuAc(); });

// Raf etiketi: listede o an görünen ürünler için (kategori ve aramaya göre)
document.getElementById('etiket').innerHTML = ikon('yazdir') + '<span>Etiket yazdır</span>';
document.getElementById('etiket').addEventListener('click', function () {
  const urunler = gorunenUrunler();
  const kat = ekran.kategori !== 'hepsi' ? ekran.kategori + ' kategorisindeki ' : '';
  const ara = ekran.arama ? '"' + ekran.arama + '" aramasına uyan ' : '';
  etiketPenceresiniAc(urunler, (kat || ara ? 'Listede görünen ' + kat + ara : 'Listedeki ') + sayi(urunler.length) + ' ürün için raf etiketi.');
});

document.getElementById('arama').addEventListener('input', function () {
  ekran.arama = this.value.trim();
  ciz();
});

document.getElementById('sirala').addEventListener('change', function () {
  ekran.siralama = this.value;
  ciz();
});

document.addEventListener('keydown', function (e) {
  if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !document.querySelector('dialog[open]')) {
    e.preventDefault();
    document.getElementById('arama').focus();
  }
});

// Kartlardaki Düzenle ve Sil düğmeleri
document.getElementById('liste').addEventListener('click', function (e) {
  const duzenle = e.target.closest('[data-duzenle]');
  const sil = e.target.closest('[data-sil]');
  if (duzenle) urunFormunuAc(KATALOG[duzenle.dataset.duzenle]);
  if (sil) urunSilmeyiSor(Object.assign({}, KATALOG[sil.dataset.sil], { toplam_stok: urunToplami(sil.dataset.sil) }));
});

function urunToplami(ad) {
  const u = ekran.urunler.find(x => x.urun_adi === ad);
  return u ? u.toplam : 0;
}

async function yukle() {
  katalogSozu = null;   // Yenile'ye basınca katalog da yeniden çekilsin
  try {
    const sonuc = await Promise.all([
      katalogGetir(),
      getir(db.from('v_depo_stok').select('*')),
      oturumuGetir(),
    ]);
    const katalog = sonuc[0], stoklar = sonuc[1];
    ekran.katalogVar = !!(katalog && katalog.length);

    // Her ürünün depolardaki stoğu
    const ozet = {};
    stoklar.forEach(function (s) {
      const o = ozet[s.urun_adi] || (ozet[s.urun_adi] = { toplam: 0, tukenen: 0, azalan: 0, depo: 0, tedarikci: s.tedarikci, kritik: s.kritik_stok });
      o.toplam += s.miktar;
      o.depo++;
      if (s.durum === 'Tükendi') o.tukenen++;
      if (s.durum === 'Az kaldı') o.azalan++;
    });

    const kaynak = ekran.katalogVar
      ? katalog
      : Object.keys(ozet).map(ad => ({ urun_adi: ad, tedarikci: ozet[ad].tedarikci, kritik_stok: ozet[ad].kritik }));

    ekran.urunler = kaynak.map(function (u) {
      const o = ozet[u.urun_adi] || { toplam: u.toplam_stok || 0, tukenen: 0, azalan: 0, depo: 0 };
      return Object.assign({}, u, { toplam: o.toplam, tukenen: o.tukenen, azalan: o.azalan, depo: o.depo });
    });

    // Fiyat yoksa fiyata göre sıralama seçenekleri gizlensin
    document.querySelectorAll('#sirala option[value^="fiyat"]').forEach(o => { o.hidden = !ekran.katalogVar; });
    if (!ekran.katalogVar && ekran.siralama.startsWith('fiyat')) { ekran.siralama = 'ad'; document.getElementById('sirala').value = 'ad'; }

    // Görevli ürün ekleyemez (rol v_ben'den biliniyorsa düğme gizlenir)
    document.getElementById('yeni-urun').hidden = !ekran.katalogVar || !urunYetkisiVar();

    document.getElementById('not').innerHTML = ekran.katalogVar
      ? 'Ürün fotoğrafları Wikimedia Commons\'tan alınmıştır. Her fotoğrafın sahibi ve lisansı, ürün panelindeki bağlantıda yazar. ' +
        'Stoğu ya da hareket kaydı olan ürün silinemez.'
      : 'Marka, fiyat ve fotoğraflar v_urun_katalog View\'ından gelir; şu an okunamadı.';

    ciz();
    guncellemeYaz();
  } catch (hata) {
    hataGoster(document.getElementById('liste'), hata, yukle);
  }
}

function aramaMetni(u) {
  return [u.urun_adi, u.urun_marka, u.kategori, u.tedarikci, u.barkod].join(' ').toLocaleLowerCase('tr');
}

function gorunenUrunler() {
  const aranan = ekran.arama.toLocaleLowerCase('tr');
  const sirala = {
    'ad': (a, b) => a.urun_adi.localeCompare(b.urun_adi, 'tr'),
    'fiyat-artan': (a, b) => (a.fiyat || 0) - (b.fiyat || 0),
    'fiyat-azalan': (a, b) => (b.fiyat || 0) - (a.fiyat || 0),
    'stok': (a, b) => a.toplam - b.toplam,
  }[ekran.siralama];
  return ekran.urunler
    .filter(u => ekran.kategori === 'hepsi' || u.kategori === ekran.kategori)
    .filter(u => aramaMetni(u).includes(aranan))
    .sort(sirala);
}

function ciz() {
  cipleriCiz();
  kartlariCiz();
}

// Kategori çipleri (sayılar aramaya göre)
function cipleriCiz() {
  const kutu = document.getElementById('cipler');
  if (!ekran.katalogVar) { kutu.innerHTML = ''; return; }

  const aranan = ekran.arama.toLocaleLowerCase('tr');
  const eslesen = ekran.urunler.filter(u => aramaMetni(u).includes(aranan));
  const kategoriler = [...new Set(ekran.urunler.map(u => u.kategori).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  if (ekran.kategori !== 'hepsi' && !kategoriler.includes(ekran.kategori)) ekran.kategori = 'hepsi';

  kutu.innerHTML = ['hepsi'].concat(kategoriler).map(function (k) {
    const sayisi = k === 'hepsi' ? eslesen.length : eslesen.filter(u => u.kategori === k).length;
    return '<button type="button" class="cip" data-kategori="' + kacir(k) + '" aria-pressed="' + (ekran.kategori === k) + '">' +
      kacir(k === 'hepsi' ? 'Hepsi' : k) + ' <span class="say">' + sayisi + '</span></button>';
  }).join('');

  kutu.querySelectorAll('.cip').forEach(b => b.addEventListener('click', function () {
    ekran.kategori = this.dataset.kategori;
    ciz();
    document.querySelector('.cip[data-kategori="' + CSS.escape(ekran.kategori) + '"]').focus();
  }));
}

// Stok durumu: depolardan birinde bile sorun varsa onu söyler
function stokRozeti(u) {
  if (u.tukenen) return '<span class="rozet yok">' + ikon('yok') + u.tukenen + ' depoda tükendi</span>';
  if (u.azalan) return '<span class="rozet az">' + ikon('uyari') + u.azalan + ' depoda az kaldı</span>';
  if (!u.depo) return '<span class="rozet">' + ikon('stok') + 'Stok kaydı yok</span>';
  return '<span class="rozet iyi">' + ikon('tamam') + 'Stok yeterli</span>';
}

function kartlariCiz() {
  const yer = document.getElementById('liste');
  const urunler = gorunenUrunler();
  document.getElementById('sonuc').textContent = urunler.length + ' ürün gösteriliyor';

  if (urunler.length === 0) {
    yer.innerHTML = '<div class="tablo-kutu">' + bosHtml('Eşleşen ürün yok', 'Aramayı ya da kategoriyi değiştirip tekrar deneyin.') + '</div>';
    return;
  }

  // Düzenle / Sil: katalog okunduysa ve kullanıcı görevli değilse
  const islemVar = ekran.katalogVar && urunYetkisiVar();

  yer.innerHTML = '<div class="urun-izgara">' + urunler.map(function (u) {
    const ad = kacir(u.urun_adi);
    const islem = islemVar
      ? '<div class="kart-islem">' +
          '<button type="button" class="dugme kucuk" data-duzenle="' + ad + '" aria-label="' + kacir(markaliAd(u.urun_adi)) + ' ürününü düzenle">' + ikon('kalem') + '<span>Düzenle</span></button>' +
          '<button type="button" class="dugme kucuk sil" data-sil="' + ad + '" aria-label="' + kacir(markaliAd(u.urun_adi)) + ' ürününü sil">' + ikon('cop') + '<span>Sil</span></button>' +
        '</div>'
      : '';
    return '<article class="urun-kart">' +
      '<button type="button" class="kart-ana" data-urun="' + ad + '">' +
        urunGorseli(u.urun_adi, 'kart') +
        '<span class="kart-govde">' +
          (u.urun_marka ? '<span class="marka-yazi">' + kacir(u.urun_marka) + '</span>' : '') +
          '<span class="kart-ad">' + ad + '</span>' +
          (u.kategori ? '<span class="kart-kategori">' + kacir(u.kategori) + '</span>' : '') +
          '<span class="kart-satir">' +
            (u.fiyat != null ? '<span class="kart-fiyat">' + kacir(fiyatYaz(u.fiyat)) + '</span>' : '') +
            stokRozeti(u) +
          '</span>' +
          '<span class="kart-stok">' + (u.depo ? u.depo + ' depoda toplam ' : 'Toplam ') + sayi(u.toplam) + ' adet</span>' +
          '<span class="kart-alt-bosluk"></span>' +
          (u.tedarikci ? '<span class="kart-alt">' + firmaLogosu(u.tedarikci, 'kucuk') + kacir(u.tedarikci) + '</span>' : '') +
        '</span>' +
      '</button>' +
      islem +
    '</article>';
  }).join('') + '</div>';
}

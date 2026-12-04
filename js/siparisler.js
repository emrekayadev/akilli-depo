// siparisler.js — Tedarikçi siparişleri (SCRUM-17)
// Okuma: v_siparisler (siparis_id, siparis_tarihi, siparis_durumu, depo_adi, tedarikci_id, firma_adi,
//                      kalem_sayisi, toplam_adet, toplam_tutar, urun_ozeti)
// Yazma: Yeni sipariş -> siparisFormunuAc (ortak.js, SCRUM-44)
//        Teslim alındı -> siparis.siparis_durumu = 'Teslim Edildi' (SCRUM-45). Stoğu Ege'nin trigger'ı artırır.
//        İptal et      -> siparis.siparis_durumu = 'İptal' (sipariş silinmez)
// Siparişleri sadece giriş yapan görür: yönetici hepsini, görevli kendi deposununkileri (RLS, SCRUM-46).

iskeletiKur();

// Durum grupları: açık siparişte Teslim alındı / İptal et düğmeleri olur
const ACIK = ['Beklemede', 'Onaylandı', 'Hazırlanıyor'];
// Diğer sayfalardaki gibi "Hepsi" en başta
const FILTRELER = [
  { kod: 'hepsi', ad: 'Hepsi', uyar: () => true },
  { kod: 'acik', ad: 'Açık', uyar: s => ACIK.includes(s.siparis_durumu) },
  { kod: 'teslim', ad: 'Teslim alındı', uyar: s => s.siparis_durumu === 'Teslim Edildi' },
  { kod: 'iptal', ad: 'İptal', uyar: s => s.siparis_durumu === 'İptal' },
];
const DURUM_ROZETI = {
  'Beklemede': { sinif: 'az', ikon: 'saat' },
  'Onaylandı': { sinif: '', ikon: 'tamam' },
  'Hazırlanıyor': { sinif: '', ikon: 'stok' },
  'Teslim Edildi': { sinif: 'iyi', ikon: 'teslim' },
  'İptal': { sinif: '', ikon: 'yok' },
};

const ekran = { filtre: null, kullaniciSecti: false, siparisler: [] };

document.getElementById('yeni-siparis').innerHTML = ikon('arti') + '<span>Yeni sipariş</span>';
document.getElementById('yeni-siparis').addEventListener('click', function () { siparisFormunuAc(); });
document.getElementById('olcumler').innerHTML = [1, 2, 3].map(() => '<div class="olcum">' + yukleniyorHtml(2) + '</div>').join('');
document.getElementById('liste').innerHTML = yukleniyorHtml(6);

yenileDugmesi(yukle);
yukle();
document.addEventListener('veri-degisti', yukle);

// Kartlardaki Teslim alındı ve İptal et düğmeleri
document.getElementById('liste').addEventListener('click', function (e) {
  if (e.target.closest('[data-yeni-siparis]')) { siparisFormunuAc(); return; }
  const teslim = e.target.closest('[data-teslim]');
  const iptal = e.target.closest('[data-iptal]');
  const id = teslim ? teslim.dataset.teslim : iptal ? iptal.dataset.iptal : null;
  const s = id && ekran.siparisler.find(x => String(x.siparis_id) === id);
  if (!s) return;
  if (teslim) teslimAl(s); else iptalEt(s);
});

function durumRozetiYaz(durum) {
  const d = DURUM_ROZETI[durum] || { sinif: '', ikon: 'siparis' };
  return '<span class="rozet ' + d.sinif + '">' + ikon(d.ikon) + kacir(durum === 'Teslim Edildi' ? 'Teslim alındı' : durum) + '</span>';
}

async function yukle() {
  await oturumuGetir();
  const liste = document.getElementById('liste');

  // Siparişleri sadece giriş yapan görür
  if (!OTURUM.kullanici) {
    document.getElementById('olcumler').innerHTML = '';
    document.getElementById('cipler').innerHTML = '';
    document.getElementById('sonuc').textContent = '';
    liste.innerHTML = kilitliHtml('Siparişleri görmek için giriş yap',
      'Yönetici bütün siparişleri, depo görevlisi kendi deposunun siparişlerini görür.',
      '<button class="dugme birincil" type="button" id="siparis-giris">' + ikon('kilit') + '<span>Giriş yap</span></button>');
    document.getElementById('siparis-giris').addEventListener('click', function () { girisIste('Siparişleri görmek için giriş yap.'); });
    tedarikcileriGetir();   // yan menüdeki bağlantı durumu güncellensin
    return;
  }

  try {
    tedarikciSozu = null;
    const sonuc = await Promise.all([
      getirVarsa(db.from('v_siparisler').select('*').order('siparis_tarihi', { ascending: false })),
      tedarikcileriGetir(),
    ]);
    const veri = sonuc[0];

    if (veri === null) {
      document.getElementById('olcumler').innerHTML = '';
      document.getElementById('cipler').innerHTML = '';
      liste.innerHTML = '<div class="tablo-kutu">' +
        bosHtml('Sipariş listesi henüz hazır değil',
          'Siparişleri okumak için veritabanında v_siparisler View\'ı gerekiyor. Yeni sipariş açmak çalışıyor.') + '</div>';
      guncellemeYaz();
      return;
    }

    ekran.siparisler = veri;
    // Kullanıcı süzgeç seçmediyse: açık sipariş varsa onlar, yoksa hepsi
    if (!ekran.kullaniciSecti) ekran.filtre = veri.some(s => ACIK.includes(s.siparis_durumu)) ? 'acik' : 'hepsi';
    olcumleriCiz(veri);
    ciz();
    guncellemeYaz();
  } catch (hata) {
    hataGoster(liste, hata, yukle);
  }
}

function olcumleriCiz(veri) {
  const acik = veri.filter(s => ACIK.includes(s.siparis_durumu));
  const teslim = veri.filter(s => s.siparis_durumu === 'Teslim Edildi');
  const enEski = acik.slice().sort((a, b) => new Date(a.siparis_tarihi) - new Date(b.siparis_tarihi))[0];
  const gun = enEski ? Math.floor((Date.now() - new Date(enEski.siparis_tarihi)) / 86400000) : 0;

  const kart = (ikonHtml, ad, deger, alt) =>
    '<div class="olcum"><span class="ad">' + ikonHtml + kacir(ad) + '</span>' + deger + '<div class="alt">' + kacir(alt) + '</div></div>';

  document.getElementById('olcumler').innerHTML =
    kart(ikon('saat', 'kritik'), 'Açık sipariş', '<span class="deger">' + acik.length + '</span>',
      acik.length ? fiyatYaz(acik.reduce((t, s) => t + Number(s.toplam_tutar || 0), 0)) + ' tutarında, ' + sayi(acik.reduce((t, s) => t + Number(s.toplam_adet || 0), 0)) + ' adet bekleniyor' : 'Bekleyen sipariş yok') +
    kart(ikon('teslim', 'giris'), 'Teslim alınan', '<span class="deger">' + teslim.length + '</span>',
      teslim.length ? sayi(teslim.reduce((t, s) => t + Number(s.toplam_adet || 0), 0)) + ' adet stoğa girdi' : 'Henüz teslim alınan sipariş yok') +
    kart(ikon('siparis'), 'En eski açık sipariş', '<span class="deger">' + (enEski ? (gun === 0 ? 'Bugün' : gun + ' <small>gün</small>') : '—') + '</span>',
      enEski ? enEski.firma_adi + ', ' + enEski.depo_adi : 'Bekleyen sipariş yok');
}

function ciz() {
  // Durum çipleri
  const cipler = document.getElementById('cipler');
  cipler.innerHTML = FILTRELER.map(f =>
    '<button type="button" class="cip" data-filtre="' + f.kod + '" aria-pressed="' + (ekran.filtre === f.kod) + '">' +
      kacir(f.ad) + ' <span class="say">' + ekran.siparisler.filter(f.uyar).length + '</span></button>'
  ).join('');
  cipler.querySelectorAll('.cip').forEach(b => b.addEventListener('click', function () {
    ekran.filtre = this.dataset.filtre;
    ekran.kullaniciSecti = true;
    ciz();
    document.querySelector('.cip[data-filtre="' + ekran.filtre + '"]').focus();
  }));

  const filtre = FILTRELER.find(f => f.kod === ekran.filtre);
  const gorunen = ekran.siparisler.filter(filtre.uyar);
  document.getElementById('sonuc').textContent = gorunen.length + ' sipariş gösteriliyor';
  const yer = document.getElementById('liste');

  if (!ekran.siparisler.length) {
    yer.innerHTML = '<div class="tablo-kutu">' + bosHtml('Henüz sipariş yok',
      'Genel bakıştaki kritik ürünlerden ya da yönetici panelindeki önerilerden "Sipariş ver"e basarak ilk siparişi açabilirsin.',
      '<button type="button" class="dugme birincil" data-yeni-siparis>' + ikon('arti') + '<span>Yeni sipariş</span></button>' +
      '<a class="dugme" href="index.html">' + ikon('uyari') + '<span>Kritik ürünlere bak</span></a>') + '</div>';
    return;
  }
  if (!gorunen.length) {
    yer.innerHTML = '<div class="tablo-kutu">' + bosHtml('Bu durumda sipariş yok', 'Başka bir durum seç.') + '</div>';
    return;
  }

  yer.innerHTML = '<div class="siparis-liste">' + gorunen.map(function (s) {
    const f = TEDARIKCI[s.firma_adi] || {};
    const acik = ACIK.includes(s.siparis_durumu);
    const kisi = [f.yetkili_adi ? kacir(f.yetkili_adi) : '', f.telefon ? telefonLinki(f.telefon) : ''].filter(Boolean).join(', ');
    return '<article class="siparis-kart siparis-kayit' + (acik ? '' : ' kapali') + '">' +
      '<header class="siparis-bas">' + firmaLogosu(s.firma_adi) +
        '<div class="bilgi"><h2>' + kacir(s.firma_adi) + '</h2>' +
          '<span>Sipariş #' + s.siparis_id + ', ' + kacir(s.depo_adi) + ', ' + kacir(kisaTarih(s.siparis_tarihi)) + '</span></div>' +
        durumRozetiYaz(s.siparis_durumu) +
      '</header>' +
      '<div class="siparis-govde">' +
        '<p class="urun-ozeti">' + kacir(s.urun_ozeti || 'Ürün satırı yok') + '</p>' +
        '<dl class="siparis-rakam">' +
          '<div><dt>Ürün</dt><dd>' + sayi(s.kalem_sayisi || 0) + ' kalem, ' + sayi(s.toplam_adet || 0) + ' adet</dd></div>' +
          '<div><dt>Tutar</dt><dd>' + fiyatYaz(Number(s.toplam_tutar || 0)) + '</dd></div>' +
        '</dl>' +
      '</div>' +
      (acik
        ? '<footer class="siparis-alt">' +
            (kisi ? '<span class="siparis-kisi">' + ikon('telefon') + '<span>' + kisi + '</span></span>' : '<span></span>') +
            '<span class="siparis-eylem">' +
              '<button type="button" class="dugme kucuk sil" data-iptal="' + s.siparis_id + '">' + ikon('yok') + '<span>İptal et</span></button>' +
              '<button type="button" class="dugme kucuk birincil" data-teslim="' + s.siparis_id + '">' + ikon('teslim') + '<span>Teslim alındı</span></button>' +
            '</span>' +
          '</footer>'
        : '') +
    '</article>';
  }).join('') + '</div>';
}

// SCRUM-45: Teslim alındı -> sipariş durumu 'Teslim Edildi'; trigger her ürün için depoya giriş hareketi ekler
function teslimAl(s) {
  siparisDurumunuDegistir(s, {
    ust: 'Teslim al',
    soru: '<p class="form-aciklama"><b>' + kacir(s.depo_adi) + '</b> stoğuna şu ürünler giriş olarak eklenecek:</p>' +
      '<p class="urun-ozeti kutu">' + kacir(s.urun_ozeti || '') + '</p>' +
      '<p class="form-aciklama">Toplam ' + sayi(s.toplam_adet || 0) + ' adet. Teslim alınan sipariş sonradan değiştirilemez.</p>',
    dugme: 'Teslim alındı',
    sinif: 'birincil',
    yeniDurum: 'Teslim Edildi',
    bildirim: 'Teslim alındı (#' + s.siparis_id + '): ' + sayi(s.toplam_adet || 0) + ' adet ' + s.depo_adi + ' stoğuna girdi',
  });
}

function iptalEt(s) {
  siparisDurumunuDegistir(s, {
    ust: 'Siparişi iptal et',
    soru: '<p class="form-aciklama">' + kacir(s.firma_adi) + ' siparişi (#' + s.siparis_id + ', ' + fiyatYaz(Number(s.toplam_tutar || 0)) + ') iptal edilecek. ' +
      'İptal edilen sipariş tekrar açılamaz; sipariş silinmez, listede "İptal" olarak kalır.</p>',
    dugme: 'Siparişi iptal et',
    sinif: 'tehlike',
    yeniDurum: 'İptal',
    bildirim: 'Sipariş iptal edildi (#' + s.siparis_id + '): ' + s.firma_adi,
  });
}

async function siparisDurumunuDegistir(s, a) {
  if (!(await girisGerekli('Siparişi değiştirmek için giriş yapmalısın.'))) return;
  const d = pencereAc({
    ust: a.ust,
    baslik: s.firma_adi + ', #' + s.siparis_id,
    sinif: 'dar',
    govde: '<form class="form" novalidate>' + a.soru + formAlti(a.dugme, a.sinif) + '</form>',
  });
  const form = d.querySelector('form');
  form.querySelector('[type=submit]').focus();

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hatalariTemizle(form);
    gonderiliyor(form, true, 'Kaydediliyor');
    let sonuc;
    try {
      sonuc = await db.from('siparis').update({ siparis_durumu: a.yeniDurum }).eq('id', s.siparis_id).select('id');
    } catch (hata) { sonuc = { error: hata }; }
    if (sonuc.error || !sonuc.data || !sonuc.data.length) {
      gonderiliyor(form, false);
      formHatasi(form, hataMetni(sonuc.error || { code: '42501' }, 'siparis'));
      return;
    }
    d.close();
    bildir(a.bildirim);
    veriDegisti();
  });
}

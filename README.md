# Akıllı Depo — site

Veri Tabanı 2 dersi projesi: iki depolu bir stok, sipariş ve tedarikçi takip sistemi. Veritabanı Supabase (PostgreSQL), site düz HTML / CSS / JavaScript.

**Site:** https://emrekayadev.github.io/akilli-depo/

Ekip: Emre Kaya (site), Ege Çelebi (veritabanı)

## Nasıl açılır

Yukarıdaki linkten açılır. Bilgisayarda açmak için klasördeki `index.html` dosyasına çift tıklamak da yeterli. İki durumda da internet bağlantısı gerekir, çünkü veriler Supabase'den gelir.

Site veriyi sadece View'lardan **okur**: `v_depo_stok`, `v_kritik_urunler`, `v_hareket_gecmisi`, `v_tedarikci_ozet`, `v_urun_katalog`, `v_depo_listesi`, `v_ben`, `v_siparisler`, `v_depo_raporu`, `v_cok_cikan_urunler`, `v_hareketsiz_urunler`, `v_cok_urunlu_tedarikciler`.
Formlar tablolara **yazar**: `stok_hareketi` (giriş / çıkış), `urunler` (ürün ekleme, düzenleme, silme), `siparis` ve `siparis_detay` (sipariş açma, teslim alma, iptal).

## Sayfalar

| Sayfa | Ne gösterir | View | Jira |
| --- | --- | --- | --- |
| `index.html` (Genel bakış) | Özet şeridi, raf haritası (marka ve fiyatla), kritik ürün uyarı kutusu (fotoğraf, sipariş için tedarikçi yetkilisi ve telefonu), son hareketler | `v_depo_stok`, `v_kritik_urunler`, `v_hareket_gecmisi`, `v_tedarikci_ozet`, `v_urun_katalog` | SCRUM-26, SCRUM-33 |
| `stok.html` (Stok) | Depo seçmeli stok listesi (fotoğraf ve marka); arama, durum süzgeci, sıralama, stok seviye çubuğu, Excel'e indirme. **Giriş / çıkış kaydet** düğmesi | `v_depo_stok`, `v_urun_katalog` | SCRUM-29, SCRUM-36 |
| `urunler.html` (Ürünler) | Ürün kartları: fotoğraf, marka, kategori, fiyat, toplam stok, tedarikçi; kategori çipleri, arama, sıralama. **Yeni ürün**, kartlarda **Düzenle** ve **Sil** | `v_urun_katalog`, `v_depo_stok`, `v_tedarikci_ozet` | SCRUM-38, SCRUM-39 |
| `hareketler.html` (Hareketler) | Günlere göre stok hareketleri, en yeni üstte; ürün seçimi, depo ve giriş/çıkış süzgeci, toplamlar. **Giriş / çıkış kaydet** düğmesi | `v_hareket_gecmisi`, `v_urun_katalog` | SCRUM-31, SCRUM-36 |
| `siparisler.html` (Siparişler) | Tedarikçi siparişleri: durum çipleri (açık / teslim alındı / iptal), ürünler, tutar. **Yeni sipariş**, açık siparişte **Teslim alındı** ve **İptal et**. Sadece giriş yapan görür. | `v_siparisler` | SCRUM-44, SCRUM-45 |
| `raporlar.html` (Raporlar) | Depolardaki malın değeri, en çok çıkan 5 ürün, son 30 günde çıkışı olmayan ürünler (tablo), en az 3 ürün sağlayan tedarikçiler (tablo), Excel'e indirme | `v_depo_raporu` (Sorgu 5), `v_cok_cikan_urunler` (Sorgu 6), `v_hareketsiz_urunler` (Sorgu 7), `v_cok_urunlu_tedarikciler` (Sorgu 8) | SCRUM-49, SCRUM-52 |
| `tedarikciler.html` (Tedarikçiler) | Firma kartları: logo, yetkili, telefon, e-posta, şehir, web sitesi, ürünleri ve kritik stok sayısı. Kartın altında **Sipariş aç** (firmanın kritik ürünleri forma hazır gelir) | `v_tedarikci_ozet` (GROUP BY), `v_depo_stok` | — |
| `yonetici.html` (Yönetici paneli) | **Sadece yönetici hesabıyla giriş yapınca açılır** (menüde de sadece yöneticiye görünür). Durum özeti ve stok sağlığı, tedarikçiye göre sipariş önerileri (hazır sipariş e-postası, Excel'e indirme), depo karşılaştırması, en hareketli ürünler, tedarikçi risk tablosu. Sadece okur. | `v_depo_stok`, `v_kritik_urunler`, `v_hareket_gecmisi`, `v_tedarikci_ozet` | — |

**Hızlı arama:** her sayfada **Ctrl+K** (Mac'te **⌘K**) ya da yan menüdeki **Ara** kutusu. Ürün, tedarikçi, sayfa ve işlem (Giriş / çıkış kaydet, Yeni sipariş, Yeni ürün, tema, giriş/çıkış) aranır; Türkçe harf yazmadan da bulur ("kulaklik"). Ürün seçilince ürün paneli açılır, tedarikçi seçilince Tedarikçiler sayfası o firmayla açılır. Veri `v_urun_katalog` ve `v_tedarikci_ozet`'ten gelir.

**Yazdırma:** Raporlar sayfasındaki **Yazdır / PDF** düğmesi tarayıcının yazdırma penceresini açar; oradan PDF olarak kaydedilebilir. Yazdırırken menü ve düğmeler gizlenir, sayfanın üstüne site adı, yazdıran kişi ve tarih yazılır.

Her sayfada bir ürün adına tıklanınca sağdan **ürün paneli** açılır: fotoğraf, açıklama, fiyat, depolardaki stok, tedarikçinin iletişim bilgileri, hareket geçmişi. Panelde **Giriş / çıkış kaydet** ve **Ürünü düzenle** düğmeleri var.

## Giriş ekranı

Site giriş yapmadan açılmaz: girişsiz ziyaretçi her sayfada önce **giriş ekranını** görür. Giriş yapınca istediği sayfa açılır, **Çıkış yap** deyince giriş ekranına döner. Hesaplar Supabase Authentication'da açılır (SCRUM-41): yönetici iki depoyu da yönetir, depo görevlisi sadece kendi deposuyla çalışır.

- Girişsiz açmak gerekirse `js/ortak.js` içinde `GIRIS_ZORUNLU` değerini `false` yapmak yeterli.
- Bu ekran sadece sitenin görünümünü kapatır. Verinin girişsiz okunamaması için veritabanındaki girişsiz okuma izinlerinin (anon politikaları, SCRUM-57) de kaldırılması gerekir; bu Supabase tarafında yapılır.

## Canlı güncelleme

Bir ekranda kayıt yapılınca (giriş / çıkış, ürün, sipariş) açık olan diğer ekranlar kendiliğinden yenilenir ve "Başka bir ekranda … kaydedildi" bildirimi çıkar. Supabase Realtime'ın **broadcast** kanalı kullanılır: veritabanında ayar ya da tablo değişikliği gerekmez. Kanaldan sadece kaydın türü gider; her ekran veriyi yine View'lardan okur. Canlı güncelleme açıkken yan menüdeki yeşil nokta yavaşça atar. Sekme 2 dakikadan uzun arkada kaldıysa öne gelince veriler de tazelenir.

## Raf etiketi

Ürünler sayfasındaki **Etiket yazdır** düğmesi, listede o an görünen ürünler (kategori ve aramaya göre) için A4'e barkodlu raf etiketi basar: 3 sütun, 8 satır, kesme çizgili. Barkod, ürünün `barkod` alanından **Code 128** olarak çizilir (kütüphane kullanılmadan, `js/ortak.js`). Her üründen kaç etiket basılacağı ve fiyatın yazılıp yazılmayacağı seçilir.

## Telefona ekleme

Site linkten açılınca telefonda **Ana ekrana ekle** ile uygulama gibi eklenebilir (`manifest.webmanifest`, `ikon/`).

## Formlar ve giriş

Kayıt yapmak için giriş gerekir. Hesaplar Supabase Authentication'da açılır (SCRUM-41).

| Form | Tablo | Kim yapabilir (RLS) | Jira |
| --- | --- | --- | --- |
| Giriş / çıkış kaydet | `stok_hareketi` INSERT | Yönetici her depoya, görevli sadece kendi deposuna (`rolum()`, `depom()`) | SCRUM-36 |
| Yeni ürün, Düzenle | `urunler` INSERT / UPDATE | Sadece yönetici | SCRUM-38, SCRUM-39 |
| Sil | `urunler` DELETE | Sadece yönetici. Stoğu ya da hareket kaydı olan ürün silinemez (FOREIGN KEY) | SCRUM-39 |
| Sipariş aç (Genel bakıştaki kritik üründen, yönetici panelindeki öneriden ya da Siparişler sayfasından) | `siparis` INSERT, sonra `siparis_detay` INSERT | Yönetici her depoya, görevli kendi deposuna; `kullanici_id` = giriş yapan kişi | SCRUM-44 |
| Teslim alındı / İptal et | `siparis` UPDATE (`siparis_durumu`) | Aynı kural. "Teslim Edildi" olunca trigger (`siparis_teslim_al`) her ürün için depoya giriş hareketi ekler; teslim edilen ya da iptal edilen sipariş değiştirilemez | SCRUM-45 |

- Hareket formu depoları `v_depo_listesi`'nden alır ve kaydetmeden önce depodaki stoğun nasıl değişeceğini gösterir. Stok miktarını veritabanındaki trigger (`stok_hareketi_uygula`) günceller; yetersiz stokta trigger hata verir, site bu hatayı gösterir.
- Ürün formu veritabanındaki CHECK kurallarını önceden kontrol eder (kategori listesi, fiyat ≥ 0, kritik stok ≥ 0, barkod 8–13 rakam, barkod tekrar etmez). Veritabanı yine de reddederse hata ilgili alanın altında görünür.
- RLS izin vermezse UPDATE / DELETE hata vermez ama hiçbir satırı değiştirmez; site bunu "yönetici yetkisi gerekiyor" olarak gösterir.
- Yan menüde giriş yapan kişinin adı, rolü ve deposu görünür (`v_ben`). Görevliye ürün düğmeleri ve Yönetici paneli görünmez.
- Site girişsiz açılmaz (giriş ekranı). Veritabanındaki girişsiz okuma izinleri (anon okuma politikaları, SCRUM-57) kaldırılana kadar veri Supabase'den girişsiz de okunabilir.

- Sipariş formu önce `siparis` satırını açar, sonra ürün satırlarını ekler. Ürün satırları eklenemezse sipariş açıkta kalmasın diye "İptal" yapılır (silme yetkisi yok, sipariş silinmez).

## Supabase sorguları

Okuma: `db.from('<view>').select(...)`

- Depo seçimi: `.eq('depo_adi', depo)` (WHERE depo_adi = ...)
- Ürün seçimi: `.eq('urun_adi', urun)` (WHERE urun_adi = ...)
- Sıralama: `.order('olusturulma_tarihi', { ascending: false })` (ORDER BY ... DESC)

Yazma:

- `db.from('stok_hareketi').insert({ urun_id, depo_id, hareket_tipi, miktar })`
- `db.from('urunler').insert({...}).select('id')`
- `db.from('urunler').update({...}).eq('id', urun_id).select('id')`
- `db.from('urunler').delete().eq('id', urun_id).select('id')`

Arama, durum süzgeci ve tablo sıralaması gelen veri üzerinde sayfada yapılır.

## Ortak dosyalar (SCRUM-60)

- `css/stil.css`: bütün sayfaların görünümü (renkler, açık/koyu tema, menü, tablo, düğmeler, durum etiketleri, form penceresi)
- `js/ortak.js`: Supabase bağlantısı, yan menü, tema, giriş ekranı, canlı güncelleme, hızlı arama, ürün paneli, formlar, raf etiketi ve yardımcı fonksiyonlar
- `manifest.webmanifest`, `ikon/`: telefona uygulama gibi ekleme

Menüye yeni sayfa eklemek için `js/ortak.js` içindeki `SAYFALAR` listesine bir satır eklemek yeterli.

## Yönetici paneli

Önerilen sipariş miktarı = 2 × kritik seviye − mevcut stok (stoğu kritik seviyenin iki katına çıkarır). "Sipariş e-postası hazırla" düğmesi e-posta uygulamasında taslak açar, kendiliğinden göndermez.

## Görünüm ve erişilebilirlik (SCRUM-61)

- Telefon, tablet ve bilgisayarda düzgün görünür. Stok tablosu dar ekranda (1180 px altı) karta dönüşür, sıralama **Sırala** kutusundan seçilir. Çip satırları telefonda yana kaydırılır.
- Açık ve koyu temada bütün yazılar WCAG AA kontrast oranını geçer (en az 4.5:1).
- Klavyeyle gezilebilir: ilk Tab **İçeriğe geç** bağlantısını gösterir, başlık sırası h1 > h2 düzenindedir, hızlı aramada ok tuşları ve Enter çalışır.

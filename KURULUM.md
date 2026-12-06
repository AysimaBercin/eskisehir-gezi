# Fark Eder! Eskişehir: Kurulum

Gençlerin Eskişehir'de birbirine kafe önerdiği dinamik site.
Ön yüz: HTML + CSS + JavaScript (GitHub Pages). Veritabanı: Supabase.

## Dosyalar
- `index.html`, `hakkinda.html`: sayfalar
- `style.css`: tasarım (renkler en üstte)
- `script.js`: harita, öneriler, oylar, "Modunu seç"
- `config.js`: Supabase adresi ve anahtarı (boşsa örnek verilerle çalışır)
- `veritabani.sql`: tabloları ve güvenlik kurallarını kuran SQL

## Supabase kurulumu
1. https://supabase.com adresinde ücretsiz proje aç (bölge: Frankfurt / eu-central-1).
2. SQL Editor > New query: `veritabani.sql` dosyasının tamamını yapıştır, Run.
3. Project Settings > API: "Project URL" ve "anon / publishable" anahtarını `config.js` içine yaz.
   ("service_role" ya da "secret" anahtarını ASLA yazma.)

## Yerelde deneme
Klasörde `python3 -m http.server 8000` çalıştır, tarayıcıda http://localhost:8000 aç.

## Yayın
GitHub reposuna yükle, Settings > Pages > Branch: main, / (root) > Save.

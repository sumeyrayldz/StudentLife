# Firebase setup / Firebase kurulumu

## Türkçe

Firebase bağlantısı hazırlandı:

- Proje: `StudentLife` (`studentlife-sumey-2026-12-12`)
- Web uygulaması: `1:859887289106:web:8a9a42c689450f6cd2a9cb`
- E-posta/şifre Authentication sağlayıcısı etkinleştirildi.
- Cloud Firestore varsayılan veritabanı Frankfurt'ta (`europe-west3`) oluşturuldu.
- `firestore.rules` yayımlandı. Kullanıcılar yalnızca kendi `users/{uid}` alanlarındaki belgelere erişebilir.
- Web yapılandırması `.env.local` dosyasında. Bu dosya `.gitignore` ile Git dışında tutulur.

Geliştirme sunucusunu başlatmak için `npm run dev` komutunu kullan. Firebase CLI ile kuralları yeniden yayımlamak için:

```bash
firebase deploy --only firestore:rules --project studentlife-sumey-2026-12-12
```

Kullanıcı profili `users/{uid}` belgesine; bütçe, öğün, kilo, ders oturumu, görev ve hedef kayıtları `users/{uid}/{collection}/{recordId}` altına kaydedilir. Oturum açmış kullanıcı olmadan uygulama içi sayfalar açılmaz. Bütçe işlemleri ve ayarları, öğün/kilo kayıtları, çalışma oturumları, görevler ve haftalık hedefler Firestore CRUD akışlarına bağlıdır; Overview ve Reports bu kayıtlardan hesaplanır. `src/hooks/useUserRecords.ts` gerçek zamanlı kullanıcı verisi aboneliğini, `src/services/firestore_service.ts` ise CRUD yardımcılarını sağlar.

## English

Firebase is configured:

- Project: `StudentLife` (`studentlife-sumey-2026-12-12`)
- Web app: `1:859887289106:web:8a9a42c689450f6cd2a9cb`
- Email/password Authentication provider enabled.
- Default Cloud Firestore database created in Frankfurt (`europe-west3`).
- `firestore.rules` deployed. Users can access only documents under their own `users/{uid}` path.
- Web configuration is in `.env.local`, which is excluded from Git by `.gitignore`.

Start the development server with `npm run dev`. To redeploy Firestore rules with the Firebase CLI:

```bash
firebase deploy --only firestore:rules --project studentlife-sumey-2026-12-12
```

User profiles are stored at `users/{uid}`; budget, meals, weight, study sessions, tasks, and goals live under `users/{uid}/{collection}/{recordId}`. App pages require a signed-in user. Budget transactions/settings, meal and weight entries, study sessions, tasks, and weekly goals use Firestore CRUD; Overview and Reports derive their values from those records. `src/hooks/useUserRecords.ts` provides realtime user data subscriptions, and `src/services/firestore_service.ts` provides CRUD helpers.

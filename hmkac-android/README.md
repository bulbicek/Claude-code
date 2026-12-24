# Hmkáč – Android aplikácia

Rozhranie a prepis sú z priečinka `../hmkac` (pri zostavení sa skopírujú do APK). Natívne sú:

- `RecorderService` – nahrávanie v službe na popredí, preto pokračuje aj so zamknutým telefónom
- `MainActivity` – súbory, zdieľanie, ukladanie do Stiahnuté/Hmkac a skratka „Nahrať nápad“ (podržanie ikony)

Zostavenie: `./gradlew assembleRelease` (Android SDK, JDK 17+). Po zlúčení do predvolenej vetvy zostaví APK
workflow `.github/workflows/hmkac-apk.yml` a zverejní ho ako release `hmkac-apk`.

APK je podpísané kľúčom `keystore/hmkac.jks` (heslo `hmkacapp`), aby sa dali inštalovať aktualizácie. Kľúč je verejný,
preto APK inštalujte len z tohto repozitára.

Nápady sú v súkromnom úložisku aplikácie a odinštalovaním sa zmažú; dôležité si vopred vyexportujte.

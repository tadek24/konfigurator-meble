# Konfigurator mebli

Konfigurator 3D dla stolarza. Klient rysuje szafki na ścianie, dzieli je na wnęki, dobiera płyty i wyposażenie, a na końcu dostaje rysunek z wymiarami, listę okuć i listę formatek do cięcia. Bez cen.

## Uruchomienie

```
npm install
npm run dev      # podgląd na http://localhost:5173
npm run build    # wersja produkcyjna w folderze dist
```

**Vercel:** Add New → Project → wybierz to repozytorium → Deploy. Vercel sam rozpozna Vite, niczego nie trzeba ustawiać. Projekty zapisują się w przeglądarce klienta, nie ma bazy danych.

## Wysyłka zapytań do stolarza

Przycisk „Wyślij do stolarza” korzysta z funkcji `api/zapytanie.ts`, która działa na Vercelu i wysyła maile przez [Resend](https://resend.com). Żeby ją włączyć:

1. Załóż konto w Resend i utwórz klucz API.
2. W Vercelu wejdź w Settings → Environment Variables i dodaj:
   - `RESEND_API_KEY`: klucz z Resend
   - `EMAIL_STOLARZA`: adres, na który mają przychodzić zapytania
   - `EMAIL_NADAWCA` (opcjonalnie): np. `Konfigurator <zapytania@twojadomena.pl>`
3. Zrób ponowne wdrożenie (Deployments → Redeploy).

Bez własnej domeny Resend dostarcza maile tylko na adres, na który założono konto. Wtedy załóż je na adres stolarza. Z własną domeną zweryfikuj ją w Resend i ustaw `EMAIL_NADAWCA`.

Stolarz dostaje kontakt do klienta, uwagi, opis szafek, link do projektu, zdjęcie i listę formatek. Dopóki zmienne nie są ustawione, formularz informuje klienta, że wysyłka nie jest włączona. Formularz zbiera dane osobowe, więc na stronie powinna być też informacja o ich przetwarzaniu.

## Co zmienić pod siebie

| Co | Gdzie |
| --- | --- |
| Nazwa warsztatu i telefon | `src/firma.ts` |
| Adres, na który przychodzą zapytania | zmienna `EMAIL_STOLARZA` w Vercelu, opis niżej |
| Lista płyt | `src/data/plyty.txt`, jedna płyta w wierszu |
| Akcesoria i ich limity wymiarów | `src/model/katalog.ts` |
| Grupy kolorów płyt | `GRUPY` i `grupaKoloru` w `src/model/dekory.ts` |
| Reguły przycisku „Uwagi” | `src/model/kontrola.ts` |
| Gotowe układy i domyślne płyty | `src/model/szablony.ts` |
| Budowa korpusów, formatki, okucia | `src/model/czesci.ts` |
| Kolory i wygląd strony | `src/style.css` |

## Płyty

Katalog to 264 płyty ze strony [strefaplyt.pl](https://strefaplyt.pl/p/dla-meblarstwa-plyty-meblowe,46), stan na 15.12.2026. Nazwy, kody, kolekcje i grubości są przepisane, a kolory odczytane ze zdjęć dekorów. Rysunek drewna, betonu i tkanin jest generowany na podstawie tych kolorów, więc nie odwzorowuje konkretnego usłojenia.

Żeby pokazać prawdziwe dekory, wrzuć zdjęcia do `src/dekory` pod nazwą równą kodowi, np. `K003.jpg` albo `0190.webp`. Konfigurator użyje ich automatycznie. Zdjęcie powinno obejmować około 1 × 2 m płyty, ze słojami w pionie. Przed publikacją upewnij się, że masz zgodę producenta na użycie zdjęć.

## Założenia konstrukcyjne

Przed pierwszym zamówieniem sprawdź je ze swoją praktyką, wszystkie są w `src/model/czesci.ts`:

- wieńce między bokami, fronty nakładane, szczelina 3 mm
- w kuchni zamiast wieńca górnego pod blatem dwa trawersy 100 mm, szafki na nóżkach
- plecy i dna szuflad z HDF 3 mm, plecy nakładane
- szuflady na prowadnicach z boku, 13 mm luzu na stronę
- blat 38 mm, wysunięty 40 mm przed korpus
- szafka narożna: wieńce i półki z jednego kawałka z wyciętym narożem lub ściętym skosem, dwa kawałki pleców, front łamany albo ukośny
- ramię narożnej co najmniej o 200 mm dłuższe niż głębokość korpusu, domyślnie 900 × 900 mm w dolnych szafkach i 600 × 600 mm w górnych
- pod skosem wieniec, fronty i plecy są docinane, 5 mm luzu od skosu; blat kończy się klinem ściętym do skosu; narożna i drzwi przesuwne pod skos nie wchodzą
- drzwi pod skosem wiszą zawsze na wyższym boku; szersze niż 620 mm składają się na pół, chyba że doda się ściankę
- komin za szafką: półki, wieńce, plecy i blat dostają wycięcie z luzem 10 mm, szafka musi być głębsza od komina o co najmniej 60 mm
- wyspa ma z tyłu panel z płyty frontowej, blat może być wysunięty na hokery
- rozkrój: cięcie 4 mm, obcięty brzeg 10 mm, arkusze 2800 × 2070 mm (Mirror 2800 × 2050, Acrylic i Metal 2800 × 1300)
- zmywarka bez korpusu, między sąsiednimi szafkami

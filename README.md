# Konfigurator mebli

Konfigurator 3D dla stolarza. Klient rysuje szafki na ścianie, dzieli je na wnęki, dobiera płyty i wyposażenie, a na końcu dostaje rysunek z wymiarami, listę okuć i listę formatek do cięcia. Bez cen.

## Uruchomienie

```
npm install
npm run dev      # podgląd na http://localhost:5173
npm run build    # wersja produkcyjna w folderze dist
```

**Vercel:** Add New → Project → wybierz to repozytorium → Deploy. Vercel sam rozpozna Vite, niczego nie trzeba ustawiać. Aplikacja działa w całości w przeglądarce, nie ma serwera ani bazy danych.

## Co zmienić pod siebie

| Co | Gdzie |
| --- | --- |
| Nazwa warsztatu, e-mail, telefon | `src/firma.ts`. Po wpisaniu e-maila w podsumowaniu pojawi się przycisk „Wyślij do stolarza”. |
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
- zmywarka bez korpusu, między sąsiednimi szafkami

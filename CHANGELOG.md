# Unreleased

This release brings KosherZmanim up to date with KosherJava v3.1.0 (KosherJava/zmanim@61587a63).

### Breaking changes:

#### Behavior changes
* `ZmanimCalendar.isAssurBemelacha()` now throws an `IllegalStateException` (newly added to the exported errors) when a day
  boundary it needs can't be determined, such as in polar regions: sunset on *erev Shabbos* or *Yom Tov*, or *tzais* on
  *Shabbos* or *Yom Tov*. It used to throw a `NullPointerException`. Results are unchanged wherever the boundaries exist.
  Its `tzais` parameter is now typed `DateTime | null`.
* `ZmanimCalendar.getCandleLighting()` returns `null` when candle lighting would be before *plag hamincha* GRA (very short
  winter days).
* `ComprehensiveZmanimCalendar` returns `null` for *zmanim* that fall outside the day on very short polar days, instead of an
  invalid time:
  * `getMinchaGedola30Minutes()` and `getMinchaGedolaGRAFixedLocalChatzos30Minutes()` when the result is after sunset.
  * `getSofZmanShma3HoursBeforeChatzos()` and `getSofZmanTfila2HoursBeforeChatzos()` when the result is before sunrise.
  * `getFixedLocalChatzosHayom()` when fixed local *chatzos* is before sunrise or after sunset, along with the half-day
    *zmanim* based on it. Its return type is now `DateTime | null`.
  * `getBainHashmashosYereim18Minutes()`, `getBainHashmashosYereim16Point875Minutes()` and
    `getBainHashmashosYereim13Point5Minutes()` when the result is before *plag hamincha* GRA.
  * `getMinchaKetanaAteretTorah()`, `getPlagHaminchaAteretTorah()`, `getMinchaKetanaAhavatShalom()` and
    `getPlagAhavatShalom()` when the result is after sunset.
* `ComprehensiveZmanimCalendar.getMinchaGedolaGreaterThan30()` and `getMinchaGedolaAhavatShalom()` fall back to the regular
  *mincha gedola* when 30 minutes after *chatzos* is after sunset.
* The `SPACalculator` was largely rewritten to match the reference implementation more closely (the full 63-term nutation
  series, solarpositioning's ΔT estimate, and a bracketing search on days the Sun only just reaches the requested angle). Its
  times move by up to a few hundred milliseconds, and it now reports no event on polar days where it could return an incorrect
  time.

### Features:
* `GeoLocation` supports the elevation of the horizon at sunrise and at sunset, via a new constructor
  `new GeoLocation(name, latitude, longitude, elevation, horizonElevationAtSunrise, horizonElevationAtSunset, zoneId)` and
  `getHorizonElevationAtSunrise()` / `setHorizonElevationAtSunrise()`, `getHorizonElevationAtSunset()` /
  `setHorizonElevationAtSunset()`. Sunrise and sunset use the observer's height above that horizon
  (`getSunriseElevation()` / `getSunsetElevation()`). Both default to 0, which leaves results unchanged.
* The calculators cache sunrise, sunset, noon and midnight results, so a day's *zmanim* no longer repeat the same astronomical
  work. Cached results are only reused for identical inputs, so results are exactly the same as without caching. Caching is on
  by default and can be turned off with `AstronomicalCalculator.setUseResultCache(false)`. The `SPACalculator` and
  `MeeusCalculator` also reuse the parts of each day's calculation that are the same for every *zman*.

### Bug fixes:
* `NOAACalculator`, `MeeusCalculator`: check the Sun's position at solar midnight before reporting no event, so a *zman* the Sun
  only just reaches is no longer missed.
* Polar sunrises and sunsets near the date line stay on their own date.
* `YerushalmiYomiCalculator`: a Yom Kippur or Tisha B'Av on the first day of a cycle extension is counted, so no *daf* is lost
  (the cycle ending in 2172 used to lose Niddah 13).
* `DoubleUtils.toString()` matches Java's `Double.toString()` for every value, so the `getZmanimJson()` /
  `ZmanimFormatter.toJSON()` metadata and `GeoLocation.toString()` match KosherJava's: values below 0.001 or from 10,000,000
  up use Java's scientific notation (e.g. a longitude of -0.0005 is `"-5.0E-4"`, not `"-0.0005"`), and -0 is `"-0.0"`.
* `JewishDate`: the *molad* of Teves 3761, on December 12 of Gregorian year 0, can be calculated. Setting a Gregorian date
  before January 1, 0001 still throws.
* `Zman.toXML()` and `GeoLocation.toXML()` throw `UnsupportedError` with the message "This method is not supported.", not
  "This method is deprecated": they aren't deprecated in KosherJava, only unsupported here.
* `Zman.toString()` prints the *zman* as KosherJava's `Instant.toString()` does: in UTC, leaving out the fraction of a second
  when it is zero (`2025-12-17T19:33:20Z`, not `2025-12-17T19:33:20.000Z` or `2025-12-17T14:33:20.000-05:00`).
* `new ZmanimFormatter(timeFormat, dateTimeFormatter, zoneId)` with an empty `dateTimeFormatter` is no longer mistaken for
  `new ZmanimFormatter(zoneId)`, which ignored `timeFormat` and `zoneId`.

# v0.10.0

This release brings KosherZmanim up to date with newer KosherJava commits (the v3.0 modernization - KosherJava/zmanim@519ad42f).

### Breaking changes:

#### Build changes
* The browser bundle (`dist/kosher-zmanim.iife.min.js`) now targets ES2020 instead of ES2017, because the code uses `BigInt`
  literals. It no longer loads in browsers without ES2020 support (roughly, before Chrome 80, Firefox 74 or Safari 14).

#### Removed:
* The deprecated `GeoLocationUtils` class has been removed.
* The `Time` class has been removed. Durations are now Luxon `Duration`s.
* `ComprehensiveZmanimCalendar`: The deprecated misspelled `getBainHasmashos*` aliases and
  `getSofZmanTfilahAteretTorah()` have been removed.
  Use the correctly-spelled `getBainHashmashos*` and `getSofZmanTfilaAteretTorah()`.
* `ComprehensiveZmanimCalendar`: Removed deprecated methods:
  - `getSofZmanShmaKolEliyahu()`
  - `getSofZmanShmaFixedLocal()`
  - `getSofZmanTfilaFixedLocal()`
  - `getTzaisGeonim3Point65Degrees()`
  - `getTzaisGeonim3Point676Degrees()`
  - `getFixedLocalChatzosBasedZmanim()`
* Unused polyfills have been removed from `src/polyfills/Utils.ts`:
  * `TimeZone.getRawOffset()`  
    This was no longer used anywhere. In addition, it returned a sign-inverted offset for every zone that observes DST
    (`Australia/Sydney` came back as `-10` hours, `America/New_York` as `+4`).  
    Use Luxon directly: `DateTime.fromObject({ year, month: 1, day: 1, zone }).offset` and the July equivalent, taking
    the lesser of the two.
  * `TimeZone.getOffset()`  
    Use Luxon's `Info.normalizeZone(zone).offset(millis)`, which is all it wrapped (note Luxon returns minutes, not
    milliseconds).
  * `TimeZone.getDSTSavings()`.  
    Use Luxon's `Info.hasDST(zone)` instead.
  * The `Calendar` month constants (`JANUARY`…`DECEMBER`) and the field constants `DATE`, `MONTH` and `YEAR`.  
    Nothing referenced them once `JewishDate`'s Gregorian side became a Luxon `DateTime`, and the field constants were
    only ever meaningful with Java's `Calendar.get(field)`, which is not ported.  
    The day-of-week constants (`SUNDAY`…`SATURDAY`) remain; those are what `JewishCalendar` compares against.
* `ComprehensiveZmanimCalendar.getTzaisGeonim5Point88Degrees()` and its `ZENITH_5_POINT_88` constant have been removed,
  as have the protected `ZENITH_3_POINT_65` and `ZENITH_3_POINT_676` constants.
* `ZmanimFormatter.XSD_DATE_FORMAT` has been removed.
* The public no-op instance method `AstronomicalCalculator.AstronomicalCalculator()` (a mis-ported Java constructor) has
  been removed; it is now the class constructor.
* The CJS output has been removed.

#### Changes
* `ComplexZmanimCalendar` has been renamed to `ComprehensiveZmanimCalendar`.
* The `Parsha` spelling has gone back to `Parshah` everywhere, matching KosherJava again and reversing the v0.5.0
  rename.  
  This covers the exported `Parshah` constant and the `JewishCalendar` and `HebrewDateFormatter` methods listed under
  *Renamed methods* below.
* `Parshah` is no longer a TypeScript `enum`. It is now a frozen object with the same members, numeric values and
  value-to-name reverse mapping (`Parshah[1] === 'BERESHIS'`), plus a `Parshah` type for the values, so existing code
  keeps working.
* `JewishCalendar.parshalist` was renamed to `JewishCalendar.parshahList`.
* `HebrewDateFormatter.formatParshah()` and `formatSpecialParshah()` now return `string | null`. As in KosherJava,
  they return `null` for a parshah missing from a custom list set with `setTransliteratedParshiyosList()`, where they
  used to return `''`. With the default lists, a week with no parshah still gives `''`.
* `Zman`'s members are now private, with Java's getters and setters: `getZman()` / `setZman()`, `getLabel()` /
  `setLabel()`, `getDuration()` / `setDuration()`, `getDescription()` / `setDescription()` and `getGeoLocation()` /
  `setGeoLocation()`.
  Code that read or assigned `zman.zman`, `zman.label`, `zman.duration`, `zman.description` or `zman.geoLocation`
  directly has to go through the getters/setters.  
  `label` is now `string | undefined` rather than `string | null`.
* The UMD bundle has been replaced with an IIFE bundle.  
  The browser build is now `dist/kosher-zmanim.iife.min.js`, not `dist/kosher-zmanim.min.js`.
* The minimum supported Node version is now `^22.12.0 || ^24.11.0 || ^26.13.0`.

#### Temporal hours are now `Duration`s

Every method that returned a *shaah zmanis* / temporal hour as a `number` of milliseconds now returns a Luxon
`Duration`, mirroring KosherJava's `long` → `java.time.Duration` change. This covers
`AstronomicalCalendar.getTemporalHour()` and every `getShaahZmanis*()` on `ZmanimCalendar` and
`ComprehensiveZmanimCalendar`. They return `null` when the calculation cannot be completed, as before.
`Zman`'s duration member changed to `Duration` to match, and `ZmanimFormatter` formats it accordingly.
`Zman.toString()` prints it as KosherJava's `Duration.toString()` does (`PT1H2M`), not as a number of milliseconds.

#### Renamed methods

**`AstronomicalCalendar`:**

* `getDate()` / `setDate()` → `getLocalDate()` / `setLocalDate()`.  
  `setLocalDate()` accepts a Luxon `DateTime` only, where `setDate()` also took a `Date`, an ISO string or a
  milliseconds number. `getZmanimJson()`'s `date` option still accepts all four and normalizes them itself.
* `getDateFromTime()` → `getInstantFromTime()`
* `getLocalMeanTime()` now takes the local wall-clock time as a `DateTime` rather than a number of hours, and returns a
  non-nullable `DateTime`.
* `getSunLowerTransit()` has been removed; use `getSolarMidnight()`.

**`ZmanimCalendar`:**

* `getAlosHashachar()` → `getAlos16Point1Degrees()`
* `getTzais()` → `getTzaisGeonim8Point5Degrees()`
* `getAlos72()` / `getTzais72()` → `getAlos72Minutes()` / `getTzais72Minutes()`
* `getShaahZmanisGra()` → `getShaahZmanisGRA()`
* `getShaahZmanisMGA()` → `getShaahZmanis72Minutes()`
* `getSofZmanShmaMGA()` / `getSofZmanTfilaMGA()` → `getSofZmanShmaMGA72Minutes()` / `getSofZmanTfilaMGA72Minutes()`
* `getMinchaGedola()` / `getMinchaKetana()` / `getPlagHamincha()` → `getMinchaGedolaGRA()` / `getMinchaKetanaGRA()` /
  `getPlagHaminchaGRA()`
* `getChatzos()` → `getChatzosHayom()`, and `getChatzosAsHalfDay()` → `getChatzosHayomAsHalfDay()`
* `getElevationAdjustedSunrise()` / `getElevationAdjustedSunset()` → `getSunriseBasedOnElevationSetting()` /
  `getSunsetBasedOnElevationSetting()`
* `isAssurBemlacha()` → `isAssurBemelacha()` (spelling)

**`ComprehensiveZmanimCalendar`:**

* `getAlos60/90/96/120()` and `getTzais50/60/90/96/120()` gained a `Minutes` suffix — `getAlos60Minutes()`,
  `getTzais50Minutes()`, etc.
* `getTzaisGeonim4Point61Degrees()` → `getTzaisGeonim4Point66Degrees()` and `getTzaisGeonim4Point37Degrees()` →
  `getTzaisGeonim4Point42Degrees()`.  
  The underlying zeniths were adjusted at the same time, so these return slightly different times, not just a new name.
  `ZENITH_4_POINT_61` / `ZENITH_4_POINT_37` became `ZENITH_4_POINT_66` / `ZENITH_4_POINT_42`.
* `getFixedLocalChatzos()` → `getFixedLocalChatzosHayom()`
* `getMinchaGedolaGreaterThan30()` now takes the *mincha gedola* to compare against as an argument.
  `getMinchaGedolaBaalHatanyaGreaterThan30()` has been removed; a new `getMinchaGedolaGRAGreaterThan30()` has been
  added.
* `getShaahZmanisAlos16Point1ToTzais3Point7()` / `…3Point8()` →
  `getShaahZmanisAlos16Point1DegreesToTzaisGeonim3Point7Degrees()` / `…3Point8Degrees()`.
* `getSofZmanShmaAlos16Point1ToTzaisGeonim7Point083Degrees()` / `getPlagAlos16Point1ToTzaisGeonim7Point083Degrees()` →
  `getSofZmanShmaAlos16Point1DegreesToTzaisGeonim7Point083Degrees()` /
  `getPlagAlos16Point1DegreesToTzaisGeonim7Point083Degrees()`.
* `getShaahZmanis72Minutes()`, `getSofZmanShmaMGA72Minutes()`, `getSofZmanTfilaMGA72Minutes()`,
  `getTzaisGeonim8Point5Degrees()`, and `getZmanisBasedOffset()` moved up to `ZmanimCalendar`. They are still inherited,
  so callers are unaffected.
* `ZENITH_1_POINT_583` was moved to `ZmanimCalendar`.

**`AstronomicalCalculator`:**

* `adjustZenith(zenith, elevation)` now takes the date as a third argument -
  `adjustZenith(zenith, elevation, localDate)`, so it can apply the date-based apparent solar radius.  
  Custom calculator subclasses and direct callers need updating.

**`JewishDate`** — the Gregorian side is now a Luxon `DateTime` instead of loose integer fields:

* `getDate()` / `setDate()` → `getLocalDate()` / `setGregorianDate()`
* `getGregorianYear()` / `getGregorianMonth()` / `getGregorianDayOfMonth()` and their setters have been removed. Read
  the components off `getLocalDate()`.
* `forward()` / `back()` → `plusDays()` / `minusDays()`, alongside new `plusMonths()` / `minusMonths()` /
  `plusYears()` / `minusYears()`.
* The public `getLastDayOfGregorianMonth()` and `isGregorianLeapYear()` are gone — the first is now private, the second
  was
  dropped outright. The private static `getDaysInJewishMonth()` and `getLastDayOfGregorianMonth()` take `(year, month)`
  rather
  than `(month, year)`; the public no-argument `getDaysInJewishMonth()` is unchanged.
* `isJewishLeapYear(year)` is now public.

**`JewishCalendar`:**

* `getMoladAsDate()` → `getMoladAsInstant()`
* `getParsha()` / `getUpcomingParsha()` → `getParshah()` / `getUpcomingParshah()`, and the exported `Parsha` enum is now
  `Parshah` (its members are unchanged).

**`Daf`:**

* The deprecated misspelled `getYerushlmiMasechtos()`, `getYerushlmiMasechtosTransliterated()`,
  `getYerushlmiMasechtaTransliterated()`, and `setYerushlmiMasechtaTransliterated()` have been removed. Use the
  `Yerushalmi` spellings.
* `setMasechtaTransliterated()` and `setYerushalmiMasechtaTransliterated()` are now instance methods, as in KosherJava,
  instead of static ones: call them on a `Daf` (`daf.setMasechtaTransliterated(…)`). They still replace the list
  shared by every `Daf`.

**`HebrewDateFormatter`:**

* `formatParsha()` / `formatSpecialParsha()` → `formatParshah()` / `formatSpecialParshah()`
* `getTransliteratedParshiosList()` / `setTransliteratedParshiosList()` → `getTransliteratedParshiyosList()` /
  `setTransliteratedParshiyosList()`

**`GeoLocation`:**

* `getTimeZone()` / `setTimeZone()` → `getZoneId()` / `setZoneId()`, matching KosherJava's move to `ZoneId`.
* `getLocalMeanTimeOffset()` now takes the instant to compute the offset for, and is DST-aware.
  `getAntimeridianAdjustment()` likewise takes an instant.
* The `(name, latitude, longitude, elevation, zoneId)` constructor now requires the `zoneId`. Previously
  `new GeoLocation(name, lat, lon, elevation)` compiled, but silently set the elevation to 0 and used the elevation as
  the zone ID; it now throws an `IllegalArgumentException`.

**`ZmanimFormatter`:**

* `getTimeZone()` / `setTimeZone()` → `getZoneId()` / `setZoneId()`
* `getDateFormat()` / `setDateFormat()` → `getDateTimeFormatter()` / `setDateTimeFormatter()`
* `getXSDateTime()` → `formatXSDateTime()`
* `formatDecimal()` and the `DECIMAL_FORMAT`, `HOUR_MILLIS` and `MINUTE_MILLIS` constants have been removed.

#### Behavior changes

* Daf Yomi Yerushalmi cycle boundaries and the handling of skipped days have been fixed (KosherJava #268). Dafim near a
  cycle boundary may differ from previous versions.
* `getLocalMeanTime()` is now purely longitude-based, with no DST term. Fixed-local-chatzos based zmanim shift
  accordingly.
* `JewishDate.setJewishDate()` now throws an `IllegalArgumentException` when the day of month is past the end of that
  month,
  where it used to silently clamp a 30 to 29 in a 29-day month. `validateJewishDate()`'s error messages also report the
  actual
  month length and month name.
* Sunrise and sunset now use the Sun's apparent semi-diameter for the date (see *Features* below) rather than a fixed
  16&prime;,
  so they — and every zman derived from them — shift slightly through the year. In Lakewood the change runs from about
  -1.6 s in early January to +1.6 s in early July; at high latitudes it is larger (about -4.7 s to +6.2 s in Reykjavik).
  Call `setUseApparentSolarRadius(false)` on the calculator for the old behavior.
* `ZmanimFormatter.toJSON()` (and therefore `getZmanimJson()`) output: `metadata.type` is now
  `com.kosherjava.zmanim.ComprehensiveZmanimCalendar`, and every getter renamed above renames its key in `Zmanim`.
* `AstronomicalCalendar.getSunriseSolarDipFromOffset()` / `getSunsetSolarDipFromOffset()` now match KosherJava: they
  return `NaN` rather than `null` when the dip cannot be calculated (and `0` for an offset of 0 minutes), and
  `getSunsetSolarDipFromOffset()` searches in 0.0001&deg; steps rather than 0.001&deg;. Both now step with plain
  floating-point addition, as KosherJava does, instead of exact decimals, so the returned value carries the same
  rounding drift as KosherJava's (e.g. `16.099999999975818` rather than `16.1`). The `big.js` dependency has been
  removed.
* `ZmanimFormatter.formatXSDateTime()` now writes a zero offset as `Z` rather than `+00:00`, matching KosherJava's
  `yyyy-MM-dd'T'HH:mm:ssXXX` pattern.
* `ZmanimCalendar.isAssurBemelacha()` only throws for a missing sunset when candle lighting applies that day, as in
  KosherJava. It used to throw whenever sunset could not be calculated.
* `new JewishDate(0)` (a molad of 0) now throws an `IllegalArgumentException`, as in KosherJava, instead of silently
  falling back to today's date.
* Several exception messages in `JewishDate` and `YerushalmiYomiCalculator` now match KosherJava's wording.
* `Zman.compareDateOrder()` and `compareDurationOrder()` no longer treat a zman at the epoch (1970-01-01T00:00:00Z) as
  missing.
* The `Zman` comparators accept a `null` `Zman`, as KosherJava's do: `compareDateOrder()` and `compareDurationOrder()`
  sort it last and `compareNameOrder()` sorts it first. They used to throw a `TypeError`.
* `ZmanimFormatter.toJSON()` no longer drops durations of 1 second or less.
* `GeoLocation.toString()` now starts with a newline and prints whole numbers with a trailing `.0` (`40.0`), as in
  KosherJava. `Zman.toString()` indents the nested location accordingly. Its "Timezone Display Name" line is now the
  zone's generic English name ("Eastern Time"), as in KosherJava. It used to be the name for the current date in the
  default locale ("Eastern Daylight Time").
* `GeoLocation` now throws an `IllegalArgumentException` for an unknown time zone ID, much as KosherJava's
  `ZoneId.of()` does. This covers the constructor, `setZoneId()` and `getZmanimJson()`'s `timeZoneId`. A typo such as
  `America/New_Yrok` used to be accepted silently, and every zman then came out as an invalid `DateTime`.
* `AstronomicalCalendar.setLocalDate()` (and so `getZmanimJson()`'s `date`) now throws an `IllegalArgumentException`
  for an invalid `DateTime`, such as one parsed from an unparseable string. KosherJava's `LocalDate` cannot be invalid.
  `getZmanimJson({ date: 'not-a-date' })` used to return `"date": "Invalid DateTime"` with every zman `"N/A"`.
* `Zman.toString()` prints a missing label, zman, duration or description as `null`, as KosherJava does. It used to
  print `undefined`.
* `ZmanimCalendar.isAssurBemelacha()` throws a `NullPointerException` for a `null` `tzais` on a day when melacha
  is prohibited, as KosherJava does. It used to return `false`.
* `GeoLocation.equals()` treats a latitude, longitude or elevation of `0` and `-0` as different, as KosherJava's
  `Double.compare()` does. It also no longer treats an instance of a `GeoLocation` subclass as equal to a `GeoLocation`,
  as KosherJava compares `getClass()`.
* `Zman.compareNameOrder()` sorts a zman with no label before one labelled `''`, as KosherJava's `NAME_ORDER` does. It
  used to treat the two as equal.
* `getZmanimJson()` now takes the date at the location (`timeZoneId`) rather than on the host. With no `date`, it uses
  today in `timeZoneId`, as `new ZmanimCalendar(geoLocation)` does; a `Date`, epoch milliseconds or an ISO string is
  read in `timeZoneId`. It used to use the host's zone, so a server in another zone could calculate for the wrong day
  near midnight. A Luxon `DateTime` is still used in its own zone.

### Features:

* `getZmanimJson()`: Replaced the `complexZmanim` option with a `comprehensiveZmanim` option.  
  This matches the change from `ComplexZmanimCalendar` to `ComprehensiveZmanimCalendar`.
* Two new, more accurate calculators: `SPACalculator` (the NREL Solar Position Algorithm) and `MeeusCalculator` (Jean
  Meeus' method).  
  Both support `setApplyDeltaT()`; `SPACalculator` also takes `setPressure()`, `setTemperature()` and
  `setDeltaTOverride()`.
* `AstronomicalCalculator` and the `IllegalArgumentException` / `NullPointerException` / `UnsupportedError` polyfills
  are now exported from the package entry point.
* Solar position: `AstronomicalCalculator.getSolarElevation()`, `getSolarAzimuth()` and `getTimeAtAzimuth()`.
  `SunTimesCalculator` does not implement them and throws `UnsupportedError`.
* `NOAACalculator` now applies atmospheric refraction adjustments to solar elevation.
* `AstronomicalCalculator`: the Sun's apparent semi-diameter, which varies with the Earth-Sun distance over the year
  (about 0.2711&deg; near perihelion and 0.2622&deg; near aphelion, against the conventional 16&prime; ≈ 0.2666&deg;),
  is now
  used for sunrise and sunset by default. `getApparentSolarRadius(date)` exposes the value, and
  `isUseApparentSolarRadius()` / `setUseApparentSolarRadius()` toggle it; `setSolarRadius()` switches it off implicitly.
* `AstronomicalCalendar.getTimeAtAzimuth90Or270()`, for the due-east and due-west crossings.
* `ZmanimCalendar`: added `getChatzosHalayla()`, `getSofZmanAchilasChametz()` and `getSofZmanBiurChametz()`, and the
  protected `getSunriseBaalHatanya()` / `getSunsetBaalHatanya()` for subclasses.
* `ComprehensiveZmanimCalendar`: added `getShaahZmanisAlos16Point1DegreesToTzaisGeonim7Point083Degrees()`,
  `getMisheyakir12Point85Degrees()` and the polar-region zmanim `getPolarSunriseBenIshChai()`,
  `getPolarSunsetBenIshChai()`, `getPolarPlagHaminchaBenIshChai()`, `getPolarStartOfDayTeshuvosVehanhagos()` and
  `getPolarPlagHaminchaTeshuvosVehanhagos()`.
* `JewishCalendar`: added `getTekufaAsInstant()`, `getTekufasTishreiElapsedDays()` and `isTonightMutarBemelacha()`;
  `HebrewDateFormatter` gained `formatTekufaName()`, `getHebrewMonthList()` and `setHebrewMonthList()`.
* `HebrewDateFormatter` now uses literal Hebrew characters instead of Unicode escapes.

### Deprecated:

* `SunTimesCalculator` is deprecated. It is the least accurate calculator in the library by roughly an order of
  magnitude, and does not implement solar elevation, solar azimuth, or time-at-azimuth. There are no plans to remove it.
  Prefer `SPACalculator`, `MeeusCalculator`, or the default `NOAACalculator`.

### Bug fixes:

* `Daf`: the transliterated Bavli and Yerushalmi masechtos lists had *Sanhedrin* and *Shevuos* swapped relative to the
  Hebrew lists and KosherJava, so e.g. the transliterated Daf Yomi Bavli read "Shevuos" throughout *Sanhedrin* (from
  2024-12-19). The Bavli list was broken in v0.9.0, whose entry below describes the change as a *Makkos*/*Sanhedrin*
  switch; it actually swapped *Sanhedrin* and *Shevuos*.
* `YomiCalculator.getDafYomiBavli()` returned the wrong daf throughout the 7th cycle (1968-01-31 to 1975-06-23). The
  cycle number was computed with float division instead of Java's integer division, so it was never `<= 7` and
  *Shekalim* kept 22 blatt instead of 13, shifting every daf from *Shekalim* onward (e.g. 1970-01-01 gave *Taanis* 25
  instead of *Megillah* 4).

# v0.9.0

### Breaking changes:

* `Daf.masechtosBavliTransliterated`: The order of `Makkos` and `Sanhedrin` have been switched.
* `Daf`: All methods with `Yerushlmi` have been renamed to `Yerushalmi`.
* `ComplexZmanimCalendar`: All methods with `BainHasmashos` has been renamed to `BainHashmashos`.
* `ComplexZmanimCalendar.getSofZmanAchilasChametz*()` methods return `null` if it's not Erev Pesach.

### Deprecated

* `ComplexZmanimCalendar.getSofZmanTfilahAteretTorah()`: A new method spelled
  `ComplexZmanimCalendar.getSofZmanTfilaAteretTorah()` has been added.
* A number of methods have been deprecated for various reasons. See the corresponding JSDocs.

# v0.8.0

KosherZmanim should now be up to date with KosherJava v2.1.0.

### Breaking Changes:

* The class name strings have been changed to match the new package path of KosherJava (`com.kosherjava.zmanim.*`).
* The `GeoLocationUtils` class has been marked as deprecated, and will be removed in a future version.

### Features:

* Add the Yereim's bain hashmashos.
* Allow changing transliterated masechtos' names.

# v0.7.0

### Breaking Changes:

* Some of the names and types of members of the `Zman` class have been changed.

# v0.6.0

### Breaking Changes:

* Moment and Moment Timezone have been replaced with [Luxon](https://moment.github.io/luxon/index.html).  
  Any methods that previously took `Moment` instances as arguments now take Luxon class instances.
* `AstronomicalCalendar.getTimeOffset()` has been changed to a static method.

# v0.5.0

### Breaking Changes:

* The spelling has changed from `Parshah` to `Parsha`.
* `JewishCalendar.getParshahIndex()` has been renamed to `JewishCalendar.getParsha()`.
* The signatures for `HebrewDateFormatter.getTransliteratedParshiosList()` and
  `HebrewDateFormatter.getTransliteratedParshiosList()` have changed.

# v0.4.0

### Breaking Changes:

* The default calculator is now NOAA (af66119d).
* Options for formatting years ending in מנצפ״ך (af66119d).  
  The default is now using non-final form for years ending in מנצפ״ך,
  so that 5780 will be default format as תש״פ, while it can optionally
  be set to format it as תש״ף.
* Removed `KosherZmanim.getZmanimXML()`.

# v0.3.1

### Bug fixes

* Fixed the UMD bundle and example for the new API.

# v0.3.0

### Breaking Changes:

* `KosherZmanim` is no longer an instantiable class, and the classes are no longer exported under `KosherZmanim.lib.*`.
  Instead, everything is exported as named exports. See the Usage section in the [README](./README.md) for more details.
* Default exports have been converted to named exports.
* `KosherZmanim.getZmanimXML()` and `ZmanimFormatter.toXML()` have been deprecated.
* Fixes based on KosherJava updates may have breaking changes. For example, `ZmanimCalculator` was removed. See
  KosherJava for more details.

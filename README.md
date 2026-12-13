## This project is at an alpha stage.

Things will break, and APIs might change. Be cautious using this in production.
Additionally, not all methods have been tested for accuracy.

# Introduction
Kosher Zmanim is a TS/JS port of the [KosherJava](https://github.com/KosherJava/zmanim) library.

# Installation
**NPM:**
```
npm install kosher-zmanim
```

**Browser (standalone IIFE bundle):**
```html
<script src="https://unpkg.com/kosher-zmanim/dist/kosher-zmanim.iife.min.js"></script>
```

This is a self-contained IIFE bundle that exposes a global `KosherZmanim` object.

It is highly recommended that you pin the version (e.g. `https://unpkg.com/kosher-zmanim@0.10.0/dist/kosher-zmanim.iife.min.js`),
so updates don't break your app.

# Usage and Documentation
This package is published as ES modules only (`"type": "module"`); there is no CommonJS build.

#### Importing
**ES6 modules / TypeScript:**
```javascript
import * as KosherZmanim from "kosher-zmanim";
```
Or:
```javascript
import { ComprehensiveZmanimCalendar, getZmanimJson } from "kosher-zmanim";
```

The package entry (`dist/kosher-zmanim.js`) is unbundled ESM — the source module tree is preserved so
your bundler can tree-shake at file granularity. Luxon is a runtime dependency that your
bundler resolves from `node_modules`.

**Browser (standalone IIFE bundle):**

When loaded via the `<script>` tag shown above, a global `KosherZmanim` object is exposed.

#### Library Usage:
The KosherJava library has been ported to JS, following the original API as close as possible.
The classes are exposed as named exports. You can instantiate or extend those classes as necessary, the same way you would in Java.

```javascript
const zmanimCalendar = new KosherZmanim.ZmanimCalendar();
```

See the [KosherJava API documentation](https://kosherjava.com/zmanim/docs/api/index.html?overview-summary.html) for more details.

> **Note about the JSDocs**
> The JSDoc comments are copied verbatim from KosherJava's JavaDocs, so that the two stay easy to diff as
> KosherJava changes. They therefore describe the *Java* API, and may not match KosherZmanim usage: they refer
> to Java types (`Instant`, `LocalDate`, `Duration`, `java.util.*`) where this library returns Luxon
> `DateTime`/`Duration`, their code samples are Java, and they occasionally name a member that KosherZmanim
> does not have (see the list below). Where a JSDoc and this README disagree, the README is authoritative.

#### Simple usage
Alternatively, there is a `getZmanimJson()` utility method.

```javascript
const zmanim = KosherZmanim.getZmanimJson(options);
```

Check out the [demo](https://behindthemath.github.io/KosherZmanim/), and look at the [code](./docs/index.html) to see an example of how it's used.

##### `options` object
The `options` object has the following structure and defaults:
```
{
    date: Date | string | number | DateTime = new Date(), // read in timeZoneId; a DateTime keeps its own zone
    timeZoneId: string
    locationName?: string,
    latitude: number,
    longitude: number,
    elevation?: number = 0,
    comprehensiveZmanim?: boolean = false,
}
```

## Note about how zmanim are calculated
This library uses [Luxon](https://moment.github.io/luxon) as a date/time library, since
Javascript's `Date` object does not support setting timezones other than the system timezone.
All class methods that return a `DateTime` object will be in UTC.

# Breaking changes from KosherJava
* JS/TS does not have a parallel to Java's `Double.MIN_VALUE`, so `Double_MIN_VALUE` is set to `NaN`.
* The following methods are not supported:
  * `AstronomicalCalendar.toString()`
  * `AstronomicalCalendar.toJSON()`
  (Use `ZmanimFormatter.toJSON(astronomicalCalendar)` instead).
  * `AstronomicalCalculator.getDefault()`
  (Use `new NOAACalculator()` instead).
  * `JewishCalendar.getDafYomiBavli()`
  (Use `YomiCalculator.getDafYomiBavli(jewishCalendar)` instead).
  * `JewishCalendar.getDafYomiYerushalmi()`
  (Use `YerushalmiYomiCalculator.getDafYomiYerushalmi(jewishCalendar)` instead).
  * `ZmanimFormatter.toXML()`
  * `Zman.toXML()`
  * `GeoLocation.toXML()`
  * `hashCode()` on every class that overrides it in Java (`AstronomicalCalendar`, `ZmanimCalendar`,
  `ComprehensiveZmanimCalendar`, `AstronomicalCalculator`, `SPACalculator`, `MeeusCalculator`, `GeoLocation`, `JewishDate`
  and `JewishCalendar`). JS has no hashing contract for `equals()` to uphold. `equals()` itself is ported.
* The following members are named differently:
  * `Zman`'s `DATE_ORDER`, `NAME_ORDER` and `DURATION_ORDER` `Comparator` constants are the static methods
  `Zman.compareDateOrder()`, `Zman.compareNameOrder()` and `Zman.compareDurationOrder()`. Pass them straight
  to `Array.prototype.sort()`, e.g. `zmanim.sort(Zman.compareDateOrder)`.
  * `ZmanimFormatter.formatInstant()` is `formatDateTime()`, and takes a Luxon `DateTime`.
* Times are millisecond precision, not nanosecond. KosherJava moved to `java.time.Instant` and `Duration`,
which carry nanoseconds; Luxon's `DateTime` and `Duration` carry milliseconds, and this library rounds at
each intermediate step. Deeply derived zmanim can differ from KosherJava by 1-2ms.
`AstronomicalCalendar`'s `HOUR_NANOS`/`MINUTE_NANOS` constants are correspondingly `HOUR_MILLIS`/`MINUTE_MILLIS`.
* `GeoLocation.toString()` prints the zone's generic English name from `Intl` (`longGeneric`), which matches
Java's for most zones (e.g. `America/New_York` → "Eastern Time") but not all. For example, `America/Phoenix` is
"Mountain Standard Time" (Java: "Mountain Time"), `Europe/London` is "United Kingdom Time" (Java: "British Time"),
`Asia/Kolkata` is "India Standard Time" (Java: "India Time"), and `UTC`/`GMT` are "GMT+00:00" (Java: "Coordinated
Universal Time"/"Greenwich Mean Time").
* Some method signatures are different, due to the differences between Java and JS.

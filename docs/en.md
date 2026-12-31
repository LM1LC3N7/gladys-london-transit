# London Ontario Transit

The **next London bus departures** in real time and the **status of the
Express routes** near your home in London (Ontario), in Gladys.

Unofficial integration: it is not affiliated with, nor endorsed by, London
Transit (LTC). It carries no LTC logo: LTC's Open Data Terms of Use grant no
right to the names, crests, logos or other official marks of London Transit.

It was tested against the live LTC feeds, never in a real home: tell us on
the Gladys forum how it behaves for you.

## Get started in 3 steps

No technical knowledge is needed, and no account: there is **nothing to
create, no key**.

1. **Check the address of your house in Gladys**: _Settings → Houses_. The
   house must have a position on the map. The integration uses it to find the
   stops near you. The position stays in your Gladys.
2. **Install the integration** from the integration catalog, and accept the
   access to the house location. Open its configuration page and press
   **Save**, without filling anything in.
3. Open the **Discover** tab of the integration. The 3 stops closest to your
   home are offered there, with their name and the direction of their routes,
   e.g. "London – Natural Science (102 → Downtown via Richmond)", as well as the
   **London – Express** device. Press **Add** on each one you want.

That's it. You now get the **next departures** at each stop and the status of
the Express routes.

The message at the top of the configuration page tells you what to do next.
For example: "Ready: 3 stops and the lines to add. Open the Discover tab…".

Device names start with **London –**, so they are easy to find in the device
list of Gladys. You can rename them freely in Gladys.

### Showing the departures on the dashboard

1. Open the dashboard, then press **Edit**.
2. Add a widget and choose **London departures**.
3. Choose the stop, then save.

The **Express route status** widget is added the same way.

Departures tracked in real time are green. Scheduled times carry a **~** and
are grey: "~12 min" means "scheduled in 12 minutes".

## Where the departures come from

- **Buses**: the LTC real-time predictions (GTFS-Realtime, open, no key),
  read once a minute for all your stops at once. LTC rebuilds them about
  every 10 seconds; the integration never reads them more often than every 30
  seconds. The LTC real-time server only answers in plain HTTP (not HTTPS):
  the data is public, and nothing about you is sent with the request.
- **Directions and stop descriptions**: Transitous, a free community
  service, asked about once a day per stop (a restart of the integration
  asks again).
- **Express route status**: the LTC service alerts, read every 2 minutes.

When an LTC server answers with an error, is overloaded (HTTP 429, 5xx) or does
not answer, the integration leaves it alone for a minute, then 2, 4… up to 6
hours, or longer if the server asks for it (`Retry-After`, capped at 6 hours).
This pause survives a restart of the integration. One failed read changes
nothing on the devices; after about 3 minutes of failures (3 failed reads in a
row at least), they show 999 and an empty route (stops), `Unknown` (Express
routes) and “No data right now” in the summary, and the status line of the
integration says when the next try is, until the next good read. The widgets and
the scene actions say it too.

## Watching other stops (work, school…)

For a stop far from home:

1. At the bottom of the configuration page, press **Find a stop**. Type a
   street, a mall or the stop number, e.g. "Masonville" or "King Richmond".
2. The answer lists the stops with their number and the direction of their
   routes, e.g. `1086 — King at Richmond EB (2 → …)`.
3. Copy the number (`1086`) in **Stops**, save, then add the stop in the
   **Discover** tab.

The number is the one written on the LTC stop sign (`#1086`, `#20`…),
without the `#`. Each stop of a mall or a terminal has its own number (Masonville
Place Stop #4 is `1143`, Stop #5 is `1144`). The temporary stops of a detour
have no number: watch a regular stop nearby.

### Going further

The **Stops** field accepts several numbers separated by commas, a route
filter after `@` and a name after `:`.

| Entry                | Meaning                                    |
| -------------------- | ------------------------------------------ |
| `1086`               | every route calling at stop 1086           |
| `1086@2`             | route 2 only                               |
| `1086@2\|13`         | routes 2 and 13                            |
| `1086@2:Bus to work` | route 2, displayed as "Bus to work"        |
| `1143@90`            | the 90 Express, at Masonville Place Stop 4 |
| `1222`               | Natural Science (Western University)       |

Routes are named by their number, as signed: `2`, `13`, `90`. A leading zero
may be typed or not: `02` is the 2.

## What each device holds

**Stop:**

- **Next departure**, **Departure 2**…: the minutes to wait. 999 means no
  departure is coming, or no data right now.
- **Next departure route**…: the route ("2", "90").
- **Next departures**: a summary, e.g. `2 3 min · 90 11 min`.

**Express:** for each Express route (90, 91, 92, 93, 94, 95), a **status**
(`Normal`, `Disrupted`, `Notice` or `Unknown`) and the **message** of the
alert. An alert about the whole route with no service, reduced service or
major delays is a disruption; any other announcement is a notice. LTC names a
stop in nearly every alert, a detour included (the stop where it starts): such
an alert about a stop of the route (stop closed, moved, detour) is shown as a
**notice** of the route, never as a disruption. `Unknown`: the LTC alerts
feed is more than 10 minutes old, or has not been read for a while.

## Scenes

**Triggers:**

- **Departure approaching**: a departure gets under 1, 2, 3, 5, 10 or 15
  minutes. Example: "when the 13 is 5 minutes away, turn the hall light on".
- **Line status changed**: an Express route is disrupted, gets back to
  normal, or receives a notice. Example: "if the 90 gets a notice, send me a
  message".

**Actions:**

- **Read the next departures**: e.g. a message every morning "Your 13 comes in
  {{minutes}} minutes".
- **Read a line status**: returns the status, the London message and `normal`
  (true or false).

## Troubleshooting

| Message or symptom                                 | What to do                                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| "set the address of your house"                    | _Settings → Houses_: place the house on the map, then save the configuration of the integration again. |
| "Gladys did not share the location of your house"  | Reinstall the integration and accept the location access, or type stop numbers.                        |
| Nothing in the Discover tab                        | Read the message of the configuration page: it says what is missing.                                   |
| "Stop … is not in the London stop list"            | Check the number on the sign. A brand new stop comes with the next version of the integration.         |
| "London did not answer well lately: next try in …" | Nothing to do: the integration tries again by itself at that time; the devices show 999 / `Unknown`.   |
| A stop stays at 999                                | No departure coming (at night), or a route filter matching no route of the stop.                       |

## Privacy, data and licences

- The house location is only used to look the nearby stops up, in the stop
  list shipped with the integration: it is sent nowhere.
- Data: the LTC static GTFS (the stop list, updated with every version), the
  LTC real time and the LTC alerts, available from London Transit under
  [LTC's Open Data – Terms of Use](https://www.londontransit.ca/open-data/ltcs-open-data-terms-of-use/)
  (worldwide, royalty-free, perpetual licence). The data comes "as is",
  without any guarantee from London Transit. Feeds:
  [LTC Open Data](https://www.londontransit.ca/open-data/).
- LTC and London Transit are names and marks of the London Transit
  Commission; this integration is unofficial, not affiliated with nor
  endorsed by London Transit.
- Directions and stop descriptions: [Transitous](https://transitous.org/sources/),
  a free community service, from the LTC data.
- Integration code: Apache 2.0 licence.

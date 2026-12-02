# Town franchise rules

PASAKJA serves five towns in Surigao del Sur: Carrascal, Cantilan, Madrid, Carmen and Lanuza. Each town franchises its own tricycles and paints them one color, so a tricycle from one town is easy to tell apart from another's. The colors observed so far are Lanuza yellow, Madrid blue, Carrascal blue, Cantilan orange and Carmen pink. All of these still need to be confirmed with each town's LGU.

This document explains the rules PASAKJA follows because of this, why they were chosen, and what they do not cover. The step-by-step matching is in [DISPATCH_ALGORITHM.md](DISPATCH_ALGORITHM.md).

## The rules

1. **Every driver has a franchise town.** A driver picks it at sign-up, and an admin checks it against the tricycle's color and plate before approving them. Only the admin can change it later (Dashboard → Drivers → Review ID). A driver can't be approved without one.
2. **A booking goes to the pickup town's drivers.** The pickup town is the town nearest the pickup pin, the same one the fare uses. Drivers franchised in other towns don't see the request, can't accept it, and aren't notified about it.
3. **Way back.** After a driver drops a passenger in another town, they may for a while (the *way-back window*, 45 minutes at first) take a passenger in that town who is going all the way to the driver's own franchise town. A Madrid driver who drops someone in Cantilan can take a Cantilan passenger going to Madrid, but not one going to Carrascal or within Cantilan.
4. **The town's own drivers come first.** In the offer queue, the pickup town's drivers are offered the ride before any driver on the way back.
5. **Passengers see the tricycle color.** Once a driver accepts, the passenger sees, for example, "Blue tricycle · Madrid" next to the plate and body number. People following a shared trip link see it too.
6. **The admin sets the colors and the window.** Dashboard → Fares → Towns and tricycle colors holds each town's color (or "Not set") and the way-back window in minutes. Setting the window to 0 turns way-back trips off.
7. **Drivers are partners, not employees.** Independent drivers with their own franchised tricycles join PASAKJA, as the Terms of Use say. PASAKJA does not hire drivers or own tricycles.
8. **Any valid government ID; no TODA.** A driver uploads a photo of one valid government ID (National ID, driver's license, UMID, SSS, PhilHealth, passport, postal, voter's, PRC or TIN ID) and says which kind it is. Drivers in these towns belong to different organizations, or none, so PASAKJA doesn't ask for one. The driver's license number is still recorded, because driving a tricycle requires a license.

## Why these rules

- **They follow how tricycles are already regulated.** In the Philippines, tricycle franchises are granted by the city or municipality (devolved to local governments by the Local Government Code of 1991, RA 7160; check the exact section before citing it). A tricycle is allowed to operate in its own town's area, so an app that sent a Madrid tricycle to a Cantilan pickup would push drivers to break their franchise.
- **They protect local drivers' income.** Each town's drivers keep the passengers in their own town, the same way a tricycle terminal queue (*pila*) works. A driver from outside gets only a passenger going back to the driver's town, and only after the local drivers have had their turn.
- **They cut empty return trips.** A driver who carries a passenger to another town usually drives home empty. The way-back rule lets that trip carry a passenger, but only one going all the way to the driver's town, so the driver isn't picking up local trips in another town.
- **The color helps passengers stay safe.** A passenger checks three things before getting in: plate, body number and color. A tricycle of the wrong color is a warning sign.
- **Partner model instead of hiring.** Hiring drivers would mean salaries, benefits and owning or leasing tricycles. A free student project can't pay for any of that, and the drivers already have franchises, tricycles and income. Joining as partners costs them nothing.
- **Any valid ID, plus the license number.** The ID photo proves who the driver is, and accepting any government ID means a driver isn't turned away for not having one particular card on hand. The license number is still asked for, because by law a tricycle driver needs one, and the admin can check it.

## Is it feasible?

- It needs no new service or money. It uses data PASAKJA already has: the pickup and destination pins, each driver's last finished ride, and the driver's franchise town.
- It adds one column to drivers, one to rides and two small settings tables (`database/migrations/20261125_town_rules.sql`). Existing drivers get their home town as their franchise town, which the admin can correct.
- The rules are pure functions with automated tests (`npm run test:dispatch`), covering local, way-back, the window's edge, wrong destination, wrong town, no franchise town, and a town with no driver online.
- Everything that varies by town is a setting the admin can change without a programmer. That covers each town's color, the way-back window, and switching way-back trips off.

## Questions a panel may ask

**Why can't any driver near the passenger take the ride?**
That would send tricycles to pick up outside their franchise area, which the town doesn't allow. It would also take passengers from that town's own drivers. PASAKJA matches by distance only among drivers allowed to pick up in that town.

**What if no driver from that town is online?**
The request waits for one; the passenger sees that it's searching for that town's tricycles and can cancel at any time. A driver on their way back to the passenger's destination town can still take it. PASAKJA doesn't break the franchise rule to fill a ride.

**Isn't the way-back rule against the franchise too?**
It depends on each town's rules, which is why it is a setting. If a town doesn't allow it, the admin sets the window to 0 and only local drivers get requests. The default was chosen so drivers don't return empty, and the trip always ends in the driver's own town.

**Why 45 minutes?**
It's long enough to drop a passenger and wait a short while for a return passenger, and short enough that a driver who has gone home can't use an old drop-off to pick up in another town. It is a starting value to be adjusted after the pilot, from the drivers' and the LGUs' feedback.

**How do you know a driver's franchise town is real?**
The admin checks the valid ID photo against the driver's name, the plate number, body number and the tricycle's color before approving. Only the admin can change the franchise town afterwards, and each change is logged and sent to the driver as a notice.

**What if the town picked from a pin is wrong near a border?**
The town is the one whose center is nearest the pin. The passenger sees the pickup and destination towns in the fare before booking and can move the pin. Using official town boundaries would be more exact, and is a possible improvement.

**Why are drivers partners and not employees?**
PASAKJA is free and has no income to pay salaries. The drivers already own or operate franchised tricycles and earn from fares. PASAKJA gives them more passengers at no cost.

**Why doesn't PASAKJA ask for a TODA?**
Drivers in the five towns belong to different organizations, and some to none. The franchise from the town and the driver's license are what make a driver legal; an organization is a membership. Asking for one would keep out drivers who aren't members, and it is data PASAKJA doesn't need.

**Why accept any valid ID instead of one kind?**
The ID only has to prove who the driver is. Drivers don't all carry the same card, so the app lists the common government IDs and the admin compares the photo with the driver. The license number is still recorded for the legal requirement to drive.

## Limits and what to confirm

- The tricycle colors, and whether each town allows way-back pickups, must be confirmed with each town's LGU. The interviews with drivers are the place to ask.
- PASAKJA can't see a tricycle's real color; the admin's check at approval is what links a driver to their town.
- Towns are found by nearest town center, not official boundaries.

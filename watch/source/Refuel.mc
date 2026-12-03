import Toybox.Lang;
import Toybox.Math;

//! Calorie-based refuel advice: a port of the phone app's
//! src/core/fueling/refuel.ts. Keep the two in step; RefuelTests.mc mirrors
//! refuel.test.ts so they can be checked against each other.
//!
//! Aim to replace a share of the calories burned. The gap between that goal
//! and what's been eaten is the "fuel debt". When the debt covers one
//! serving it's time to eat, unless a guard says wait: a recent severe gut
//! symptom, the hourly intake cap, or eating too recently.
//!
//! Fuel events: { :atMin => Float, :kcal => Float }
//! Gut marks:   { :atMin => Float, :severity => Number, :label => String }
//! Settings:    { :ratio => Float, :servingKcal => Number, :minGap => Number,
//!                :maxPerHour => Number, :gutHoldSeverity => Number,
//!                :gutHoldMinutes => Number }
module Refuel {

    //! Status becomes "soon" at this share of one serving.
    const SOON_FRACTION = 0.6;

    function defaultSettings() as Dictionary {
        return {
            :ratio => 0.35,
            :servingKcal => 100,
            :minGap => 20,
            :maxPerHour => 300,
            :gutHoldSeverity => 4,
            :gutHoldMinutes => 30
        };
    }

    //! Returns { :status ("ok"|"soon"|"now"|"hold"), :kcalEaten, :goal,
    //! :debt, :trigger, :minsSinceLast (Float or null), :kcalLastHour,
    //! :holdWhy ("gut"|"cap"|"gap" or null), :gutLabel, :gutAgo }.
    //! nextServingKcal: calories in the next planned food, or null with no
    //! plan (then the :servingKcal setting is used), as in the phone app.
    function advise(elapsedMin as Float, kcalBurned as Float, fuel as Array, gut as Array,
            nextServingKcal as Number?, s as Dictionary) as Dictionary {
        var eaten = 0.0;
        var lastFuel = null;
        var lastHour = 0.0;
        for (var i = 0; i < fuel.size(); i++) {
            var e = fuel[i] as Dictionary;
            var at = e[:atMin] as Float;
            var k = e[:kcal] as Float;
            if (at > elapsedMin) {
                continue;
            }
            eaten += k;
            if (lastFuel == null || at > lastFuel) {
                lastFuel = at;
            }
            if (at > elapsedMin - 60) {
                lastHour += k;
            }
        }

        var goal = kcalBurned * (s[:ratio] as Float);
        var debt = goal - eaten;
        var trigger = (nextServingKcal != null && (nextServingKcal as Number) > 0)
            ? (nextServingKcal as Number).toFloat()
            : (s[:servingKcal] as Number).toFloat();
        var mins = (lastFuel == null) ? null : elapsedMin - (lastFuel as Float);

        var r = {
            :status => "ok",
            :kcalEaten => eaten,
            :goal => goal,
            :debt => debt,
            :trigger => trigger,
            :minsSinceLast => mins,
            :kcalLastHour => lastHour,
            :holdWhy => null,
            :gutLabel => null,
            :gutAgo => null
        };

        if (debt < trigger * SOON_FRACTION) {
            return r;
        }

        // A recent severe gut symptom pauses prompts.
        var recent = null;
        for (var i = 0; i < gut.size(); i++) {
            var g = gut[i] as Dictionary;
            var at = g[:atMin] as Float;
            if ((g[:severity] as Number) >= (s[:gutHoldSeverity] as Number) &&
                at <= elapsedMin &&
                elapsedMin - at < (s[:gutHoldMinutes] as Number)) {
                if (recent == null || at > ((recent as Dictionary)[:atMin] as Float)) {
                    recent = g;
                }
            }
        }
        if (recent != null) {
            r[:status] = "hold";
            r[:holdWhy] = "gut";
            r[:gutLabel] = (recent as Dictionary)[:label];
            r[:gutAgo] = Math.round(elapsedMin - ((recent as Dictionary)[:atMin] as Float)).toNumber();
            return r;
        }

        if (lastHour >= (s[:maxPerHour] as Number)) {
            r[:status] = "hold";
            r[:holdWhy] = "cap";
            return r;
        }

        if (mins != null && (mins as Float) < (s[:minGap] as Number)) {
            r[:status] = "hold";
            r[:holdWhy] = "gap";
            return r;
        }

        r[:status] = (debt >= trigger) ? "now" : "soon";
        return r;
    }
}

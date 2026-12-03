import Toybox.Lang;
import Toybox.Test;

//! Mirrors src/core/fueling/refuel.test.ts so the watch and phone agree.
//! Run with the unit-test build (see watch/README.md).

(:test)
function refuelOkAtStart(logger as Logger) as Boolean {
    var a = Refuel.advise(0.0, 0.0, [], [], 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("ok") && (a[:debt] as Float) == 0.0;
}

(:test)
function refuelSoonAtSixtyPercent(logger as Logger) as Boolean {
    // 200 burned * 0.35 = 70 debt, at least 60% of a 100 kcal serving
    var a = Refuel.advise(17.0, 200.0, [], [], 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("soon");
}

(:test)
function refuelNowWhenOneServingBehind(logger as Logger) as Boolean {
    // 300 * 0.35 = 105 >= 100
    var a = Refuel.advise(26.0, 300.0, [], [], 100, Refuel.defaultSettings());
    var debt = a[:debt] as Float;
    return (a[:status] as String).equals("now") && debt > 104.99 && debt < 105.01;
}

(:test)
function refuelSizesTriggerByNextFood(logger as Logger) as Boolean {
    // 105 debt is below 60% of a 250 kcal bar (150), so not even "soon" yet
    var a = Refuel.advise(26.0, 300.0, [], [], 250, Refuel.defaultSettings());
    return (a[:status] as String).equals("ok") && (a[:trigger] as Float) == 250.0;
}

(:test)
function refuelFallsBackToServingSetting(logger as Logger) as Boolean {
    var a = Refuel.advise(26.0, 300.0, [], [], null, Refuel.defaultSettings());
    return (a[:trigger] as Float) == 100.0 && (a[:status] as String).equals("now");
}

(:test)
function refuelSubtractsWhatWasEaten(logger as Logger) as Boolean {
    var fuel = [{ :atMin => 30.0, :kcal => 100.0 }, { :atMin => 50.0, :kcal => 100.0 }];
    var a = Refuel.advise(60.0, 700.0, fuel, [], 100, Refuel.defaultSettings());
    var debt = a[:debt] as Float; // 245 goal - 200 eaten = 45
    return debt > 44.99 && debt < 45.01 && (a[:status] as String).equals("ok");
}

(:test)
function refuelHoldsWhenAteTooRecently(logger as Logger) as Boolean {
    var a = Refuel.advise(100.0, 1200.0, [{ :atMin => 90.0, :kcal => 100.0 }], [], 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("hold") && (a[:holdWhy] as String).equals("gap") &&
        (a[:minsSinceLast] as Float) == 10.0;
}

(:test)
function refuelHoldsAtHourlyCap(logger as Logger) as Boolean {
    var fuel = [{ :atMin => 150.0, :kcal => 150.0 }, { :atMin => 175.0, :kcal => 150.0 }];
    var a = Refuel.advise(200.0, 3000.0, fuel, [], 100, Refuel.defaultSettings());
    return (a[:kcalLastHour] as Float) == 300.0 && (a[:status] as String).equals("hold") &&
        (a[:holdWhy] as String).equals("cap");
}

(:test)
function refuelIgnoresFutureFuel(logger as Logger) as Boolean {
    var a = Refuel.advise(26.0, 300.0, [{ :atMin => 40.0, :kcal => 500.0 }], [], 100, Refuel.defaultSettings());
    return (a[:kcalEaten] as Float) == 0.0 && (a[:status] as String).equals("now");
}

(:test)
function refuelAheadWhenDebtNegative(logger as Logger) as Boolean {
    var a = Refuel.advise(30.0, 100.0, [{ :atMin => 5.0, :kcal => 200.0 }], [], 100, Refuel.defaultSettings());
    return (a[:debt] as Float) < 0.0 && (a[:status] as String).equals("ok");
}

(:test)
function refuelPausesAfterSevereGut(logger as Logger) as Boolean {
    var gut = [{ :atMin => 50.0, :severity => 4, :label => "nausea" }];
    var a = Refuel.advise(60.0, 700.0, [], gut, 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("hold") && (a[:holdWhy] as String).equals("gut") &&
        (a[:gutAgo] as Number) == 10;
}

(:test)
function refuelIgnoresMildGut(logger as Logger) as Boolean {
    var gut = [{ :atMin => 50.0, :severity => 2, :label => "bloating" }];
    var a = Refuel.advise(60.0, 700.0, [], gut, 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("now");
}

(:test)
function refuelResumesAfterGutWindow(logger as Logger) as Boolean {
    var gut = [{ :atMin => 25.0, :severity => 5, :label => "cramps" }];
    var a = Refuel.advise(60.0, 700.0, [], gut, 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("now");
}

(:test)
function refuelNoGutHoldWhenNotBehind(logger as Logger) as Boolean {
    var gut = [{ :atMin => 55.0, :severity => 5, :label => "nausea" }];
    var a = Refuel.advise(60.0, 50.0, [], gut, 100, Refuel.defaultSettings());
    return (a[:status] as String).equals("ok");
}

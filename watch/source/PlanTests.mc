import Toybox.Lang;
import Toybox.Test;

//! The codes here are what src/core/fueling/watchPlan.test.ts expects the
//! phone to produce.

(:test)
function planParsesEntriesInOrder(logger as Logger) as Boolean {
    var p = Plan.parse("2 Gel:200;0.5 Bar:125;Bar:250");
    return p.size() == 3 &&
        ((p[0] as Dictionary)[:label] as String).equals("2 Gel") && ((p[0] as Dictionary)[:kcal] as Number) == 200 &&
        ((p[1] as Dictionary)[:label] as String).equals("0.5 Bar") && ((p[1] as Dictionary)[:kcal] as Number) == 125 &&
        ((p[2] as Dictionary)[:label] as String).equals("Bar") && ((p[2] as Dictionary)[:kcal] as Number) == 250;
}

(:test)
function planEmptyOrMissing(logger as Logger) as Boolean {
    return Plan.parse("").size() == 0 && Plan.parse(null).size() == 0;
}

(:test)
function planSkipsBadEntries(logger as Logger) as Boolean {
    // No calories, zero calories, no label, and a stray separator are skipped.
    var p = Plan.parse("Gel;Bar:0;:100;;Chews:160");
    return p.size() == 1 && ((p[0] as Dictionary)[:label] as String).equals("Chews");
}

function labels(items as Array) as String {
    var s = "";
    for (var i = 0; i < items.size(); i++) {
        s += (i > 0 ? "," : "") + ((items[i] as Dictionary)[:label] as String);
    }
    return s;
}

(:test)
function choicesStartAtNextFoodWithoutRepeats(logger as Logger) as Boolean {
    var p = Plan.parse("Gel:100;Bar:250;Gel:100;Banana:105");
    var c = Plan.choices(p, 1, "Snack", 100);
    logger.debug(labels(c));
    return labels(c).equals("Bar,Gel,Banana,Snack");
}

(:test)
function choicesWithoutPlanOfferCommonFoods(logger as Logger) as Boolean {
    var c = Plan.choices([], 0, "Snack", 120);
    var last = c[c.size() - 1] as Dictionary;
    return c.size() == Plan.defaultFoods().size() + 1 &&
        ((c[0] as Dictionary)[:label] as String).equals("Gel") && (last[:kcal] as Number) == 120;
}

(:test)
function planTrimsSpaces(logger as Logger) as Boolean {
    var p = Plan.parse(" Gel : 100 ; Bar:250 ");
    return p.size() == 2 && ((p[0] as Dictionary)[:label] as String).equals("Gel") &&
        ((p[1] as Dictionary)[:kcal] as Number) == 250;
}

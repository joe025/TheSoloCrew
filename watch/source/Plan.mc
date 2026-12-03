import Toybox.Lang;

//! Reads the plan code made by the phone app (src/core/fueling/watchPlan.ts),
//! e.g. "2 Gel:200;Bar:250", into [{ :label => "2 Gel", :kcal => 200 }, ...].
//! Bad entries are skipped rather than failing the whole plan.
module Plan {

    function parse(code as String?) as Array {
        var items = [];
        if (code == null) {
            return items;
        }
        var rest = code as String;
        while (rest.length() > 0) {
            var cut = rest.find(";");
            var entry = (cut == null) ? rest : rest.substring(0, cut as Number) as String;
            rest = (cut == null) ? "" : rest.substring((cut as Number) + 1, rest.length()) as String;

            var colon = lastColon(entry);
            if (colon <= 0) {
                continue;
            }
            var label = trim(entry.substring(0, colon) as String);
            var kcal = trim(entry.substring(colon + 1, entry.length()) as String).toNumber();
            if (label.length() > 0 && kcal != null && (kcal as Number) > 0) {
                items.add({ :label => label, :kcal => kcal as Number });
            }
        }
        return items;
    }

    //! Common race foods, offered when no plan has been loaded.
    function defaultFoods() as Array {
        return [
            { :label => "Gel", :kcal => 100 },
            { :label => "Chews", :kcal => 160 },
            { :label => "Bar", :kcal => 230 },
            { :label => "Banana", :kcal => 105 },
            { :label => "Drink mix", :kcal => 80 },
            { :label => "Waffle", :kcal => 150 },
        ];
    }

    //! The foods to pick from when logging: the next planned food first, then
    //! the plan's other foods (each once, in plan order from there), then a
    //! plain serving. With no plan, the common foods instead.
    function choices(plan as Array, index as Number, snackLabel as String, servingKcal as Number) as Array {
        var out = [];
        var n = plan.size();
        if (n == 0) {
            out = defaultFoods();
        } else {
            for (var k = 0; k < n; k++) {
                var item = plan[(index + k) % n] as Dictionary;
                if (!hasLabel(out, item[:label] as String)) {
                    out.add(item);
                }
            }
        }
        out.add({ :label => snackLabel, :kcal => servingKcal });
        return out;
    }

    function hasLabel(items as Array, label as String) as Boolean {
        for (var i = 0; i < items.size(); i++) {
            if (((items[i] as Dictionary)[:label] as String).equals(label)) {
                return true;
            }
        }
        return false;
    }

    //! Index of the last ":" (labels never contain one), or -1.
    function lastColon(s as String) as Number {
        var chars = s.toCharArray();
        for (var i = chars.size() - 1; i >= 0; i--) {
            if (chars[i] == ':') {
                return i;
            }
        }
        return -1;
    }

    function trim(s as String) as String {
        var chars = s.toCharArray();
        var start = 0;
        var end = chars.size();
        while (start < end && chars[start] == ' ') {
            start++;
        }
        while (end > start && chars[end - 1] == ' ') {
            end--;
        }
        return s.substring(start, end) as String;
    }
}

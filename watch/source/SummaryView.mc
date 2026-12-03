import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

//! Shown after you save a run: time, distance, calories burned and eaten,
//! foods skipped and the worst gut symptom. Any button or tap closes it.
class SummaryView extends WatchUi.View {

    private var _s as Dictionary;

    function initialize(summary as Dictionary) {
        View.initialize();
        _s = summary;
    }

    function onUpdate(dc as Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        var s = _s;
        row(dc, 0.16, RunView.GREEN, Graphics.FONT_SMALL, "RUN SAVED");
        row(dc, 0.29, Graphics.COLOR_WHITE, Graphics.FONT_MEDIUM, RunView.clock(s[:minutes] as Float));
        row(dc, 0.39, RunView.LIGHT, Graphics.FONT_XTINY, (s[:km] as Float).format("%.2f") + " km");

        var burned = s[:burned] as Number;
        var eaten = s[:eaten] as Number;
        var pct = burned > 0 ? (eaten * 100 / burned) : 0;
        row(dc, 0.5, RunView.LIGHT, Graphics.FONT_XTINY, "Burned " + burned + " kcal");
        row(dc, 0.58, RunView.ORANGE, Graphics.FONT_XTINY, "Ate " + eaten + " kcal (" + pct + "%)");
        var foods = (s[:foods] as Number) + " foods" +
            ((s[:skipped] as Number) > 0 ? ", " + (s[:skipped] as Number) + " skipped" : "");
        row(dc, 0.66, RunView.LIGHT, Graphics.FONT_XTINY, foods);

        var gut = (s[:gutCount] as Number) == 0
            ? "Stomach: no issues"
            : "Worst: " + (s[:worstGutLabel] as String) + " " + (s[:worstGut] as Number) + "/5";
        var gutColor = (s[:gutCount] as Number) == 0 ? RunView.GREEN : RunView.SEVERITY_COLORS[s[:worstGut] as Number] as Number;
        row(dc, 0.75, gutColor, Graphics.FONT_XTINY, gut);
        row(dc, 0.87, RunView.GREY, Graphics.FONT_XTINY, "Synced to Garmin Connect");
    }

    private function row(dc as Dc, yFrac as Float, color as Number, font as FontDefinition, text as String) as Void {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, (dc.getHeight() * yFrac).toNumber(), font, text,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}

class SummaryDelegate extends WatchUi.InputDelegate {
    function initialize() {
        InputDelegate.initialize();
    }

    function onKey(keyEvent as KeyEvent) as Boolean {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        return true;
    }

    function onTap(clickEvent as ClickEvent) as Boolean {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        return true;
    }
}

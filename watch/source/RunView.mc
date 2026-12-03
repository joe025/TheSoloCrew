import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

//! Draws the watch screen: a start screen, the RUN / FUEL / NEXT FUEL /
//! STOMACH pages, the REFUEL alert, the gut menu and short confirmations.
//! Same design as the phone's mock (src/components/GarminWatchFace.tsx).
//! Positions are fractions of the screen, so it fits both Venu 4 sizes.
class RunView extends WatchUi.View {

    static const GREEN = 0x3DDC84;
    static const YELLOW = 0xFFD166;
    static const ORANGE = 0xFF8A3D;
    static const BLUE = 0x5DA9FF;
    static const RED = 0xFF4040;
    static const GREY = 0x8A939E;
    static const LIGHT = 0xC9D1DA;
    static const HINT = 0xFFB27A;
    static const TRACK = 0x262B31;
    static const SEVERITY_COLORS = [0, 0x3DDC84, 0xA7E36B, 0xFFD166, 0xFF8A3D, 0xFF5D5D];

    private var _model as RunModel;

    function initialize(model as RunModel) {
        View.initialize();
        _model = model;
    }

    function onUpdate(dc as Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        var m = _model;

        if (m.toast != null) {
            var t = m.toast as String;
            text(dc, 0.5, GREEN, t.length() > 10 ? Graphics.FONT_MEDIUM : Graphics.FONT_LARGE, t);
        } else if (m.menuStep == RunModel.FOOD_MENU) {
            drawFoodMenu(dc);
        } else if (m.menuStep > 0) {
            drawGutMenu(dc);
        } else if (m.alertActive) {
            drawAlert(dc);
        } else if (!m.isStarted() && m.page == 0) {
            drawStart(dc);
        } else {
            drawPage(dc);
        }
    }

    // ----- Start screen -----

    private function drawStart(dc as Dc) as Void {
        var m = _model;
        drawTopBar(dc);
        text(dc, 0.27, GREEN, Graphics.FONT_MEDIUM, "SoloCrew");
        text(dc, 0.4, m.gpsReady ? GREEN : YELLOW, Graphics.FONT_SMALL, m.gpsReady ? "GPS ready" : "Finding GPS");
        var hr = m.heartRate == null ? "--" : (m.heartRate as Number).toString();
        text(dc, 0.5, LIGHT, Graphics.FONT_XTINY, "Heart rate " + hr);
        var planText = m.plan.size() > 0
            ? "Plan: " + m.plan.size() + " foods, " + m.planKcal() + " kcal"
            : "No plan: pick foods as you go";
        text(dc, 0.59, LIGHT, Graphics.FONT_XTINY, planText);
        text(dc, 0.73, HINT, Graphics.FONT_SMALL, "START to begin");
        drawDots(dc);
    }

    // ----- Pages -----

    private function drawPage(dc as Dc) as Void {
        var m = _model;
        drawRing(dc);
        drawTopBar(dc);
        var paused = m.isStarted() && !m.isRecording();
        text(dc, 0.2, paused ? YELLOW : GREY, Graphics.FONT_XTINY,
            paused ? "PAUSED" : RunModel.PAGES[m.page] as String);

        if (m.page == 0) {
            drawRun(dc);
        } else if (m.page == 1) {
            drawFuel(dc);
        } else if (m.page == 2) {
            drawNext(dc);
        } else {
            drawGut(dc);
        }
        drawDots(dc);
    }

    private function drawRun(dc as Dc) as Void {
        var m = _model;
        text(dc, 0.37, Graphics.COLOR_WHITE, Graphics.FONT_NUMBER_MEDIUM, clock(m.elapsedMin));
        var hr = m.heartRate == null ? "--" : (m.heartRate as Number).toString();
        metric(dc, 0.33, 0.55, m.kcalBurned.toNumber().toString(), "KCAL");
        metric(dc, 0.67, 0.55, hr, "BPM");
        text(dc, 0.8, LIGHT, Graphics.FONT_SMALL, m.distanceKm.format("%.2f") + " km");
    }

    private function drawFuel(dc as Dc) as Void {
        var a = _model.advice;
        var status = a[:status] as String;
        var color = statusColor(status);
        var debt = (a[:debt] as Float).toNumber();
        text(dc, 0.3, color, Graphics.FONT_SMALL, statusLabel(status));
        text(dc, 0.45, color, Graphics.FONT_NUMBER_MEDIUM, (debt > 0 ? "-" : "+") + debt.abs().toString());
        text(dc, 0.59, LIGHT, Graphics.FONT_XTINY, "kcal vs goal");
        text(dc, 0.69, LIGHT, Graphics.FONT_XTINY,
            "ate " + (a[:kcalEaten] as Float).toNumber() + " / goal " + (a[:goal] as Float).toNumber());
        if (a[:holdWhy] != null) {
            text(dc, 0.77, BLUE, Graphics.FONT_XTINY, holdText(a));
        }
        fuelHint(dc);
    }

    private function drawNext(dc as Dc) as Void {
        var m = _model;
        var a = m.advice;
        var next = m.nextItem();
        text(dc, 0.36, Graphics.COLOR_WHITE, Graphics.FONT_MEDIUM, m.nextLabel());
        if (next != null) {
            text(dc, 0.47, LIGHT, Graphics.FONT_XTINY,
                (next[:kcal] as Number) + " kcal - " + (m.planIndex + 1) + " of " + m.plan.size());
            var after = m.itemAfterNext();
            text(dc, 0.56, GREY, Graphics.FONT_XTINY, after == null ? "last planned food" : "then " + (after[:label] as String));
        } else {
            text(dc, 0.47, LIGHT, Graphics.FONT_XTINY, m.plan.size() > 0 ? "plan finished" : "no plan loaded");
        }
        var since = a[:minsSinceLast];
        text(dc, 0.66, LIGHT, Graphics.FONT_XTINY,
            since == null ? "not eaten yet" : "last ate " + (since as Float).toNumber() + " min ago");
        if (a[:holdWhy] != null) {
            text(dc, 0.75, BLUE, Graphics.FONT_XTINY, holdText(a));
        }
        fuelHint(dc);
    }

    //! Reminder that START logs food on the fuel pages.
    private function fuelHint(dc as Dc) as Void {
        text(dc, 0.83, HINT, Graphics.FONT_XTINY, _model.isStarted() ? "START = log food" : "START the run first");
    }

    private function drawGut(dc as Dc) as Void {
        var last = _model.lastGut();
        if (last == null) {
            text(dc, 0.4, GREEN, Graphics.FONT_MEDIUM, "All good");
        } else {
            var sev = last[:severity] as Number;
            var ago = (_model.elapsedMin - (last[:atMin] as Float)).toNumber();
            text(dc, 0.38, SEVERITY_COLORS[sev] as Number, Graphics.FONT_MEDIUM, (last[:label] as String).toUpper());
            text(dc, 0.5, LIGHT, Graphics.FONT_XTINY,
                (RunModel.SEVERITY_LABELS[sev] as String) + " (" + sev + "/5) " + ago + " min ago");
            if (_model.gutMarks.size() > 1) {
                text(dc, 0.58, GREY, Graphics.FONT_XTINY, _model.gutMarks.size() + " logged this run");
            }
        }
        text(dc, 0.72, HINT, Graphics.FONT_XTINY, "START = log symptom");
    }

    //! Clock time and a recording dot, like Garmin's own activity screens.
    private function drawTopBar(dc as Dc) as Void {
        var t = System.getClockTime();
        var h = t.hour;
        if (!System.getDeviceSettings().is24Hour) {
            h = h % 12;
            if (h == 0) { h = 12; }
        }
        var s = h + ":" + t.min.format("%02d");
        var y = (dc.getHeight() * 0.1).toNumber();
        dc.setColor(LIGHT, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, y, Graphics.FONT_XTINY, s, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        if (_model.isRecording()) {
            var w = dc.getTextWidthInPixels(s, Graphics.FONT_XTINY);
            var r = (dc.getWidth() * 0.012).toNumber() + 2;
            dc.setColor(RED, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(dc.getWidth() / 2 - w / 2 - r * 3, y, r);
        }
    }

    //! Fuel gauge around the edge: fills toward the next fueling.
    private function drawRing(dc as Dc) as Void {
        var a = _model.advice;
        var w = dc.getWidth();
        var pen = (w * 0.022).toNumber();
        var r = w / 2 - pen / 2 - 2;
        var cx = w / 2;
        var cy = dc.getHeight() / 2;
        dc.setPenWidth(pen);
        dc.setColor(TRACK, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, r);
        var pct = (a[:debt] as Float) / (a[:trigger] as Float);
        pct = pct < 0.0 ? 0.0 : (pct > 1.0 ? 1.0 : pct);
        if (pct > 0.01) {
            dc.setColor(statusColor(a[:status] as String), Graphics.COLOR_TRANSPARENT);
            if (pct >= 0.999) {
                dc.drawCircle(cx, cy, r);
            } else {
                // Clockwise from 12 o'clock.
                dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, 90, (90 - pct * 360).toNumber());
            }
        }
        dc.setPenWidth(1);
    }

    private function drawDots(dc as Dc) as Void {
        var n = RunModel.PAGES.size();
        var r = (dc.getWidth() * 0.008).toNumber() + 1;
        var gap = r * 4;
        var x0 = dc.getWidth() / 2 - (n - 1) * gap / 2;
        var y = (dc.getHeight() * 0.9).toNumber();
        for (var i = 0; i < n; i++) {
            dc.setColor(i == _model.page ? Graphics.COLOR_WHITE : 0x3A4048, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(x0 + i * gap, y, r);
        }
    }

    // ----- Alert and menu -----

    private function drawAlert(dc as Dc) as Void {
        var a = _model.advice;
        dc.setColor(0x1A0E00, 0x1A0E00);
        dc.clear();
        var w = dc.getWidth();
        dc.setPenWidth((w * 0.03).toNumber());
        dc.setColor(ORANGE, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(w / 2, dc.getHeight() / 2, w / 2 - (w * 0.015).toNumber() - 2);
        dc.setPenWidth(1);
        text(dc, 0.27, ORANGE, Graphics.FONT_LARGE, "REFUEL");
        text(dc, 0.42, Graphics.COLOR_WHITE, Graphics.FONT_MEDIUM, _model.nextLabel());
        text(dc, 0.53, LIGHT, Graphics.FONT_XTINY, (a[:debt] as Float).toNumber() + " kcal behind");
        text(dc, 0.67, HINT, Graphics.FONT_XTINY, "START = log food");
        text(dc, 0.75, HINT, Graphics.FONT_XTINY, "BACK = skip");
    }

    //! "What did you eat?": the highlighted food in the middle, its neighbours
    //! above and below. Swipe to move, START to log.
    private function drawFoodMenu(dc as Dc) as Void {
        var m = _model;
        var n = m.foodMenu.size();
        text(dc, 0.17, GREY, Graphics.FONT_XTINY, "WHAT DID YOU EAT?");
        // Up to two foods above and below; fewer on short lists so none shows twice.
        var above = (n - 1) / 2 < 2 ? (n - 1) / 2 : 2;
        var below = n - 1 - above < 2 ? n - 1 - above : 2;
        for (var off = -above; off <= below; off++) {
            var item = m.foodMenu[(m.foodChoice + off + n * 2) % n] as Dictionary;
            var label = item[:label] as String;
            var y = 0.47 + off * 0.11;
            if (off == 0) {
                dc.setColor(0x1F2A22, Graphics.COLOR_TRANSPARENT);
                var h = (dc.getHeight() * 0.13).toNumber();
                var w = (dc.getWidth() * 0.78).toNumber();
                dc.fillRoundedRectangle((dc.getWidth() - w) / 2, (dc.getHeight() * y).toNumber() - h / 2, w, h, h / 2);
                text(dc, y, Graphics.COLOR_WHITE, Graphics.FONT_MEDIUM, label + "  " + (item[:kcal] as Number));
            } else {
                text(dc, y, 0x6B7480, Graphics.FONT_SMALL, label);
            }
        }
        text(dc, 0.8, HINT, Graphics.FONT_XTINY, "START = log  BACK = cancel");
    }

    private function drawGutMenu(dc as Dc) as Void {
        var m = _model;
        if (m.menuStep == 1) {
            text(dc, 0.2, GREY, Graphics.FONT_XTINY, "LOG SYMPTOM");
            for (var i = 0; i < RunModel.SYMPTOMS.size(); i++) {
                var active = i == m.menuSymptom;
                text(dc, 0.34 + i * 0.1, active ? Graphics.COLOR_WHITE : 0x6B7480,
                    active ? Graphics.FONT_MEDIUM : Graphics.FONT_SMALL, RunModel.SYMPTOMS[i] as String);
            }
            text(dc, 0.8, HINT, Graphics.FONT_XTINY, "START = select  BACK = cancel");
        } else {
            var sev = m.menuSeverity;
            var color = SEVERITY_COLORS[sev] as Number;
            text(dc, 0.2, GREY, Graphics.FONT_XTINY, RunModel.SYMPTOMS[m.menuSymptom] as String);
            text(dc, 0.4, color, Graphics.FONT_NUMBER_MEDIUM, sev.toString());
            text(dc, 0.56, Graphics.COLOR_WHITE, Graphics.FONT_MEDIUM, RunModel.SEVERITY_LABELS[sev] as String);
            var w = dc.getWidth();
            var pipW = (w * 0.05).toNumber();
            var pipH = (w * 0.018).toNumber();
            var gap = pipW / 2;
            var x0 = (w - (5 * pipW + 4 * gap)) / 2;
            var y = (dc.getHeight() * 0.66).toNumber();
            for (var n = 1; n <= 5; n++) {
                dc.setColor(n <= sev ? color : 0x3A4048, Graphics.COLOR_TRANSPARENT);
                dc.fillRoundedRectangle(x0 + (n - 1) * (pipW + gap), y, pipW, pipH, pipH / 2);
            }
            text(dc, 0.78, HINT, Graphics.FONT_XTINY, "Swipe = severity  START = log");
        }
    }

    // ----- Helpers -----

    //! Centered text at a fraction of the screen height.
    private function text(dc as Dc, yFrac as Float, color as Number, font as FontDefinition, s as String) as Void {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth() / 2, (dc.getHeight() * yFrac).toNumber(), font, s,
            Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    private function metric(dc as Dc, xFrac as Float, yFrac as Float, value as String, unit as String) as Void {
        var x = (dc.getWidth() * xFrac).toNumber();
        var y = (dc.getHeight() * yFrac).toNumber();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, Graphics.FONT_MEDIUM, value, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.setColor(GREY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y + dc.getFontHeight(Graphics.FONT_MEDIUM) / 2 + 4, Graphics.FONT_XTINY, unit,
            Graphics.TEXT_JUSTIFY_CENTER);
    }

    static function clock(min as Float) as String {
        var total = (min * 60).toNumber();
        return (total / 3600) + ":" + ((total % 3600) / 60).format("%02d") + ":" + (total % 60).format("%02d");
    }

    static function statusColor(status as String) as Number {
        if (status.equals("now")) { return ORANGE; }
        if (status.equals("soon")) { return YELLOW; }
        if (status.equals("hold")) { return BLUE; }
        return GREEN;
    }

    private function statusLabel(status as String) as String {
        if (status.equals("now")) { return "REFUEL"; }
        if (status.equals("soon")) { return "EAT SOON"; }
        if (status.equals("hold")) { return "DIGESTING"; }
        return "FUELED";
    }

    private function holdText(a as Dictionary) as String {
        var why = a[:holdWhy] as String;
        if (why.equals("gut")) {
            return "Paused: " + (a[:gutLabel] as String) + " " + (a[:gutAgo] as Number) + " min ago";
        }
        if (why.equals("cap")) {
            return "Paused: hourly cap";
        }
        return "Paused: ate recently";
    }
}

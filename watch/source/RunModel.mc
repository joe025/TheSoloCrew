import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.Application;
import Toybox.Attention;
import Toybox.FitContributor;
import Toybox.Lang;
import Toybox.Position;
import Toybox.Sensor;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

//! The watch's state and actions: the recording, the food plan, what's been
//! eaten, gut symptoms, refuel alerts, the current page and the gut menu.
//! Mirrors the phone's WatchControllerContext so both behave the same.
class RunModel {

    //! Pages, in swipe order.
    static const PAGES = ["RUN", "FUEL", "NEXT FUEL", "STOMACH"];
    static const GUT_PAGE = 3;
    static const SYMPTOMS = ["NAUSEA", "BLOATING", "CRAMPS", "CAN'T EAT"];
    static const SEVERITY_LABELS = ["", "Barely", "Mild", "Moderate", "Bad", "Severe"];
    //! After skipping an alert, don't alert again for this many minutes.
    static const SNOOZE_MIN = 10.0;
    static const TOAST_MS = 1200;
    //! Label for food logged with no plan, as on the phone.
    static const SNACK = "Snack";
    static const FOOD_MENU = 3;

    // Live readings
    var elapsedMin as Float = 0.0;
    var kcalBurned as Float = 0.0;
    var heartRate as Number? = null;
    var distanceKm as Float = 0.0;
    var gpsReady as Boolean = false;

    // The food plan (from the phone's plan code) and progress through it
    var plan as Array = [];
    var planIndex as Number = 0;
    var skipped as Number = 0;

    // What happened this run
    var fuelEvents as Array = [];
    var gutMarks as Array = [];
    var advice as Dictionary;
    var settings as Dictionary;

    // UI state
    var page as Number = 0;
    var alertActive as Boolean = false;
    //! 0 = closed, 1 = picking a symptom, 2 = picking severity, FOOD_MENU = picking a food.
    var menuStep as Number = 0;
    var menuSymptom as Number = 0;
    var menuSeverity as Number = 3;
    //! The foods offered in the food menu, and which one is highlighted.
    var foodMenu as Array = [];
    var foodChoice as Number = 0;
    var toast as String? = null;

    private var _session as Session? = null;
    private var _alerted as Boolean = false;
    private var _snoozeUntilMin as Float = 0.0;
    private var _toastUntil as Number = 0;
    private var _timer as Timer.Timer;
    private var _kcalField as Field? = null;
    private var _gutField as Field? = null;
    private var _totalField as Field? = null;
    //! Gut symptom code to write into the next FIT record, then clear.
    private var _pendingGut as Number = 0;

    function initialize() {
        settings = readSettings();
        plan = Plan.parse(readString("foodPlan"));
        advice = Refuel.advise(0.0, 0.0, [], [], nextKcal(), settings);
        Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
        // GPS on from the start, so it has a fix by the time you press START.
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:onPosition));
        _timer = new Timer.Timer();
        _timer.start(method(:onTick), 1000, true);
    }

    // ----- Settings and plan -----

    //! Refuel settings from the app's properties (editable in Garmin Connect).
    function readSettings() as Dictionary {
        var s = Refuel.defaultSettings();
        s[:servingKcal] = readNumber("servingKcal", 100);
        s[:ratio] = readNumber("replacementPct", 35).toFloat() / 100.0;
        s[:minGap] = readNumber("minGapMin", 20);
        s[:maxPerHour] = readNumber("maxKcalPerHour", 300);
        s[:gutHoldSeverity] = readNumber("gutHoldSeverity", 4);
        return s;
    }

    //! Settings changed in Garmin Connect (for example a new plan code).
    function reloadSettings() as Void {
        settings = readSettings();
        plan = Plan.parse(readString("foodPlan"));
        if (!isStarted()) {
            planIndex = 0;
        } else if (planIndex > plan.size()) {
            planIndex = plan.size();
        }
        refresh();
        flash(plan.size() > 0 ? "PLAN LOADED" : "SETTINGS SAVED");
    }

    private function readNumber(key as String, fallback as Number) as Number {
        var v = Application.Properties.getValue(key);
        return (v instanceof Number) ? v as Number : fallback;
    }

    private function readString(key as String) as String? {
        var v = Application.Properties.getValue(key);
        return (v instanceof String) ? v as String : null;
    }

    //! The next planned food, or null if there's no plan or it's finished.
    function nextItem() as Dictionary? {
        return planIndex < plan.size() ? plan[planIndex] as Dictionary : null;
    }

    //! The food after the next one, for "then: …".
    function itemAfterNext() as Dictionary? {
        return planIndex + 1 < plan.size() ? plan[planIndex + 1] as Dictionary : null;
    }

    function nextKcal() as Number? {
        var next = nextItem();
        return next == null ? null : next[:kcal] as Number;
    }

    //! What to eat next, for the screen: "2 Gel" or "~100 kcal".
    function nextLabel() as String {
        var next = nextItem();
        return next == null ? "~" + (settings[:servingKcal] as Number) + " kcal" : next[:label] as String;
    }

    function planKcal() as Number {
        var sum = 0;
        for (var i = 0; i < plan.size(); i++) {
            sum += (plan[i] as Dictionary)[:kcal] as Number;
        }
        return sum;
    }

    //! FUEL and NEXT FUEL, where START logs the next food.
    function isFuelPage() as Boolean {
        return page == 1 || page == 2;
    }

    function isStarted() as Boolean {
        return _session != null;
    }

    function isRecording() as Boolean {
        return _session != null && (_session as Session).isRecording();
    }

    // ----- Every second -----

    function onTick() as Void {
        var sensor = Sensor.getInfo();
        heartRate = (sensor != null) ? sensor.heartRate : null;

        if (_session != null) {
            var info = Activity.getActivityInfo();
            if (info != null) {
                if (info.timerTime != null) {
                    elapsedMin = (info.timerTime as Number).toFloat() / 60000.0;
                }
                if (info.calories != null) {
                    kcalBurned = (info.calories as Number).toFloat();
                }
                if (info.elapsedDistance != null) {
                    distanceKm = (info.elapsedDistance as Float) / 1000.0;
                }
            }
            writeFitFields();
        }

        advice = Refuel.advise(elapsedMin, kcalBurned, fuelEvents, gutMarks, nextKcal(), settings);
        checkAlert();

        if (toast != null && System.getTimer() > _toastUntil) {
            toast = null;
        }
        WatchUi.requestUpdate();
    }

    private function checkAlert() as Void {
        if (!(advice[:status] as String).equals("now")) {
            _alerted = false;
            alertActive = false;
            return;
        }
        if (_alerted || elapsedMin < _snoozeUntilMin || !isRecording()) {
            return;
        }
        _alerted = true;
        alertActive = true;
        page = 0;
        if (menuStep != FOOD_MENU) {
            menuStep = 0;
        }
        buzz(true);
    }

    //! Vibrate (and beep, where the watch allows it).
    function buzz(strong as Boolean) as Void {
        if (Attention has :vibrate) {
            var profile = strong
                ? [new Attention.VibeProfile(100, 500), new Attention.VibeProfile(0, 250), new Attention.VibeProfile(100, 500)]
                : [new Attention.VibeProfile(60, 150)];
            Attention.vibrate(profile);
        }
        if (strong && Attention has :playTone) {
            Attention.playTone(Attention.TONE_ALERT_HI);
        }
    }

    function onPosition(info as Position.Info) as Void {
        var q = info.accuracy;
        gpsReady = q != null && (q == Position.QUALITY_GOOD || q == Position.QUALITY_USABLE);
    }

    // ----- Recording -----

    function start() as Void {
        if (_session == null) {
            var session = ActivityRecording.createSession({ :name => "SoloCrew Run", :sport => Activity.SPORT_RUNNING });
            _kcalField = session.createField("kcal_eaten", 0, FitContributor.DATA_TYPE_UINT16,
                { :mesgType => FitContributor.MESG_TYPE_RECORD, :units => "kcal" });
            _gutField = session.createField("gut_symptom", 1, FitContributor.DATA_TYPE_UINT8,
                { :mesgType => FitContributor.MESG_TYPE_RECORD });
            _totalField = session.createField("total_kcal_eaten", 2, FitContributor.DATA_TYPE_UINT16,
                { :mesgType => FitContributor.MESG_TYPE_SESSION, :units => "kcal" });
            _session = session;
        }
        (_session as Session).start();
        buzz(false);
    }

    function pause() as Void {
        if (isRecording()) {
            (_session as Session).stop();
            buzz(false);
        }
    }

    function toggle() as Void {
        if (isRecording()) {
            pause();
        } else {
            start();
        }
    }

    //! Stop and save to Garmin Connect. Returns a summary of the run.
    function save() as Dictionary {
        var summary = summarize();
        if (_session != null) {
            var session = _session as Session;
            if (session.isRecording()) {
                session.stop();
            }
            writeFitFields();
            session.save();
        }
        finish();
        return summary;
    }

    function discard() as Void {
        if (_session != null) {
            var session = _session as Session;
            if (session.isRecording()) {
                session.stop();
            }
            session.discard();
        }
        finish();
        flash("DISCARDED");
    }

    private function summarize() as Dictionary {
        var worst = 0;
        var worstLabel = "";
        for (var i = 0; i < gutMarks.size(); i++) {
            var g = gutMarks[i] as Dictionary;
            if ((g[:severity] as Number) > worst) {
                worst = g[:severity] as Number;
                worstLabel = g[:label] as String;
            }
        }
        return {
            :minutes => elapsedMin,
            :km => distanceKm,
            :burned => kcalBurned.toNumber(),
            :eaten => totalEaten(),
            :foods => fuelEvents.size(),
            :skipped => skipped,
            :gutCount => gutMarks.size(),
            :worstGut => worst,
            :worstGutLabel => worstLabel
        };
    }

    private function finish() as Void {
        _session = null;
        _kcalField = null;
        _gutField = null;
        _totalField = null;
        elapsedMin = 0.0;
        kcalBurned = 0.0;
        distanceKm = 0.0;
        fuelEvents = [];
        gutMarks = [];
        planIndex = 0;
        skipped = 0;
        alertActive = false;
        _alerted = false;
        _snoozeUntilMin = 0.0;
        page = 0;
        menuStep = 0;
        refresh();
    }

    private function writeFitFields() as Void {
        if (_kcalField != null) {
            var eaten = totalEaten();
            (_kcalField as Field).setData(eaten);
            (_totalField as Field).setData(eaten);
            (_gutField as Field).setData(_pendingGut);
            _pendingGut = 0;
        }
    }

    function totalEaten() as Number {
        var sum = 0.0;
        for (var i = 0; i < fuelEvents.size(); i++) {
            sum += (fuelEvents[i] as Dictionary)[:kcal] as Float;
        }
        return sum.toNumber();
    }

    // ----- Actions -----

    //! Open the food list, with the next planned food highlighted.
    function openFoodMenu() as Void {
        foodMenu = Plan.choices(plan, planIndex, SNACK, settings[:servingKcal] as Number);
        foodChoice = 0;
        menuStep = FOOD_MENU;
    }

    function moveFoodChoice(step as Number) as Void {
        var n = foodMenu.size();
        if (n > 0) {
            foodChoice = (foodChoice + step + n) % n;
        }
    }

    //! Log the highlighted food. Eating the next planned food moves the plan on.
    function ateChosenFood() as Void {
        var item = foodMenu[foodChoice] as Dictionary;
        var label = item[:label] as String;
        var kcal = item[:kcal] as Number;
        fuelEvents.add({ :atMin => elapsedMin, :kcal => kcal.toFloat(), :label => label });
        var next = nextItem();
        if (next != null && (next[:label] as String).equals(label)) {
            planIndex++;
        }
        menuStep = 0;
        alertActive = false;
        flash("ATE " + label.toUpper());
        refresh();
    }

    //! Skip the next planned food and snooze the alert.
    function skip() as Void {
        if (nextItem() != null) {
            planIndex++;
            skipped++;
        }
        alertActive = false;
        _alerted = false;
        _snoozeUntilMin = elapsedMin + SNOOZE_MIN;
        flash("SKIPPED");
        refresh();
    }

    function logGut(symptom as Number, severity as Number) as Void {
        var label = (SYMPTOMS[symptom] as String).toLower();
        gutMarks.add({ :atMin => elapsedMin, :severity => severity, :label => label });
        // Saved in the FIT file as symptom * 10 + severity, e.g. 13 = nausea 3.
        _pendingGut = (symptom + 1) * 10 + severity;
        flash("LOGGED");
        refresh();
    }

    function flash(text as String) as Void {
        toast = text;
        _toastUntil = System.getTimer() + TOAST_MS;
        WatchUi.requestUpdate();
    }

    private function refresh() as Void {
        advice = Refuel.advise(elapsedMin, kcalBurned, fuelEvents, gutMarks, nextKcal(), settings);
        WatchUi.requestUpdate();
    }

    function nextPage() as Void {
        page = (page + 1) % PAGES.size();
        WatchUi.requestUpdate();
    }

    function previousPage() as Void {
        page = (page + PAGES.size() - 1) % PAGES.size();
        WatchUi.requestUpdate();
    }

    //! Most recent gut mark, or null.
    function lastGut() as Dictionary? {
        return gutMarks.size() > 0 ? gutMarks[gutMarks.size() - 1] as Dictionary : null;
    }

    //! Called when the app closes: never lose a run.
    function shutdown() as Void {
        _timer.stop();
        if (_session != null) {
            save();
        }
        Position.enableLocationEvents(Position.LOCATION_DISABLE, null);
    }
}

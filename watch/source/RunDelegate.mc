import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

//! Venu 4 controls, matching the phone's mock watch:
//! - START·STOP (KEY_ENTER): start/pause on the RUN page; open the food list on the
//!   FUEL and NEXT FUEL pages and on an alert; open the gut menu on the STOMACH page;
//!   select in menus.
//! - BACK (KEY_ESC): back; "skip" on an alert; when paused, Resume/Save/Discard.
//! - Swipe up/down, or tap the bottom/top half: change page or adjust the menu.
class RunDelegate extends WatchUi.InputDelegate {

    private var _model as RunModel;

    function initialize(model as RunModel) {
        InputDelegate.initialize();
        _model = model;
    }

    function onKey(keyEvent as KeyEvent) as Boolean {
        var key = keyEvent.getKey();
        if (key == WatchUi.KEY_ENTER) {
            onStartButton();
            return true;
        }
        if (key == WatchUi.KEY_ESC) {
            return onBackButton();
        }
        return false;
    }

    function onSwipe(swipeEvent as SwipeEvent) as Boolean {
        var dir = swipeEvent.getDirection();
        if (dir == WatchUi.SWIPE_UP) {
            next();
            return true;
        }
        if (dir == WatchUi.SWIPE_DOWN) {
            previous();
            return true;
        }
        return false;
    }

    function onTap(clickEvent as ClickEvent) as Boolean {
        var y = clickEvent.getCoordinates()[1];
        if (y < System.getDeviceSettings().screenHeight / 2) {
            previous();
        } else {
            next();
        }
        return true;
    }

    // ----- Buttons -----

    private function onStartButton() as Void {
        var m = _model;
        if (m.menuStep == RunModel.FOOD_MENU) {
            m.ateChosenFood();
        } else if (m.menuStep == 1) {
            m.menuStep = 2;
        } else if (m.menuStep == 2) {
            m.menuStep = 0;
            m.logGut(m.menuSymptom, m.menuSeverity);
        } else if (m.alertActive) {
            m.openFoodMenu();
        } else if (m.page == RunModel.GUT_PAGE) {
            m.menuStep = 1;
            m.menuSymptom = 0;
            m.menuSeverity = 3;
        } else if (m.isFuelPage() && m.isStarted()) {
            // Log food any time, not just when the REFUEL alert asks.
            m.openFoodMenu();
        } else {
            m.toggle();
        }
        WatchUi.requestUpdate();
    }

    //! Returns false only when the app should close (BACK before any run).
    private function onBackButton() as Boolean {
        var m = _model;
        if (m.menuStep == 2) {
            m.menuStep = 1;
        } else if (m.menuStep == 1 || m.menuStep == RunModel.FOOD_MENU) {
            m.menuStep = 0;
        } else if (m.alertActive) {
            m.skip();
        } else if (m.page != 0) {
            m.page = 0;
        } else if (!m.isStarted()) {
            return false;
        } else if (m.isRecording()) {
            m.flash("START to pause");
        } else {
            WatchUi.pushView(new SaveMenu(), new SaveMenuDelegate(m), WatchUi.SLIDE_UP);
        }
        WatchUi.requestUpdate();
        return true;
    }

    // ----- Swipes and taps -----

    //! Swipe up / tap bottom: next page, or move down the menu.
    private function next() as Void {
        var m = _model;
        if (m.menuStep == RunModel.FOOD_MENU) {
            m.moveFoodChoice(1);
        } else if (m.menuStep == 1) {
            m.menuSymptom = (m.menuSymptom + 1) % RunModel.SYMPTOMS.size();
        } else if (m.menuStep == 2) {
            m.menuSeverity = m.menuSeverity > 1 ? m.menuSeverity - 1 : 1;
        } else if (!m.alertActive) {
            m.nextPage();
        }
        WatchUi.requestUpdate();
    }

    //! Swipe down / tap top: previous page, or move up the menu.
    private function previous() as Void {
        var m = _model;
        var n = RunModel.SYMPTOMS.size();
        if (m.menuStep == RunModel.FOOD_MENU) {
            m.moveFoodChoice(-1);
        } else if (m.menuStep == 1) {
            m.menuSymptom = (m.menuSymptom + n - 1) % n;
        } else if (m.menuStep == 2) {
            m.menuSeverity = m.menuSeverity < 5 ? m.menuSeverity + 1 : 5;
        } else if (!m.alertActive) {
            m.previousPage();
        }
        WatchUi.requestUpdate();
    }
}

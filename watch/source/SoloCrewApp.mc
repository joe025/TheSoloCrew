import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

//! SoloCrew on the watch: records a run and tells you when to eat, based on
//! the calories the watch says you've burned. Works on its own, with no
//! phone needed during the run.
class SoloCrewApp extends Application.AppBase {

    private var _model as RunModel?;

    function initialize() {
        AppBase.initialize();
    }

    function getInitialView() as [Views] or [Views, InputDelegates] {
        var model = new RunModel();
        _model = model;
        return [new RunView(model), new RunDelegate(model)];
    }

    //! Settings changed in the Garmin Connect app.
    function onSettingsChanged() as Void {
        if (_model != null) {
            (_model as RunModel).reloadSettings();
        }
        WatchUi.requestUpdate();
    }

    function onStop(state as Dictionary?) as Void {
        if (_model != null) {
            (_model as RunModel).shutdown();
        }
    }
}

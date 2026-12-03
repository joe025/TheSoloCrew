import Toybox.Lang;
import Toybox.WatchUi;

//! Shown when you press BACK with the run paused, like Garmin's own apps.
class SaveMenu extends WatchUi.Menu2 {
    function initialize() {
        Menu2.initialize({ :title => "Run paused" });
        addItem(new WatchUi.MenuItem("Resume", null, :resume, null));
        addItem(new WatchUi.MenuItem("Save", "To Garmin Connect", :save, null));
        addItem(new WatchUi.MenuItem("Discard", null, :discard, null));
    }
}

class SaveMenuDelegate extends WatchUi.Menu2InputDelegate {

    private var _model as RunModel;

    function initialize(model as RunModel) {
        Menu2InputDelegate.initialize();
        _model = model;
    }

    function onSelect(item as MenuItem) as Void {
        var id = item.getId();
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        if (id == :resume) {
            _model.start();
        } else if (id == :save) {
            var summary = _model.save();
            WatchUi.pushView(new SummaryView(summary), new SummaryDelegate(), WatchUi.SLIDE_UP);
        } else if (id == :discard) {
            WatchUi.pushView(
                new WatchUi.Confirmation("Discard this run?"),
                new DiscardConfirmDelegate(_model),
                WatchUi.SLIDE_UP);
        }
    }
}

class DiscardConfirmDelegate extends WatchUi.ConfirmationDelegate {

    private var _model as RunModel;

    function initialize(model as RunModel) {
        ConfirmationDelegate.initialize();
        _model = model;
    }

    function onResponse(response as Confirm) as Boolean {
        if (response == WatchUi.CONFIRM_YES) {
            _model.discard();
        }
        return true;
    }
}

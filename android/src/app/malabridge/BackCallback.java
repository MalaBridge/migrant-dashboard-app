package app.malabridge;

import android.webkit.ValueCallback;

/** Result of "close an open panel?": leave the app only if nothing was open. */
final class BackCallback implements ValueCallback<String> {
    private final MainActivity activity;

    BackCallback(MainActivity activity) {
        this.activity = activity;
    }

    @Override
    public void onReceiveValue(String closedPanel) {
        if (!"true".equals(closedPanel)) activity.leave();
    }
}

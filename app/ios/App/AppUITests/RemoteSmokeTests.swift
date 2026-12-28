import XCTest

/// The WebKit journeys cover the remote's behavior. This checks the packaged app
/// boots in Capacitor, renders the React controls and can scan for simulated boots.
final class RemoteSmokeTests: XCTestCase {
    func testOpenBootPicker() throws {
        #if targetEnvironment(simulator)
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()

        // The native view appears before WebKit finishes exposing React's controls
        // to accessibility. Wait for the controls themselves on a cold simulator.
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 45), "Missing Capacitor WebView")

        // WebKit can expose CSS uppercase labels. Query from the app each time
        // because a modal can change which nested WebView contains the buttons.
        func button(_ title: String, timeout: TimeInterval = 30) -> XCUIElement {
            let match = app.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] %@", title)).firstMatch
            XCTAssertTrue(match.waitForExistence(timeout: timeout), "Missing button: \(title)")
            return match
        }

        button("Add", timeout: 60).tap()
        button("Bluetooth").tap()
        _ = button("Firewalker-3ED1")
        _ = button("Firewalker-7B20")
        #else
        throw XCTSkip("The smoke test expects the simulator's pretend boots.")
        #endif
    }
}

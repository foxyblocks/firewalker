import XCTest

/// The WebKit journeys cover the remote's behavior. This checks the packaged app
/// boots in Capacitor, renders the React controls and can scan for simulated boots.
final class RemoteSmokeTests: XCTestCase {
    func testOpenBootPicker() throws {
        #if targetEnvironment(simulator)
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()

        // The native splash screen alone does not mean the web bundle loaded.
        let remote = app.webViews.firstMatch
        XCTAssertTrue(remote.waitForExistence(timeout: 20))
        // WebKit can expose text-transform: uppercase in the accessibility label.
        func button(_ title: String) -> XCUIElement {
            remote.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] %@", title)).firstMatch
        }
        XCTAssertTrue(button("Add").waitForExistence(timeout: 15))
        button("Add").tap()

        XCTAssertTrue(button("Bluetooth").waitForExistence(timeout: 5))
        button("Bluetooth").tap()
        XCTAssertTrue(button("Firewalker-3ED1").waitForExistence(timeout: 5))
        XCTAssertTrue(button("Firewalker-7B20").waitForExistence(timeout: 5))
        #else
        throw XCTSkip("The smoke test expects the simulator's pretend boots.")
        #endif
    }
}

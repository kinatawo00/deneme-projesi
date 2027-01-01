import UIKit
import WebKit

final class ViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {

    private var webView: WKWebView!
    private let lightImpact = UIImpactFeedbackGenerator(style: .light)
    private let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
    private let heavyImpact = UIImpactFeedbackGenerator(style: .heavy)
    private let notificationFeedback = UINotificationFeedbackGenerator()

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersHomeIndicatorAutoHidden: Bool {
        return false
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        let baseColor = UIColor(red: 7.0/255.0, green: 11.0/255.0, blue: 20.0/255.0, alpha: 1.0)
        view.backgroundColor = baseColor

        lightImpact.prepare()
        mediumImpact.prepare()
        heavyImpact.prepare()
        notificationFeedback.prepare()

        let contentController = WKUserContentController()
        contentController.add(self, name: "iosHaptic")
        contentController.add(self, name: "iosThemeColor")

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.allowsInlineMediaPlayback = true

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = baseColor
        webView.scrollView.backgroundColor = baseColor
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.scrollView.showsHorizontalScrollIndicator = false

        view.addSubview(webView)

        if let indexURL = Bundle.main.url(forResource: "index", withExtension: "html") {
            webView.loadFileURL(indexURL, allowingReadAccessTo: indexURL.deletingLastPathComponent())
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "iosHaptic", let kind = message.body as? String {
            switch kind {
            case "match":
                heavyImpact.impactOccurred()
                heavyImpact.prepare()
            case "error":
                notificationFeedback.notificationOccurred(.error)
                notificationFeedback.prepare()
            case "clear":
                mediumImpact.impactOccurred()
                mediumImpact.prepare()
            default:
                lightImpact.impactOccurred()
                lightImpact.prepare()
            }
        } else if message.name == "iosThemeColor", let hex = message.body as? String {
            if let color = UIColor(hexString: hex) {
                view.backgroundColor = color
                webView.backgroundColor = color
                webView.scrollView.backgroundColor = color
            }
        }
    }

    deinit {
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "iosHaptic")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "iosThemeColor")
    }
}

private extension UIColor {
    convenience init?(hexString: String) {
        let cleaned = hexString.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        guard cleaned.count == 6, let value = UInt64(cleaned, radix: 16) else { return nil }
        let r = CGFloat((value >> 16) & 0xFF) / 255.0
        let g = CGFloat((value >> 8) & 0xFF) / 255.0
        let b = CGFloat(value & 0xFF) / 255.0
        self.init(red: r, green: g, blue: b, alpha: 1.0)
    }
}

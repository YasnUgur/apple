import SwiftUI
import Capacitor
import LocalAuthentication

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        TudarBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Uygulamanın kendi eklentilerini Capacitor köprüsüne kaydeder.
class TudarBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppLockPlugin())
    }
}

/// Açılış kilidi: Face ID / Touch ID, olmazsa cihaz şifresi (deviceOwnerAuthentication).
/// Yalnızca Apple'ın LocalAuthentication API'sini kullanır; biyometrik veri uygulamaya gelmez.
@objc(AppLockPlugin)
public class AppLockPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppLockPlugin"
    public let jsName = "AppLock"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise)
    ]

    @objc func status(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?
        let available = context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error)
        let biometry: String
        switch context.biometryType {
        case .faceID: biometry = "faceId"
        case .touchID: biometry = "touchId"
        default: biometry = "none"
        }
        call.resolve(["available": available, "biometry": biometry])
    }

    @objc func authenticate(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "TUDAR'ı açmak için kimliğini doğrula"
        let context = LAContext()
        context.localizedCancelTitle = "Vazgeç"
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, error in
            if success {
                call.resolve(["success": true])
            } else {
                let code = (error as? LAError)?.code.rawValue ?? -1
                call.resolve(["success": false, "code": code])
            }
        }
    }
}

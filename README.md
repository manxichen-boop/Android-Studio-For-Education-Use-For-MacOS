# Android Studio For Education Use For MacOS

A teaching simulator that looks and behaves like Android Studio. It runs in any browser on macOS (or anywhere), with nothing to install. It is meant for learning the Android development workflow on machines that can't run the real Android Studio.

> ⚠️ **Unofficial — not affiliated with or endorsed by Google. Android and Android Studio are trademarks of Google LLC.**
>
> **Not a real IDE.** It does not compile Kotlin or produce an APK. Layout XML is rendered by a small HTML renderer, and a subset of Kotlin is translated to JavaScript and run against a fake Android runtime. Use it to learn the workflow, then move to real Android Studio.

一个模仿 Android Studio 的教学工具：可以写 XML 布局和简化版 Kotlin，在模拟器里"运行"，观察 Build、Logcat 和 Activity 生命周期。不能生成真正的 APK。

![Screenshot](screenshot.png)

## Run it

```bash
open index.html          # macOS: opens in your default browser
```

No server, build step or dependencies. Projects are saved in the browser's `localStorage`.

## What you can practise

| Real Android Studio | In Android Studio For Education Use For MacOS |
|---|---|
| New Project wizard, templates, package name, minSdk | ✓ 5 templates (Empty, Counter, Login Form, Lifecycle Lab, Debug Challenge) |
| Project panel (Android view): manifests / kotlin+java / res / Gradle Scripts | ✓ real file structure |
| Layout editor with Code / Split / Design | ✓ live preview of `LinearLayout`, `FrameLayout`, simplified `ConstraintLayout`, `TextView`, `Button`, `EditText`, `CheckBox`, `Switch`, `ImageView` |
| Gradle sync and `assembleDebug` tasks in the Build window | ✓ simulated, with real-looking errors (`Unresolved reference`, `Val cannot be reassigned`, type mismatch, AAPT resource errors, `INSTALL_FAILED_OLDER_SDK`) |
| Emulator: boot, launcher, Back / Home / Overview / Rotate | ✓ with correct Activity lifecycle callbacks and state loss on rotation |
| Logcat with filters (`package:mine`, `tag:`, `level:`) | ✓ including crash stack traces (`NullPointerException`, `NumberFormatException`, `UninitializedPropertyAccessException`, `SuperNotCalledException`, `Resources$NotFoundException`) |
| Terminal (`./gradlew`, `adb`) | ✓ simulated commands |
| — | 🎓 Lessons panel with checkable exercises |

## Supported Kotlin (Edu subset)

`val`/`var`, `lateinit`, functions, `if / else`, `for (i in 1..n)`, string templates, `findViewById<T>(R.id.x)`, `setOnClickListener { }`, `setOnCheckedChangeListener { _, isChecked -> }`, `Toast.makeText(...).show()`, `Log.d/i/w/e`, `View.VISIBLE/GONE`, `getString(R.string.x)`, `Handler().postDelayed({ }, ms)`, lifecycle overrides (`onCreate` … `onDestroy`), and common String helpers (`toInt()`, `toIntOrNull()`, `isEmpty()`, `trim()`, `contains()` …).

Not supported (you get a clear error): `when`, multiple Activities / Intents, coroutines, RecyclerView, Compose.

## Project layout

```
index.html          UI shell
css/ide.css         dark IDE theme + Android widget styles
js/templates.js     project templates (real Android file structure)
js/highlight.js     Kotlin / XML / TOML syntax highlighting
js/layout.js        layout XML → HTML renderer
js/kotlin.js        Kotlin-subset checker + translator + exceptions
js/ide.js           IDE, Gradle build simulation, emulator, Logcat, terminal, lessons
```

## License

MIT

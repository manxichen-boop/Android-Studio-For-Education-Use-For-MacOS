# Android Studio For Education Use For MacOS

[English](#english) · [中文](#中文)

![Screenshot](screenshot.png)

> ⚠️ **Unofficial · 非官方** — Not affiliated with or endorsed by Google. Android and Android Studio are trademarks of Google LLC.
> 本项目与 Google 无关，也未获其认可。Android 和 Android Studio 是 Google LLC 的商标。

---

## English

### What is this?

A lightweight practice tool that **looks and feels like Android Studio** and runs in the browser on my Mac.

I made it for myself because I was too lazy to boot up Windows every time just to open Android Studio when all I wanted was to practise layouts, click listeners, Logcat and the Activity lifecycle. It's a personal learning toy, not a product.

### ❗ It cannot build real apps

- It does **not** compile Kotlin, run Gradle, or produce an APK.
- The "emulator" is a web page drawn with HTML. Nothing can be installed on a phone.
- Only a **small subset of Java and Kotlin** works (enough for beginner exercises). Fragments, RecyclerView, Jetpack Compose, coroutines and most real Android APIs are not there.
- Use it to learn the workflow. For a real app, use the real [Android Studio](https://developer.android.com/studio).

### How to use

1. Download or clone this repo:
   ```bash
   git clone https://github.com/manxichen-boop/Android-Studio-For-Education-Use-For-MacOS.git
   ```
2. Open `index.html` in Chrome or Safari (double-click it, or run `open index.html`). No install, no server, no internet needed.
3. Click **New Project**, pick a template, choose **Java** (default) or Kotlin, then **Finish**. Templates: Empty, Counter, Login Form, Lifecycle Lab, Debug Challenge, and four course-style ones: **RadioGroup**, **Spinner**, **ListView**, **Two Activities (Intent + putExtra)**.
4. Edit files in the **Project** panel on the left:
   - `res/layout/activity_main.xml`: the screen. Use **Code / Split / Design** to see a live preview.
   - `MainActivity.java`: the logic (`findViewById`, `setOnClickListener`, `Toast`, `Log.d`, `Intent` …).
5. Press **▶ Run** (or `Ctrl + R`). Watch the **Build** window, then the emulator boots and opens your app.
6. Play with it:
   - Emulator buttons **◀ Back / ● Home / ■ Overview / ⟲ Rotate** trigger real lifecycle callbacks (`onPause`, `onStop`, `onDestroy` …).
   - **Logcat** shows your `Log.d` messages and crash stack traces. Filter with `package:mine`, `tag:MainActivity`, `level:error`.
   - **Terminal** accepts a few fake commands: `./gradlew assembleDebug`, `adb devices`, `help`.
   - **🎓 Lessons** (left rail) has small exercises you can check off.

Projects are saved in your browser's `localStorage`. Clearing browser data deletes them.

---

## 中文

### 这是什么？

一个**长得像 Android Studio**、在 Mac 浏览器里就能跑的轻量练习工具。

做它纯粹是因为我懒：每次想练一下布局、点击事件、Logcat 或 Activity 生命周期，都得切到 Windows 再打开 Android Studio，太麻烦了。所以给自己做了这个小玩意儿，属于个人学习工具，不是正式产品。

### ❗ 它不能开发真实的 App

- **不会**真的编译 Kotlin，也不会运行 Gradle，更生成不了 APK。
- "模拟器"只是一个用 HTML 画出来的网页，装不到手机上。
- 只支持**一小部分 Java 和 Kotlin 写法**（够做入门练习）。Fragment、RecyclerView、Jetpack Compose、协程等大部分真正的 Android 功能都没有。
- 拿它来熟悉开发流程就好，要做真正的 App 请用正版 [Android Studio](https://developer.android.com/studio)。

### 使用方法

1. 下载或 clone 这个仓库：
   ```bash
   git clone https://github.com/manxichen-boop/Android-Studio-For-Education-Use-For-MacOS.git
   ```
2. 用 Chrome 或 Safari 打开 `index.html`（双击，或在终端运行 `open index.html`）。不用安装、不用启动服务器，也不用联网。
3. 点 **New Project**，选一个模板，语言选 **Java**（默认）或 Kotlin，再点 **Finish**。模板有：Empty、Counter、Login Form、Lifecycle Lab、Debug Challenge，以及四个跟课程对应的：**RadioGroup**、**Spinner**、**ListView**、**两个 Activity 跳转传值（Intent + putExtra）**。
4. 在左侧 **Project** 面板里改文件：
   - `res/layout/activity_main.xml`：界面布局。可以切换 **Code / Split / Design**，实时预览。
   - `MainActivity.java`：逻辑代码（`findViewById`、`setOnClickListener`、`Toast`、`Log.d`、`Intent` 等）。
5. 点 **▶ Run**（或按 `Ctrl + R`）。先看 **Build** 窗口里的构建过程，然后模拟器开机并打开你的 App。
6. 可以试试：
   - 模拟器上的 **◀ 返回 / ● 主页 / ■ 多任务 / ⟲ 旋转**，会触发真实的生命周期回调（`onPause`、`onStop`、`onDestroy` 等）。
   - **Logcat** 显示你的 `Log.d` 日志和崩溃时的报错堆栈，可以用 `package:mine`、`tag:MainActivity`、`level:error` 过滤。
   - **Terminal** 支持几个模拟命令：`./gradlew assembleDebug`、`adb devices`、`help`。
   - 左侧栏的 **🎓 Lessons** 有几个可以打勾的小练习。

项目保存在浏览器的 `localStorage` 里，清除浏览器数据会把它们一起删掉。

---

## Supported code · 支持的写法

**Java (Edu subset)** — `findViewById`, anonymous listener classes (`View.OnClickListener`, `RadioGroup.OnCheckedChangeListener`, `AdapterView.OnItemClickListener / OnItemSelectedListener`), lambdas `v -> { }`, `android:onClick="method"`, `Toast`, `Log`, `Intent` + `putExtra` / `getStringExtra` / `getIntExtra`, `startActivity`, `finish()`, `ArrayAdapter` (incl. `createFromResource` with `R.array`), `ListView`, `Spinner`, `RadioGroup`, `if / else`, `switch`, `for`, arrays, `Integer.parseInt`, `String.valueOf`, lifecycle overrides.

Java errors look like `javac` output: `';' expected`, `cannot find symbol`, using `this` as a Context inside a listener, a method used without `()`, `=` instead of `==` in `if`. Warnings: Toast without `show()`, comparing Strings with `==`, missing `super.onXxx()`. Runtime crashes: `NullPointerException`, `NumberFormatException`, `Resources$NotFoundException` (`setText(int)`), `ActivityNotFoundException` (activity not in the Manifest), `IllegalStateException` (wrong `android:onClick` method).

**Kotlin (Edu subset)** — `val`/`var`, `lateinit`, functions, `if / else`, `for (i in 1..n)`, string templates `"$x"`, `findViewById<T>(R.id.x)`, `setOnClickListener { }`, `Toast`, `Log`, lifecycle overrides, common String helpers.

Not supported (you get a clear error) · 不支持（会给出明确报错）：Kotlin `when`, Kotlin Intents, coroutines, Fragments, RecyclerView, Compose.

## Project files · 项目结构

```
index.html          UI shell · 界面
css/ide.css         IDE theme + Android widget styles · 样式
js/templates.js     project templates · 项目模板
js/highlight.js     Kotlin / XML syntax highlighting · 语法高亮
js/layout.js        layout XML → HTML renderer · 布局渲染
js/kotlin.js        Kotlin-subset checker & translator · Kotlin 子集检查与转换
js/java.js          Java-subset checker & translator · Java 子集检查与转换
js/ide.js           IDE, fake Gradle build, emulator, Logcat, terminal, lessons · 主逻辑
```

## License

MIT

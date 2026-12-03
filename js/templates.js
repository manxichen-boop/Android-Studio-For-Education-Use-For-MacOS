/* Project templates for Android Studio For Education Use For MacOS.
 * Each template returns { layout, activity, strings } given the project info.
 * Files follow the real Android project structure so students learn where things live. */
(function () {
  const XMLNS = 'xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:app="http://schemas.android.com/apk/res-auto"\n    xmlns:tools="http://schemas.android.com/tools"';

  const T = {};

  T.empty = {
    title: 'Empty Views Activity',
    desc: 'One screen, one TextView',
    thumb: 'Hello World!',
    layout: () => `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout ${XMLNS}
    android:id="@+id/main"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center"
    tools:context=".MainActivity">

    <TextView
        android:id="@+id/helloText"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/hello" />

</LinearLayout>
`,
    activity: (pkg) => `package ${pkg}

import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
    }
}
`,
    strings: { hello: 'Hello World!' }
  };

  T.counter = {
    title: 'Counter App',
    desc: 'Buttons, click listeners, state',
    thumb: '0  [ + ]',
    layout: () => `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout ${XMLNS}
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center"
    android:padding="24dp"
    tools:context=".MainActivity">

    <TextView
        android:id="@+id/countText"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="0"
        android:textSize="64sp"
        android:textStyle="bold" />

    <LinearLayout
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:layout_marginTop="24dp">

        <Button
            android:id="@+id/minusButton"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="-"
            android:layout_marginEnd="16dp" />

        <Button
            android:id="@+id/plusButton"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="+" />
    </LinearLayout>

    <Button
        android:id="@+id/resetButton"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:text="@string/reset" />

</LinearLayout>
`,
    activity: (pkg) => `package ${pkg}

import android.os.Bundle
import android.util.Log
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private var count = 0
    private lateinit var countText: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        countText = findViewById<TextView>(R.id.countText)
        val plusButton = findViewById<Button>(R.id.plusButton)
        val minusButton = findViewById<Button>(R.id.minusButton)
        val resetButton = findViewById<Button>(R.id.resetButton)

        plusButton.setOnClickListener {
            count++
            updateUi()
        }

        minusButton.setOnClickListener {
            if (count > 0) {
                count--
                updateUi()
            } else {
                Toast.makeText(this, "Already zero", Toast.LENGTH_SHORT).show()
            }
        }

        resetButton.setOnClickListener {
            count = 0
            updateUi()
        }
    }

    private fun updateUi() {
        countText.text = "$count"
        Log.d("MainActivity", "count = $count")
    }
}
`,
    strings: { reset: 'Reset' }
  };

  T.login = {
    title: 'Login Form',
    desc: 'EditText, validation, Toast',
    thumb: '[email] [••••] LOGIN',
    layout: () => `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout ${XMLNS}
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="24dp"
    tools:context=".MainActivity">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/welcome"
        android:textSize="28sp"
        android:textStyle="bold"
        android:layout_marginTop="32dp" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="@string/subtitle"
        android:textColor="@color/grey"
        android:layout_marginBottom="32dp" />

    <EditText
        android:id="@+id/emailInput"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:hint="Email"
        android:inputType="textEmailAddress" />

    <EditText
        android:id="@+id/passwordInput"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:hint="Password"
        android:inputType="textPassword" />

    <CheckBox
        android:id="@+id/rememberBox"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="Remember me" />

    <Button
        android:id="@+id/loginButton"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="16dp"
        android:text="@string/login" />

    <TextView
        android:id="@+id/resultText"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="16dp"
        android:gravity="center"
        android:text="" />

</LinearLayout>
`,
    activity: (pkg) => `package ${pkg}

import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val emailInput = findViewById<EditText>(R.id.emailInput)
        val passwordInput = findViewById<EditText>(R.id.passwordInput)
        val rememberBox = findViewById<CheckBox>(R.id.rememberBox)
        val loginButton = findViewById<Button>(R.id.loginButton)
        val resultText = findViewById<TextView>(R.id.resultText)

        loginButton.setOnClickListener {
            val email = emailInput.text.toString().trim()
            val password = passwordInput.text.toString()

            if (email.isEmpty() || password.isEmpty()) {
                Toast.makeText(this, "Please fill in both fields", Toast.LENGTH_SHORT).show()
            } else if (!email.contains("@")) {
                emailInput.error = "Invalid email"
            } else if (password.length < 6) {
                resultText.text = "Password must be at least 6 characters"
            } else {
                Log.i("Login", "Logged in as $email, remember = \${rememberBox.isChecked}")
                resultText.text = "Welcome, \${email.substringBefore("@")}!"
                loginButton.isEnabled = false
            }
        }
    }
}
`,
    strings: { welcome: 'Welcome back', subtitle: 'Sign in to continue', login: 'Log in' }
  };

  T.lifecycle = {
    title: 'Lifecycle Lab',
    desc: 'Watch onCreate → onDestroy in Logcat',
    thumb: 'onCreate()\nonStart()\nonResume()',
    layout: () => `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout ${XMLNS}
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:padding="20dp"
    tools:context=".MainActivity">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Activity Lifecycle Lab"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:textColor="@color/grey"
        android:text="Press Home, Back, Overview or Rotate on the emulator and watch Logcat (filter: tag:Lifecycle)." />

    <TextView
        android:id="@+id/tapText"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="24dp"
        android:text="Taps: 0"
        android:textSize="20sp" />

    <Button
        android:id="@+id/tapButton"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="Tap me" />

    <TextView
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="24dp"
        android:textColor="@color/grey"
        android:text="Question: tap a few times, then rotate. Why does the number go back to 0?" />

</LinearLayout>
`,
    activity: (pkg) => `package ${pkg}

import android.os.Bundle
import android.util.Log
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private val TAG = "Lifecycle"
    private var taps = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        Log.d(TAG, "onCreate()")

        val tapText = findViewById<TextView>(R.id.tapText)
        findViewById<Button>(R.id.tapButton).setOnClickListener {
            taps++
            tapText.text = "Taps: $taps"
        }
    }

    override fun onStart() {
        super.onStart()
        Log.d(TAG, "onStart()")
    }

    override fun onResume() {
        super.onResume()
        Log.d(TAG, "onResume()")
    }

    override fun onPause() {
        super.onPause()
        Log.d(TAG, "onPause()")
    }

    override fun onStop() {
        super.onStop()
        Log.d(TAG, "onStop()")
    }

    override fun onRestart() {
        super.onRestart()
        Log.d(TAG, "onRestart()")
    }

    override fun onDestroy() {
        super.onDestroy()
        Log.d(TAG, "onDestroy()")
    }
}
`,
    strings: {}
  };

  T.broken = {
    title: 'Debug Challenge',
    desc: 'A broken app: fix the build & crash',
    thumb: '✕ Unresolved\nreference',
    layout: () => `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout ${XMLNS}
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center_horizontal"
    android:padding="24dp"
    tools:context=".MainActivity">

    <TextView
        android:id="@+id/greeting"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="48dp"
        android:text="Debug me!"
        android:textSize="24sp" />

    <EditText
        android:id="@+id/ageInput"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="24dp"
        android:hint="Your age" />

    <Button
        android:id="@+id/checkButton"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:text="Check" />

</LinearLayout>
`,
    activity: (pkg) => `package ${pkg}

import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

// CHALLENGE 1: the build fails. Read the Build window and fix the id.
// CHALLENGE 2: after it builds, press Check with an empty box -> the app crashes.
//              Read the stack trace in Logcat, then use toIntOrNull() instead.

class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val greeting = findViewById<TextView>(R.id.greetingText)
        val ageInput = findViewById<EditText>(R.id.ageInput)
        val checkButton = findViewById<Button>(R.id.checkButton)

        checkButton.setOnClickListener {
            val age = ageInput.text.toString().toInt()
            if (age >= 18) {
                greeting.text = "You are an adult"
            } else {
                greeting.text = "You are $age"
            }
        }
    }
}
`,
    strings: {}
  };

  function slug(name) {
    return name.replace(/[^A-Za-z0-9]/g, '') || 'MyApplication';
  }

  function makeProject(tplKey, name, pkg, minSdk) {
    const t = T[tplKey];
    const pkgPath = pkg.replace(/\./g, '/');
    const strings = Object.assign({ app_name: name }, t.strings);
    const stringsXml = '<resources>\n' + Object.entries(strings)
      .map(([k, v]) => `    <string name="${k}">${v}</string>`).join('\n') + '\n</resources>\n';
    const files = {};
    files['app/src/main/AndroidManifest.xml'] = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.${slug(name)}">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />

                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`;
    files[`app/src/main/java/${pkgPath}/MainActivity.kt`] = t.activity(pkg);
    files['app/src/main/res/layout/activity_main.xml'] = t.layout();
    files['app/src/main/res/values/strings.xml'] = stringsXml;
    files['app/src/main/res/values/colors.xml'] = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="black">#FF000000</color>
    <color name="white">#FFFFFFFF</color>
    <color name="grey">#FF6B6B6B</color>
    <color name="purple_500">#FF6750A4</color>
    <color name="teal_200">#FF03DAC5</color>
</resources>
`;
    files['app/src/main/res/values/themes.xml'] = `<resources xmlns:tools="http://schemas.android.com/tools">
    <!-- Base application theme. -->
    <style name="Base.Theme.${slug(name)}" parent="Theme.Material3.DayNight">
        <!-- Customize your light theme here. -->
        <!-- <item name="colorPrimary">@color/my_light_primary</item> -->
    </style>

    <style name="Theme.${slug(name)}" parent="Base.Theme.${slug(name)}" />
</resources>
`;
    files['app/build.gradle.kts'] = `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${minSdk}
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    kotlinOptions {
        jvmTarget = "11"
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.androidx.activity)
    implementation(libs.androidx.constraintlayout)
    testImplementation(libs.junit)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
}
`;
    files['build.gradle.kts'] = `// Top-level build file where you can add configuration options common to all sub-projects/modules.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
}
`;
    files['settings.gradle.kts'] = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${name}"
include(":app")
`;
    files['gradle/libs.versions.toml'] = `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
coreKtx = "1.15.0"
appcompat = "1.7.0"
material = "1.12.0"
activity = "1.9.3"
constraintlayout = "2.2.0"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-appcompat = { group = "androidx.appcompat", name = "appcompat", version.ref = "appcompat" }
material = { group = "com.google.android.material", name = "material", version.ref = "material" }
androidx-activity = { group = "androidx.activity", name = "activity", version.ref = "activity" }
androidx-constraintlayout = { group = "androidx.constraintlayout", name = "constraintlayout", version.ref = "constraintlayout" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
`;
    return {
      id: 'p' + Date.now().toString(36),
      name, pkg, minSdk: Number(minSdk), template: tplKey,
      files, open: [`app/src/main/java/${pkgPath}/MainActivity.kt`, 'app/src/main/res/layout/activity_main.xml'],
      active: `app/src/main/res/layout/activity_main.xml`, created: Date.now()
    };
  }

  window.DSE_TEMPLATES = T;
  window.DSE_makeProject = makeProject;
})();

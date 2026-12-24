plugins {
    id("com.android.application")
}

// číslo verzie: z GitHub Actions (-PversionCode=...), inak 1
val vCode = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1

android {
    namespace = "sk.hmkac.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "sk.hmkac.app"
        minSdk = 26
        targetSdk = 34
        versionCode = vCode
        versionName = "1.$vCode"
    }

    signingConfigs {
        create("hmkac") {
            // vlastný kľúč uložený v repozitári, aby sa dali nové verzie inštalovať cez staré
            storeFile = file("../keystore/hmkac.jks")
            storePassword = "hmkacapp"
            keyAlias = "hmkac"
            keyPassword = "hmkacapp"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("hmkac")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/web"))
}

// skopíruje web z ../../hmkac do assets/www
val copyWeb by tasks.registering(Sync::class) {
    from("../../hmkac") {
        include("index.html", "style.css", "icon.svg", "js/**", "fonts/**")
    }
    into(layout.buildDirectory.dir("generated/web/www"))
}
tasks.named("preBuild") { dependsOn(copyWeb) }

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.core:core:1.13.1")
}

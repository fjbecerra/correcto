export JAVA_HOME := /Applications/Android Studio.app/Contents/jbr/Contents/Home
export PATH := $(JAVA_HOME)/bin:$(PATH)

.PHONY: all build release deploy

all: build, release, deploy

build:
	npx expo run:android

release:
	npx expo run:android --variant release

deploy:
	adb install android/app/build/outputs/apk/release/app-release.apk

release-deploy:
	npx eas build --platform android --profile production

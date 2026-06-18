# PlantAI Android Client

Android mobile application for the PlantAI system. The application is built using Android WebView and serves as a mobile client for the PlantAI backend API.

## Features

* Mobile interface for PlantAI
* Image upload from gallery
* Photo capture using device camera
* Authentication support via WebView local storage
* Pull-to-refresh functionality
* Responsive web interface
* Android permissions handling for image access

## Technologies

* Kotlin
* Android SDK
* WebView
* View Binding
* SwipeRefreshLayout
* FileProvider

## Project Structure

The application loads the frontend from the `assets` directory and displays it through Android WebView.

```text
app/
├── src/main/assets/      # HTML, CSS, JavaScript frontend
├── java/                 # Android application logic
├── res/                  # Resources
└── AndroidManifest.xml
```

## Requirements

* Android Studio
* Android SDK 24+
* Running PlantAI backend server

## Installation

1. Clone the repository.

```bash
git clone <repository_url>
```

2. Open the project in Android Studio.

3. Build and run the application on an emulator or Android device.

## Backend Dependency

This application requires the PlantAI backend API to be running.

The Android client acts as a WebView wrapper around the frontend and communicates with the backend API for:

* User authentication
* Disease prediction
* Prediction history
* User profile management

Without the backend server, most application functionality will be unavailable.

## Related Components

The complete PlantAI system consists of:

* Android Client (this repository)
* FastAPI Backend
* PostgreSQL Database
* Deep Learning Model (EfficientNet-B0)
* Docker Deployment Environment

## License

This project was developed as part of a diploma thesis and is provided for educational and research purposes.

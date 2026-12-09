
#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>

// WiFi settings
const char* ssid = "Wokwi-GUEST";
const char* password = "";

// Website alert URL
const char* alertUrl =
"https://complaint-management-portal-8z92.onrender.com/api/hardware/alerts";

// ESP32 pins
const int ledPin = 2;
const int buzzerPin = 4;

// Alert checking
unsigned long lastAlertCheck = 0;
const unsigned long alertInterval = 5000;

String lastComplaintId = "";

// LED blinking and buzzer
void soundAlert() {

  Serial.println("HIGH PRIORITY COMPLAINT DETECTED!");

  for (int i = 0; i < 10; i++) {

    digitalWrite(ledPin, HIGH);
    tone(buzzerPin, 1000);
    delay(200);

    digitalWrite(ledPin, LOW);
    noTone(buzzerPin);
    delay(200);
  }

  digitalWrite(ledPin, LOW);
  noTone(buzzerPin);

  Serial.println("Alert completed!");
}

// WiFi connection
void connectWiFi() {

  WiFi.mode(WIFI_STA);
  WiFi.begin("Wokwi-GUEST", "", 6);

  Serial.println("Connecting to Wokwi WiFi...");

  int attempts = 0;

  while (WiFi.status() != WL_CONNECTED && attempts < 40) {

    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("\nWiFi Connected!");

    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());

    Serial.println("Complaint Alert System Ready!");

  } else {

    Serial.println("\nWiFi connection failed!");
  }
}

// Check website complaints
void checkWebsiteAlerts() {

  if (WiFi.status() != WL_CONNECTED) {

    Serial.println("WiFi disconnected. Reconnecting...");
    connectWiFi();
    return;
  }

  WiFiClientSecure client;
  client.setInsecure();
  client.setHandshakeTimeout(30);

  HTTPClient http;

  http.setConnectTimeout(15000);
  http.setTimeout(15000);
  http.setReuse(false);
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);

  Serial.println("Checking website alerts...");

  if (!http.begin(client, alertUrl)) {

    Serial.println("Unable to connect to alert server");
    return;
  }

  int response = http.GET();

  if (response == HTTP_CODE_OK) {

    String result = http.getString();

    Serial.println("Website Alert Response:");
    Serial.println(result);

    bool newAlert =
      result.indexOf("\"alert\":true") >= 0;

    if (newAlert) {

      int idPosition =
        result.indexOf("\"complaintId\":");

      if (idPosition >= 0) {

        int start = idPosition + 14;
        int finish = result.indexOf("}", start);

        if (finish < 0) {
          finish = result.indexOf(",", start);
        }

        if (finish > start) {

          String complaintId =
            result.substring(start, finish);

          complaintId.trim();

          if (complaintId != "null" &&
              complaintId != lastComplaintId) {

            lastComplaintId = complaintId;

            soundAlert();
          }
        }
      }

    } else {

      Serial.println("No new high-priority complaint.");
    }

  } else {

    Serial.print("Alert Check Error: ");
    Serial.println(response);
    Serial.println(http.errorToString(response));
  }

  http.end();
}

// Setup
void setup() {

  Serial.begin(115200);

  pinMode(ledPin, OUTPUT);
  pinMode(buzzerPin, OUTPUT);

  digitalWrite(ledPin, LOW);
  noTone(buzzerPin);

  // Connect WiFi first
  connectWiFi();
}

// Main loop
void loop() {

  // Check website every 5 seconds
  if (millis() - lastAlertCheck >= alertInterval) {

    lastAlertCheck = millis();

    checkWebsiteAlerts();
  }

  delay(50);
}

/*
 * =====================================================
 *  INTELLIBIN — Smart Waste Management System
 *  ESP32 Firmware v2.1.3
 * =====================================================
 *  Hardware:
 *    - ESP32 Dev Module
 *    - HC-SR04 Ultrasonic Sensor (Fill Level)
 *    - IR Proximity Sensor     (Lid Trigger)
 *    - SG90 Servo Motor        (Lid Actuator)
 *  
 *  Cloud: ThingSpeak IoT Platform (REST API)
 *  Author: Tannu Yadav | VIT-AP University | 2026
 * =====================================================
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <ESP32Servo.h>
#include <ArduinoJson.h>

// ===== WiFi Credentials =====
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// ===== ThingSpeak Config =====
const char* THINGSPEAK_WRITE_KEY = "YOUR_WRITE_API_KEY";
const char* THINGSPEAK_URL       = "http://api.thingspeak.com/update";
const long  CHANNEL_ID           = 0000000; // Replace with your channel ID

// ===== Municipal Alert Endpoint (optional) =====
const char* ALERT_ENDPOINT = "https://your-alert-server.com/api/alert";
const char* BIN_ID         = "BIN-001";
const char* ZONE           = "Zone A";

// ===== Hardware Pin Config =====
#define TRIG_PIN    5   // HC-SR04 Trigger
#define ECHO_PIN    18  // HC-SR04 Echo
#define IR_PIN      19  // IR Sensor Output
#define SERVO_PIN   21  // SG90 Servo PWM
#define LED_GREEN   2   // Status LED (onboard)
#define LED_RED     4   // Alert LED

// ===== Physical Bin Config =====
#define BIN_HEIGHT_CM     40    // Total bin height in cm
#define ALERT_THRESHOLD   80    // Alert when fill >= 80%
#define CRITICAL_THRESHOLD 90   // Critical alert threshold
#define LID_OPEN_ANGLE    90    // Servo angle for open lid
#define LID_CLOSE_ANGLE   0     // Servo angle for closed lid
#define LID_OPEN_DURATION 3000  // ms — lid stays open

// ===== Timing =====
#define SENSOR_INTERVAL   5000  // Read sensors every 5s
#define UPLOAD_INTERVAL   15000 // Push to ThingSpeak every 15s (free tier limit)

// ===== State =====
Servo lidServo;
unsigned long lastSensorRead  = 0;
unsigned long lastUpload      = 0;
unsigned long lidOpenTime     = 0;
bool lidIsOpen                = false;
bool alertSent                = false;
int  currentFillPercent       = 0;
float currentTemp             = 0.0;

// ===== WiFi Setup =====
void connectWiFi() {
  Serial.print("[WiFi] Connecting to ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n[WiFi] Connected! IP: " + WiFi.localIP().toString());
    digitalWrite(LED_GREEN, HIGH);
  } else {
    Serial.println("\n[WiFi] Failed to connect — running offline");
  }
}

// ===== HC-SR04: Read Distance =====
long readDistanceCM() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  long duration = pulseIn(ECHO_PIN, HIGH, 30000); // 30ms timeout
  if (duration == 0) return -1; // No echo — sensor error
  return duration * 0.034 / 2;  // Convert to cm
}

// ===== Calculate Fill Percentage =====
int getFillPercent() {
  long dist = readDistanceCM();
  if (dist < 0 || dist > BIN_HEIGHT_CM + 5) {
    Serial.println("[Sensor] Ultrasonic read error — skipping");
    return currentFillPercent; // Return last known value
  }
  // Clamp distance within bin height
  dist = constrain(dist, 0, BIN_HEIGHT_CM);
  int fill = ((BIN_HEIGHT_CM - dist) * 100) / BIN_HEIGHT_CM;
  Serial.printf("[Sensor] Distance: %ldcm → Fill: %d%%\n", dist, fill);
  return fill;
}

// ===== Read Temperature (internal ESP32 sensor approximation) =====
float readTemperature() {
  // In production, connect a DHT22 or DS18B20 for accurate temp readings
  // For now, uses ESP32's internal temperature sensor as approximation
  return temperatureRead(); // Returns Celsius
}

// ===== Lid Control =====
void openLid() {
  if (!lidIsOpen) {
    lidServo.write(LID_OPEN_ANGLE);
    lidIsOpen   = true;
    lidOpenTime = millis();
    Serial.println("[Lid] Opened via IR trigger");
  } else {
    // Already open — reset the timer
    lidOpenTime = millis();
  }
}

void closeLid() {
  if (lidIsOpen) {
    lidServo.write(LID_CLOSE_ANGLE);
    lidIsOpen = false;
    Serial.println("[Lid] Closed");
  }
}

void checkLid() {
  int irValue = digitalRead(IR_PIN);
  if (irValue == LOW) {   // LOW = object detected (active-low sensor)
    openLid();
  }
  if (lidIsOpen && (millis() - lidOpenTime > LID_OPEN_DURATION)) {
    closeLid();
  }
}

// ===== Push Data to ThingSpeak =====
bool pushToThingSpeak(int fill, float temp) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[Upload] WiFi not connected — skipping");
    return false;
  }
  HTTPClient http;
  String url = String(THINGSPEAK_URL) +
               "?api_key=" + THINGSPEAK_WRITE_KEY +
               "&field1=" + String(fill) +
               "&field2=" + String(temp, 1) +
               "&field3=" + String(BIN_ID) +
               "&field4=" + String(ZONE);
  http.begin(url);
  int httpCode = http.GET();
  String response = http.getString();
  http.end();
  if (httpCode == 200 && response != "0") {
    Serial.printf("[ThingSpeak] Pushed: fill=%d%%, temp=%.1f°C | Entry: %s\n", fill, temp, response.c_str());
    return true;
  } else {
    Serial.printf("[ThingSpeak] Upload failed — HTTP %d | Response: %s\n", httpCode, response.c_str());
    return false;
  }
}

// ===== Send Municipal Alert =====
void sendMunicipalAlert(int fill, bool isCritical) {
  if (WiFi.status() != WL_CONNECTED) return;
  HTTPClient http;
  http.begin(ALERT_ENDPOINT);
  http.addHeader("Content-Type", "application/json");
  StaticJsonDocument<200> doc;
  doc["bin_id"]     = BIN_ID;
  doc["zone"]       = ZONE;
  doc["fill"]       = fill;
  doc["critical"]   = isCritical;
  doc["timestamp"]  = millis();
  String body;
  serializeJson(doc, body);
  int httpCode = http.POST(body);
  http.end();
  Serial.printf("[Alert] Municipal alert sent — HTTP %d | Fill: %d%%\n", httpCode, fill);
}

// ===== Check Alert Thresholds =====
void checkAlerts(int fill) {
  if (fill >= ALERT_THRESHOLD && !alertSent) {
    bool critical = (fill >= CRITICAL_THRESHOLD);
    Serial.printf("[ALERT] %s: BIN %s is %d%% full!\n",
      critical ? "CRITICAL" : "WARNING", BIN_ID, fill);
    digitalWrite(LED_RED, HIGH);
    sendMunicipalAlert(fill, critical);
    alertSent = true;
  }
  // Reset alert flag after bin is emptied/collected
  if (fill < 70) {
    alertSent = false;
    digitalWrite(LED_RED, LOW);
  }
}

// ===== Print Status to Serial =====
void printStatus(int fill, float temp) {
  Serial.println("╔══════════════════════════════╗");
  Serial.printf ("║  BIN: %-6s  ZONE: %-8s  ║\n", BIN_ID, ZONE);
  Serial.printf ("║  Fill:  %3d%%                 ║\n", fill);
  Serial.printf ("║  Temp:  %.1f°C               ║\n", temp);
  Serial.printf ("║  Lid:   %-4s                 ║\n", lidIsOpen ? "OPEN" : "SHUT");
  Serial.printf ("║  Alert: %-4s                 ║\n", alertSent ? "SENT" : "NONE");
  Serial.println("╚══════════════════════════════╝");
}

// ===== SETUP =====
void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println("\n===== INTELLIBIN v2.1.3 BOOT =====");

  // Pin setup
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(IR_PIN,   INPUT_PULLUP);
  pinMode(LED_GREEN, OUTPUT);
  pinMode(LED_RED,   OUTPUT);

  // Servo
  lidServo.attach(SERVO_PIN);
  lidServo.write(LID_CLOSE_ANGLE);
  delay(500);

  // WiFi
  connectWiFi();

  Serial.println("[Boot] Intellibin ready!");
  Serial.printf("[Config] Bin Height: %dcm | Alert: %d%% | Critical: %d%%\n",
    BIN_HEIGHT_CM, ALERT_THRESHOLD, CRITICAL_THRESHOLD);
}

// ===== MAIN LOOP =====
void loop() {
  unsigned long now = millis();

  // 1. Check IR sensor and control lid every loop iteration (fast)
  checkLid();

  // 2. Read sensors every SENSOR_INTERVAL
  if (now - lastSensorRead >= SENSOR_INTERVAL) {
    lastSensorRead = now;
    currentFillPercent = getFillPercent();
    currentTemp = readTemperature();
    checkAlerts(currentFillPercent);
    printStatus(currentFillPercent, currentTemp);
  }

  // 3. Upload to ThingSpeak every UPLOAD_INTERVAL (respect free tier rate limit)
  if (now - lastUpload >= UPLOAD_INTERVAL) {
    lastUpload = now;
    bool ok = pushToThingSpeak(currentFillPercent, currentTemp);
    if (!ok && WiFi.status() != WL_CONNECTED) {
      Serial.println("[WiFi] Reconnecting...");
      connectWiFi();
    }
  }

  delay(10); // Small yield to prevent watchdog trigger
}

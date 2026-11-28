/*
 * Lockly light bridge — ESP32 #2 gateway peripheral.
 *
 * Reads the KY-018 (analog output) and prints one JSON object per line over
 * UART0. No Wi-Fi, no MQTT, no backend: the Raspberry Pi owns all of that.
 *
 * Wire:
 *   KY-018 AO  -> GPIO34 (input only, ADC1 channel 6)
 *   KY-018 VCC -> 3V3
 *   KY-018 GND -> GND
 *   UART TX (GPIO1) -> Raspberry Pi RX (pin 10 / GPIO15)
 *   UART RX (GPIO3) <- Raspberry Pi TX (pin 8 / GPIO14)   [not used, optional]
 *   GND -> GND
 *
 * Protocol (newline-delimited JSON, 115200 8N1):
 *   {"sensor":"light","raw_value":1240,"status":"ok"}
 *   {"sensor":"light","raw_value":null,"status":"error"}
 *
 * raw_value is a 12-bit ADC count (0-4095), NOT lux. Which direction the count
 * moves with light depends on the module; calibrate on the real rig.
 */
#include <Arduino.h>

constexpr int LIGHT_PIN = 34;
constexpr uint32_t SAMPLE_INTERVAL_MS = 500;
constexpr int SAMPLES = 8;

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  // ADC1 attenuation 11 dB gives roughly 0-3.1 V full scale.
  analogSetPinAttenuation(LIGHT_PIN, ADC_11db);
  delay(200);
  Serial.println("{\"sensor\":\"light\",\"raw_value\":null,\"status\":\"boot\"}");
}

void loop() {
  long total = 0;
  int valid = 0;
  for (int i = 0; i < SAMPLES; i++) {
    int value = analogRead(LIGHT_PIN);
    if (value >= 0 && value <= 4095) {
      total += value;
      valid++;
    }
    delay(5);
  }
  if (valid == 0) {
    Serial.println("{\"sensor\":\"light\",\"raw_value\":null,\"status\":\"error\"}");
  } else {
    int average = static_cast<int>(total / valid);
    Serial.printf("{\"sensor\":\"light\",\"raw_value\":%d,\"status\":\"ok\"}\n", average);
  }
  delay(SAMPLE_INTERVAL_MS);
}

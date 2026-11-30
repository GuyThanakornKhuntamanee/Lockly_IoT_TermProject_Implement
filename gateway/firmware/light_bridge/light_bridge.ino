/*
 * Lockly light bridge — ESP32 #2 gateway peripheral.
 *
 * Reads the KY-018 (analog output) and prints one JSON object per line over
 * UART2. No Wi-Fi, no MQTT, no backend: the Raspberry Pi owns all of that.
 * The same readings are mirrored on USB Serial for bench debugging.
 *
 * Wire:
 *   KY-018 S   -> GPIO15 / D15 (ADC2 channel 3)
 *   KY-018 +   -> 3V3
 *   KY-018 GND -> GND
 *   UART RX2 (GPIO4)  <- Raspberry Pi TX (pin 8 / GPIO14)   [not used, optional]
 *   UART TX2 (GPIO18) -> Raspberry Pi RX (pin 10 / GPIO15)
 *   GND -> GND (common ground is required)
 *
 * Protocol (newline-delimited JSON, 115200 8N1):
 *   {"sensor":"light","raw_value":1240,"status":"ok"}
 *   {"sensor":"light","raw_value":null,"status":"error"}
 *
 * raw_value is a 12-bit ADC count (0-4095), NOT lux. Which direction the count
 * moves with light depends on the module; the Pi side maps it with
 * LIGHT_INVERT after calibration on the real rig.
 *
 * GPIO15 is an ADC2 pin: ADC2 is unusable while Wi-Fi/BT is on, so this sketch
 * must stay radio-free. GPIO15 is also a strapping pin, so a sensor that pulls
 * it low during reset can stop the board from booting; if that happens, move
 * the sensor to an ADC1 pin (GPIO32-39) and change LIGHT_PIN below.
 */
#include <Arduino.h>

constexpr int LIGHT_PIN = 15;
constexpr int UART_RX_PIN = 4;   // RX2
constexpr int UART_TX_PIN = 18;  // TX2
constexpr uint32_t SAMPLE_INTERVAL_MS = 500;
constexpr int SAMPLES = 8;

void setup() {
  // USB Serial Monitor (bench debug only)
  Serial.begin(115200);

  // UART to the Raspberry Pi
  Serial2.begin(115200, SERIAL_8N1, UART_RX_PIN, UART_TX_PIN);

  analogReadResolution(12);
  // ADC 11 dB attenuation gives roughly 0-3.1 V full scale.
  analogSetAttenuation(ADC_11db);
  delay(200);

  Serial.println("Lockly Light Bridge Started");
  Serial2.println("{\"sensor\":\"light\",\"raw_value\":null,\"status\":\"boot\"}");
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
    Serial2.println("{\"sensor\":\"light\",\"raw_value\":null,\"status\":\"error\"}");
    Serial.println("Light sensor error");
  } else {
    int average = static_cast<int>(total / valid);
    Serial2.printf("{\"sensor\":\"light\",\"raw_value\":%d,\"status\":\"ok\"}\n", average);
    Serial.printf("Light raw value: %d\n", average);
  }
  delay(SAMPLE_INTERVAL_MS);
}

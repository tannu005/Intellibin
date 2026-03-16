# Intellibin — Wiring Diagram

## Circuit Overview

```
                         ┌─────────────────────┐
                         │      ESP32           │
                         │   Dev Module         │
   HC-SR04               │                      │
   ┌──────────┐          │  GPIO 5  → TRIG      │
   │  VCC  ───┼──── 5V   │  GPIO 18 ← ECHO      │  (via voltage divider)
   │  GND  ───┼──── GND  │                      │
   │  TRIG ───┼──────────┤  GPIO 19 ← IR OUT    │
   │  ECHO ───┼──┐       │  GPIO 21 → SERVO PWM │
   └──────────┘  │       │  GPIO 2  → LED Green  │
                 │       │  GPIO 4  → LED Red    │
   Voltage Div:  │       │                      │
   ECHO ─→ 1kΩ ─┤       │  3.3V  ←─ 3.3V Rail  │
                 │       │  GND   ←─ GND Rail   │
              2kΩ│       │  VIN   ←─ 5V (USB)   │
                 │       └─────────────────────┘
                GND

   IR Sensor               SG90 Servo
   ┌──────────┐            ┌──────────┐
   │  VCC  ───┼── 3.3V     │  RED   ──┼── 5V
   │  GND  ───┼── GND      │  BROWN ──┼── GND
   │  OUT  ───┼── GPIO 19  │  ORANGE──┼── GPIO 21
   └──────────┘            └──────────┘

   Status LEDs (with 220Ω resistors):
   GPIO 2 → 220Ω → LED_GREEN → GND
   GPIO 4 → 220Ω → LED_RED   → GND
```

## Voltage Divider for HC-SR04 ECHO Pin

The HC-SR04 ECHO outputs 5V but ESP32 GPIO max input is 3.3V.

```
ECHO (5V) ─── 1kΩ ─── ESP32 GPIO18
                  │
                 2kΩ
                  │
                 GND
```

Output voltage = 5V × (2000 / (1000+2000)) = 3.33V ✓

## Bill of Materials

| Component        | Qty | Approx Cost (INR) |
|------------------|-----|-------------------|
| ESP32 Dev Module | 1   | ₹350              |
| HC-SR04 Sensor   | 1   | ₹50               |
| IR Proximity Sensor | 1 | ₹30             |
| SG90 Micro Servo | 1   | ₹80               |
| LED (Green)      | 1   | ₹5                |
| LED (Red)        | 1   | ₹5                |
| Resistors (220Ω, 1kΩ, 2kΩ) | 5 | ₹10       |
| Breadboard       | 1   | ₹60               |
| Jumper Wires     | 20  | ₹50               |
| USB Cable        | 1   | ₹80               |
| **Total**        |     | **~₹720**         |

## Notes
- Power the servo directly from the 5V rail, not the 3.3V rail
- Keep servo ground connected to ESP32 ground (common ground)
- If using LiPo battery, add a TP4056 charging module
- For outdoor deployment, use a waterproof enclosure (IP65 rated)

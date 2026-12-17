# MU300 Bluetooth LuCI

Bluetooth controller, time-limited pairing, paired-device management, and BLE battery broadcast for ZTE U30 Air running MU300 OpenWrt.

## HFP Hands-Free profile

A minimal Hands-Free profile (`usr/libexec/mu300-bt-hfp.py`, service `mu300-bt-hfp`) is registered with BlueZ so a paired phone sees U30 as a headset and keeps/re-establishes the BR/EDR connection. It publishes the HFP HF UUID `111e` with an SDP record and performs the basic AT startup (`AT+BRSF`, `AT+CIND`, `AT+CMER`, `AT+CHLD`).

- The profile is registered in **client role**, so U30 initiates the HFP connection to the bonded phone (the iPhone is the Audio Gateway). The earlier server-role version only accepted phone-initiated connections; the iPhone did not initiate, so `bluetoothctl connect` failed and the phone stayed disconnected. The reconnect loop now establishes the HFP session and the iPhone answers the SLC commands.
- Successful attaches log `HFP NewConnection` in `logread`; the iPhone accepted the existing pairing in testing. If the phone does not show U30 as a headset, re-pair it once to refresh its cached SDP record.
- Each active HFP session writes a per-device marker under `/run/mu300-bt-hfp/`. The auto-connect loop uses these HFP markers, not BlueZ's generic `Connected` property: a phone can stay connected over BLE for the battery service while its HFP/BR-EDR session is down, and the old generic check mistakenly skipped reconnection in that state.
- Reconnect attempts run every `AUTOCONNECT_INTERVAL` seconds (default 15; a full iteration can take about 30 s because each BlueZ call is bounded).
- The adapter class defaults to `0x01010c` (Computer/Laptop) to show the computer icon in Android; set `DEVICE_CLASS=0x240404` in `/etc/mu300/bluetooth.conf` to restore the Audio/Video headset class. Android selects the Settings icon from this class; HFP/BR-EDR remains registered either way.
- SCO audio routing to AirSIM is not implemented yet.
- Apple-specific headset battery reporting is implemented in the same HFP session: after the SLC the U30 sends `AT+XAPL=01EC-0001-0100,2` (feature bit 1: battery reporting), then `AT+IPHONEACCEV=1,1,<0-9>` initially and every 30 s when the level changes. Apple's HFP battery indication displays a headset battery icon on iPhone/iPad, and Android's framework also parses this Apple vendor-specific command. The value has ten steps (the device's exact percentage remains available through the BLE Battery Service). Both the iPhone and Android phone returned `+XAPL=...` in the test.
- SCO audio routing to AirSIM is not implemented yet.

## Auto-connect and battery

- The controller is kept powered and named `MU300-U30-Air`; the BLE Battery Service advertises `MU300-Battery` so a bonded phone can reconnect when it comes back in range.
- A new `mu300-bt-autoconnect` service (installed enabled) keeps the adapter powered, advertises the BLE peripheral, sets the configured device class, trusts paired phones and actively reconnects each paired phone every `AUTOCONNECT_INTERVAL` seconds (default 15). It checks the HFP session markers, so an LE-only connection does not suppress HFP/BR-EDR reconnection. It also clears the Bluetooth rfkill soft block, which the boot-time unblock can miss.
- `mu300-bt-battery` now starts a procd starter (`mu300-bt-battery-start`) that waits for `hci0` and adapter power before registering the GATT app. The old five-second wait returned before opening an instance, leaving the GATT/BLE advertisement service permanently `active with no instances` after boot (GATT status `false`, advertising `false`).
- LuCI now has a **自动连接手机** switch and shows **BLE 广播** state; the paired-device table exposes connect/disconnect/trust/remove for multiple phones.
- All paired phones are managed together: pair a phone once (pairing window), trust it, and it reconnects automatically when in range.
- Configuration (`/etc/mu300/bluetooth.conf`): `NAME`, `AUTOCONNECT_INTERVAL`.

## Current status

Validated on one U30 Air running MU300 LuCI v2026.12.08.1 and Linux 6.18.67:

- Marlin3/SC2355 controller attached through `/dev/ttyBT0` using the installed MU300 firmware initializer.
- BlueZ 5.83 sees `hci0`; the local phone pairing survives LuCI/RPC updates.
- Status RPC reports adapter, power, alias, battery, pairing and connection state with bounded BlueZ calls.
- Pairing window toggles discoverability and pairability for 180 seconds; explicit close was verified.
- BLE Battery Service `0x180F` now includes Battery Level `0x2A19` and Battery Level Status `0x2BED` (BAS v1.1), plus the `MU300-Battery` advertisement. The Battery Level Status carries the power state (battery present, wired/full/charging state, charge level) and the same battery level. Android was observed showing the exact 82 % level while connected over BLE.
- The BLE broadcast switch toggled BlueZ active advertisements `1 -> 0 -> 1`.
- LittleNineTails Wi-Fi AP and AirSIM processes remained running during integration.
- 2026-12-17: after both phones dropped HFP while still connected over BLE, the old reconnect loop saw `Connected: yes` and stopped retrying; both devices then had no BR/EDR/HFP link. Replaced that check with the HFP session markers; restarting the HFP service (LE links stayed up) reattached both phones. A transient `ModuleNotFoundError: uuid` in the HFP script was replaced with `os.urandom` so the OpenWrt Python runtime does not need the uuid module.
- LittleNineTails Wi-Fi AP and AirSIM processes remained running during integration.
- 2026-12-17: after both phones dropped HFP while still connected over BLE, the old reconnect loop saw `Connected: yes` and stopped retrying; both devices then had no BR/EDR/HFP link. Replaced that check with the HFP session markers; restarting the HFP service (LE links stayed up) reattached both phones. A transient `ModuleNotFoundError: uuid` in the HFP script was replaced with `os.urandom` so the OpenWrt Python runtime does not need the uuid module.
- 2026-12-16: HFP client-role profile connected to the paired iPhone; `bluetoothctl connect` returned 0 and the HFP SLC command exchange was logged. After a forced disconnect, the auto-connect loop restored the connection within one iteration (about 30 s). The adapter reports class `0x240404`.

Phone-side GATT reads, reboot persistence after the startup fix, and connect/trust/remove actions in a browser session have not been tested yet. The U30 actively initiates the HFP connection; an iPhone-initiated automatic return has not been observed. Both the iPhone and the Android phone accepted `AT+XAPL` and battery-level events during testing. Android then showed the U30 as a headset with an exact 82 % battery; iPhone-side display after the BAS v1.1 (Battery Level Status) addition still needs verification. The iPhone has no LE connection: it uses the HFP/BR-EDR link and GATT over Classic. AirSIM HFP/SCO audio routing is not implemented.

## Requirements

- MU300 / U30 Air with BlueZ 5.x and the MU300 Bluetooth firmware initializer and firmware files already installed.
- `apk add python3-dbus-fast` for the BLE GATT server.
- Root access to install service files.

The installer does not download or replace firmware and does not restart an already-running Bluetooth H4 controller. It starts required services only if they are not already running, and leaves Wi-Fi and AirSIM alone.

## Install or update

Run from the extracted project directory as root:

```sh
apk add python3-dbus-fast
sh install.sh
```

Open **Services > MU300 Bluetooth**. Pairing is closed by default. The BLE battery advertisement is enabled at install and boot; switch it off from the page if not needed.

## Remove

```sh
sh uninstall.sh
```

This removes this project's init scripts, RPC, ACL, menu and view. It preserves system BlueZ, firmware, paired-device data, and `/etc/mu300/bluetooth.conf`.

## Project layout

- `etc/init.d/`: controller agent, HFP profile, auto-connect and GATT advertisement services.
- `usr/libexec/mu300-bt-start`: MU300 H4 controller setup.
- `usr/libexec/mu300-bt-hfp.py`: Hands-Free client profile.
- `usr/libexec/mu300-bt-autoconnect`: configurable device class, BLE advertising and paired-phone reconnect loop.
- `usr/libexec/mu300-bt-battery-gatt.py`: BlueZ D-Bus GATT Battery Service.
- `usr/libexec/mu300-bt-battery-start`: boot-safe GATT starter (waits for controller/BlueZ/power).
- `usr/libexec/rpcd/mu300-bt`: bounded LuCI RPC methods.
- `www/luci-static/resources/view/mu300-bt/status.js`: LuCI-native `cbi-map`, `cbi-section`, `cbi-value` and table layout.

## Known limitations

- The BLE GATT Battery Service (`0x180F`, `0x2A19`, `0x2BED`) is implemented at BAS v1.1, including the Battery Level Status characteristic added for iOS 26's BLE battery support. The iPhone connects HFP/BR-EDR only (no LE link) and reads the battery service over ATT/Classic GATT; whether its status bar/Control Center consumes this value is still to be confirmed. The HFP Apple battery reporting above remains active as the HFP path. A companion app/scanner can always read the exact BLE value.
- BLE GATT read/notify was not validated from the paired phone.
- HFP/SCO audio is not integrated with AirSIM.
- Boot persistence after the GATT start and headset-class fixes still needs a reboot check.
- Some older MU300 builds may have different rpcd/LuCI ACL or init behavior.

## License

MIT. BlueZ, MU300, and AirSIM components retain their respective licenses and are not included in this project.

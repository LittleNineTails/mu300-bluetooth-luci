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

- The controller is kept powered and named `MU300-U30-Air`; the BLE Battery Service advertises `MU300` so a bonded phone can reconnect when it comes back in range and the name matches the AirSIM VoBLE peripheral. The HFP auto-connect helper no longer starts a second generic peripheral advertisement; the battery service and AirSIM gateway own their own advertising instances.
- A new `mu300-bt-autoconnect` service (installed enabled) keeps the adapter powered, advertises the BLE peripheral, sets the configured device class, trusts paired phones and actively reconnects each paired phone every `AUTOCONNECT_INTERVAL` seconds (default 15). It checks the HFP session markers, so an LE-only connection does not suppress HFP/BR-EDR reconnection. It also clears the Bluetooth rfkill soft block, which the boot-time unblock can miss.
- `mu300-bt-battery` now starts a procd starter (`mu300-bt-battery-start`) that waits for `hci0` and adapter power before registering the GATT app. The old five-second wait returned before opening an instance, leaving the GATT/BLE advertisement service permanently `active with no instances` after boot (GATT status `false`, advertising `false`).
- LuCI now has a **自动连接手机** switch and shows **BLE 广播** state; the paired-device table exposes connect/disconnect/trust/remove for multiple phones.
- All paired phones are managed together: pair a phone once (pairing window), trust it, and it reconnects automatically when in range.
- Configuration (`/etc/mu300/bluetooth.conf`): `NAME`, `AUTOCONNECT_INTERVAL`, `DEVICE_CLASS`.
- Services > MU300 Bluetooth now has a **设备图标** selector (电脑 / 手机 / 耳机). It writes `DEVICE_CLASS`, applies the Class of Device immediately and is re-read by the auto-connect loop; phones may need a Bluetooth reconnect to refresh the icon.

## Current status

Validated on one U30 Air running MU300 LuCI v2026.12.08.1 and Linux 6.18.67:

- Marlin3/SC2355 controller attached through `/dev/ttyBT0` using the installed MU300 firmware initializer.
- BlueZ 5.83 sees `hci0`; local phone pairings survive LuCI/RPC updates.
- HFP client-role reconnects both an iPhone and an Android phone; both keep HFP/BR-EDR and BLE links. After both HFP sessions were dropped while the BLE links stayed up, the marker-based reconnect restored both.
- BLE Battery Service `0x180F` includes Battery Level `0x2A19` and Battery Level Status `0x2BED` (BAS v1.1), plus the `MU300` BLE advertisement. Android showed the exact 82 % battery while BLE-connected. iPhone battery display after the BAS v1.1 addition is still to be confirmed.
- The HFP Apple battery commands (`AT+XAPL`, `AT+IPHONEACCEV`) are accepted by both phones; Android's system UI showed the U30 battery, while the iPhone indicator needs checking in Control Center / the Batteries widget rather than Settings > Bluetooth.
- The adapter class defaults to `0x01010c` (Computer/Laptop) as an Android icon test. Both phones stayed HFP- and BLE-connected after the change. The new Phone option (`0x5a020c`) was tested as well (Phone/Smartphone); both phones kept HFP/BLE. Set `DEVICE_CLASS=0x240404` in `/etc/mu300/bluetooth.conf` to return to the headset icon.
- `mu300-bt-autoconnect` uses per-session HFP markers rather than the generic BlueZ `Connected` property, so an LE-only connection cannot hide a missing HFP link. It clears the rfkill soft block and re-sets the configured device class each loop.
- `mu300-bt-battery` is started by a procd wrapper that waits for `hci0` and adapter power, avoiding the post-boot "active with no instances" failure.
- LittleNineTails Wi-Fi AP and AirSIM processes remained running during integration.

Phone-side GATT reads beyond the Android system battery display, reboot persistence of the latest startup fixes, and connect/trust/remove actions in a browser session have not all been tested. AirSIM HFP/SCO audio routing is not implemented.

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

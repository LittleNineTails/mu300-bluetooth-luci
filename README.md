# MU300 Bluetooth LuCI

Bluetooth controller, time-limited pairing, paired-device management, and BLE battery broadcast for ZTE U30 Air running MU300 OpenWrt.

## HFP Hands-Free profile

A minimal Hands-Free profile (`usr/libexec/mu300-bt-hfp.py`, service `mu300-bt-hfp`) is registered with BlueZ so a paired phone sees U30 as a headset and keeps/re-establishes the BR/EDR connection. It publishes the HFP HF UUID `111e` with an SDP record and performs the basic AT startup (`AT+BRSF`, `AT+CIND`, `AT+CMER`, `AT+CHLD`).

- After deploying this version, **re-pair the phone once** so the phone re-reads the SDP record and sees the headset service.
- Reconnect attempts still run every 15 s; successful attaches log `HFP NewConnection` in `logread`.
- SCO audio routing to AirSIM is not implemented yet.

## Auto-connect and battery

- The controller is kept powered and named `MU300-U30-Air`; the BLE Battery Service advertises `MU300-Battery` so a bonded phone can reconnect when it comes back in range.
- A new `mu300-bt-autoconnect` service (installed enabled) keeps the adapter powered, advertises the BLE peripheral, trusts paired phones and actively reconnects each paired phone every `AUTOCONNECT_INTERVAL` seconds (default 15). It also clears the Bluetooth rfkill soft block, which the boot-time unblock can miss.
- LuCI now has a **自动连接手机** switch and shows **BLE 广播** state; the paired-device table exposes connect/disconnect/trust/remove for multiple phones.
- All paired phones are managed together: pair a phone once (pairing window), trust it, and it reconnects automatically when in range.
- Configuration (`/etc/mu300/bluetooth.conf`): `NAME`, `AUTOCONNECT_INTERVAL`.

## Current status

Validated on one U30 Air running MU300 LuCI v2026.12.08.1 and Linux 6.18.67:

- Marlin3/SC2355 controller attached through `/dev/ttyBT0` using the installed MU300 firmware initializer.
- BlueZ 5.83 sees `hci0`; the local phone pairing survives LuCI/RPC updates.
- Status RPC reports adapter, power, alias, battery, pairing and connection state with bounded BlueZ calls.
- Pairing window toggles discoverability and pairability for 180 seconds; explicit close was verified.
- BLE Battery Service `0x180F`, Battery Level `0x2A19`, and advertisement `MU300-Battery` register with BlueZ. The local 100% value was encoded as `0x64`.
- The BLE broadcast switch toggled BlueZ active advertisements `1 -> 0 -> 1`.
- LittleNineTails Wi-Fi AP and AirSIM processes remained running during integration.

Phone-side GATT reads, reboot persistence, and connect/trust/remove actions in a browser session have not been tested yet. BLE battery service does not make iOS/Android show a normal headset battery indicator. AirSIM HFP/SCO audio routing is not implemented.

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

- `etc/init.d/`: controller agent and GATT advertisement services.
- `usr/libexec/mu300-bt-start`: MU300 H4 controller setup.
- `usr/libexec/mu300-bt-battery-gatt.py`: BlueZ D-Bus GATT Battery Service.
- `usr/libexec/rpcd/mu300-bt`: bounded LuCI RPC methods.
- `www/luci-static/resources/view/mu300-bt/status.js`: LuCI-native `cbi-map`, `cbi-section`, `cbi-value` and table layout.

## Known limitations

- Android/iOS system headset battery indicators generally require headset profiles; a generic BLE Battery Service is available to BLE scanner/client apps but does not guarantee a system-level battery widget.
- BLE GATT read/notify was not validated from the paired phone.
- HFP/SCO audio is not integrated with AirSIM.
- Boot persistence has not been tested by reboot.
- Some older MU300 builds may have different rpcd/LuCI ACL or init behavior.

## License

MIT. BlueZ, MU300, and AirSIM components retain their respective licenses and are not included in this project.

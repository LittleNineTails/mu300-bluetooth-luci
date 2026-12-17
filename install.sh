#!/bin/sh
set -eu
cd "$(dirname "$0")"
test "$(id -u)" = 0
for f in /opt/mu300/bin/mu300-bt-init /usr/lib/firmware/bt_configure_pskey.ini /usr/lib/firmware/bt_configure_rf.ini; do
  test -s "$f" || { echo "Missing Bluetooth prerequisite: $f" >&2; exit 1; }
done
test -x /usr/bin/btattach
test -x /usr/bin/bluetoothctl
test -x /usr/bin/bluetoothd


# iOS AirSIM pairing: stop BlueZ's battery plugin from acting as a GATT client
# and reading the iPhone Battery Service (it triggers a system pairing prompt
# and link teardown). Keep the original init script for uninstall.
if [ -e /etc/init.d/bluetoothd ] && ! grep -q -- '-P battery' /etc/init.d/bluetoothd; then
  cp -p /etc/init.d/bluetoothd /etc/init.d/bluetoothd.before-mu300-bt-luci
  sed -i '/procd_set_param command/ s/"$PROG" -n/"$PROG" -n -P battery/' /etc/init.d/bluetoothd
  /etc/init.d/bluetoothd restart
fi

# Make sure a Bluetooth PAN client is given an explicit gateway and DNS server.
lan_ip=$(uci -q get network.lan.ipaddr 2>/dev/null | cut -d/ -f1)
if [ -n "$lan_ip" ] && uci -q get dhcp.lan >/dev/null 2>&1; then
  uci -q del_list dhcp.lan.dhcp_option="3,$lan_ip" 2>/dev/null || true
  uci -q del_list dhcp.lan.dhcp_option="6,$lan_ip" 2>/dev/null || true
  uci add_list dhcp.lan.dhcp_option="3,$lan_ip"
  uci add_list dhcp.lan.dhcp_option="6,$lan_ip"
  uci commit dhcp
  /etc/init.d/dnsmasq restart
fi
python3 -c 'import dbus_fast' 2>/dev/null || { echo "Install dependency with: apk add python3-dbus-fast" >&2; exit 1; }
python3 -c 'import ctypes; ctypes.CDLL("libdbus-1.so.3")' 2>/dev/null || { echo "Missing libdbus-1 (used by the Bluetooth PAN NAP helper)" >&2; exit 1; }
test -s /www/luci-static/resources/mu300/common.js || { echo "Missing luci-app-mu300 (mu300.common is required by the Bluetooth page)" >&2; exit 1; }
mkdir -p /etc/mu300 /var/lib/mu300 /www/luci-static/resources/view/mu300-bt
mkdir -p /etc/hotplug.d/misc
test -e /etc/mu300/bluetooth.conf || cp etc/mu300/bluetooth.conf.example /etc/mu300/bluetooth.conf
chmod 600 /etc/mu300/bluetooth.conf
cp usr/libexec/mu300-bt-start /opt/mu300/bin/bluetooth-start
cp etc/init.d/mu300-bluetooth /etc/init.d/mu300-bluetooth
cp etc/init.d/mu300-bt-agent /etc/init.d/mu300-bt-agent
cp etc/init.d/mu300-bt-battery /etc/init.d/mu300-bt-battery
cp usr/libexec/rpcd/mu300-bt /usr/libexec/rpcd/mu300-bt
cp usr/libexec/mu300-bt-battery-gatt.py /usr/libexec/mu300-bt-battery-gatt.py
cp usr/libexec/mu300-bt-battery-start /usr/libexec/mu300-bt-battery-start
cp usr/libexec/mu300-bt-autoconnect /usr/libexec/mu300-bt-autoconnect
cp usr/libexec/mu300-bt-wcn-recover /usr/libexec/mu300-bt-wcn-recover
cp etc/hotplug.d/misc/20-mu300-bt-wcn-recover /etc/hotplug.d/misc/20-mu300-bt-wcn-recover
cp etc/init.d/mu300-bt-autoconnect /etc/init.d/mu300-bt-autoconnect
cp usr/libexec/mu300-bt-hfp.py /usr/libexec/mu300-bt-hfp.py
cp usr/libexec/mu300-bt-autoauth.py /usr/libexec/mu300-bt-autoauth.py
cp etc/init.d/mu300-bt-hfp /etc/init.d/mu300-bt-hfp
cp etc/init.d/mu300-bt-autoauth /etc/init.d/mu300-bt-autoauth
cp usr/libexec/mu300-bt-pan /usr/libexec/mu300-bt-pan
cp etc/init.d/mu300-bt-pan /etc/init.d/mu300-bt-pan
cp usr/libexec/mu300-bt-phy /usr/libexec/mu300-bt-phy
cp etc/init.d/mu300-bt-phy /etc/init.d/mu300-bt-phy
cp usr/libexec/airsim-hfp-guard /usr/libexec/airsim-hfp-guard
cp etc/init.d/airsim-hfp-guard /etc/init.d/airsim-hfp-guard
cp usr/share/luci/menu.d/luci-app-mu300-bt.json /usr/share/luci/menu.d/
cp usr/share/rpcd/acl.d/luci-app-mu300-bt.json /usr/share/rpcd/acl.d/
cp www/luci-static/resources/view/mu300-bt/status6.js /www/luci-static/resources/view/mu300-bt/
chmod 755 /usr/libexec/mu300-bt-battery-start /opt/mu300/bin/bluetooth-start /etc/init.d/mu300-bluetooth /etc/init.d/mu300-bt-agent /etc/init.d/mu300-bt-battery /etc/init.d/mu300-bt-autoconnect /usr/libexec/rpcd/mu300-bt /usr/libexec/mu300-bt-battery-gatt.py /usr/libexec/mu300-bt-autoconnect /usr/libexec/mu300-bt-hfp.py /etc/init.d/mu300-bt-hfp /usr/libexec/mu300-bt-pan /etc/init.d/mu300-bt-pan /usr/libexec/mu300-bt-phy /etc/init.d/mu300-bt-phy /usr/libexec/airsim-hfp-guard /etc/init.d/airsim-hfp-guard /usr/libexec/mu300-bt-autoauth.py /etc/init.d/mu300-bt-autoauth
chmod 755 /usr/libexec/mu300-bt-wcn-recover /etc/hotplug.d/misc/20-mu300-bt-wcn-recover
chmod 644 /www/luci-static/resources/view/mu300-bt/status6.js /usr/share/luci/menu.d/luci-app-mu300-bt.json /usr/share/rpcd/acl.d/luci-app-mu300-bt.json
/etc/init.d/dbus enable
/etc/init.d/bluetoothd enable
/etc/init.d/mu300-bluetooth enable
/etc/init.d/mu300-bt-agent enable
/etc/init.d/dbus start
/etc/init.d/bluetoothd start
/etc/init.d/mu300-bluetooth start
/etc/init.d/mu300-bt-agent start
/etc/init.d/mu300-bt-autoauth enable
/etc/init.d/mu300-bt-autoauth restart
/etc/init.d/mu300-bt-battery enable
/etc/init.d/mu300-bt-hfp enable
/etc/init.d/mu300-bt-hfp restart
/etc/init.d/mu300-bt-pan enable
/etc/init.d/mu300-bt-pan restart
# Some Android PAN clients send IPv4 only to the Bluetooth peer MAC. The
# default br-lan MAC comes from usb0 and differs from hci0, so DHCP succeeds
# but unicast IP never reaches bnep. Keep an existing custom bridge MAC intact.
if [ "$(uci -q get network.@device[0].name 2>/dev/null)" = br-lan ]; then
  bt_mac=$(bluetoothctl show 2>/dev/null | sed -n 's/^Controller \([0-9A-Fa-f:]\{17\}\).*/\1/p' | head -n 1 | tr 'A-F' 'a-f')
  bridge_mac=$(uci -q get network.@device[0].macaddr 2>/dev/null || true)
  state=/etc/mu300/bt-pan-bridge-mac.state
  if [ -n "$bt_mac" ] && [ -z "$bridge_mac" ] && [ ! -e "$state" ]; then
    old_live=$(cat /sys/class/net/br-lan/address)
    printf 'original_configured=none\noriginal_runtime=%s\napplied=%s\n' "$old_live" "$bt_mac" > "$state"
    chmod 600 "$state"
    uci set network.@device[0].macaddr="$bt_mac"
    uci commit network
    ip link set dev br-lan address "$bt_mac"
    echo "Aligned br-lan MAC with Bluetooth PAN ($bt_mac)."
  elif [ -n "$bridge_mac" ] && [ "$bridge_mac" != "$bt_mac" ]; then
    echo "Keeping custom br-lan MAC $bridge_mac; Android PAN may need it aligned with $bt_mac." >&2
  fi
fi
/etc/init.d/mu300-bt-phy enable
/etc/init.d/mu300-bt-phy restart
/etc/init.d/airsim-hfp-guard enable
/etc/init.d/airsim-hfp-guard restart
/etc/init.d/mu300-bt-autoconnect enable
/etc/init.d/mu300-bt-autoconnect restart
/etc/init.d/mu300-bt-battery restart
rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*.json
/etc/init.d/rpcd restart
echo "Bluetooth service and LuCI page installed. Pairing is not discoverable until explicitly opened."

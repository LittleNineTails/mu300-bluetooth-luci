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
python3 -c 'import dbus_fast' 2>/dev/null || { echo "Install dependency with: apk add python3-dbus-fast" >&2; exit 1; }
mkdir -p /etc/mu300 /var/lib/mu300 /www/luci-static/resources/view/mu300-bt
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
cp etc/init.d/mu300-bt-autoconnect /etc/init.d/mu300-bt-autoconnect
cp usr/libexec/mu300-bt-hfp.py /usr/libexec/mu300-bt-hfp.py
cp etc/init.d/mu300-bt-hfp /etc/init.d/mu300-bt-hfp
cp usr/share/luci/menu.d/luci-app-mu300-bt.json /usr/share/luci/menu.d/
cp usr/share/rpcd/acl.d/luci-app-mu300-bt.json /usr/share/rpcd/acl.d/
cp www/luci-static/resources/view/mu300-bt/status.js /www/luci-static/resources/view/mu300-bt/
chmod 755 /usr/libexec/mu300-bt-battery-start /opt/mu300/bin/bluetooth-start /etc/init.d/mu300-bluetooth /etc/init.d/mu300-bt-agent /etc/init.d/mu300-bt-battery /etc/init.d/mu300-bt-autoconnect /usr/libexec/rpcd/mu300-bt /usr/libexec/mu300-bt-battery-gatt.py /usr/libexec/mu300-bt-autoconnect /usr/libexec/mu300-bt-hfp.py /etc/init.d/mu300-bt-hfp
chmod 644 /www/luci-static/resources/view/mu300-bt/status.js /usr/share/luci/menu.d/luci-app-mu300-bt.json /usr/share/rpcd/acl.d/luci-app-mu300-bt.json
/etc/init.d/dbus enable
/etc/init.d/bluetoothd enable
/etc/init.d/mu300-bluetooth enable
/etc/init.d/mu300-bt-agent enable
/etc/init.d/dbus start
/etc/init.d/bluetoothd start
/etc/init.d/mu300-bluetooth start
/etc/init.d/mu300-bt-agent start
/etc/init.d/mu300-bt-battery enable
/etc/init.d/mu300-bt-hfp enable
/etc/init.d/mu300-bt-hfp restart
/etc/init.d/mu300-bt-autoconnect enable
/etc/init.d/mu300-bt-autoconnect restart
/etc/init.d/mu300-bt-battery restart
rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*.json
/etc/init.d/rpcd restart
echo "Bluetooth service and LuCI page installed. Pairing is not discoverable until explicitly opened."

#!/bin/sh
set -eu
test "$(id -u)" = 0

for service in mu300-bt-hfp mu300-bt-autoconnect mu300-bt-battery mu300-bt-agent mu300-bluetooth; do
	if [ -x "/etc/init.d/$service" ]; then
		"/etc/init.d/$service" stop || true
		"/etc/init.d/$service" disable || true
		rm -f "/etc/init.d/$service"
	fi
done

rm -f /usr/libexec/rpcd/mu300-bt
rm -f /usr/libexec/mu300-bt-battery-gatt.py
rm -f /usr/libexec/mu300-bt-battery-start
rm -f /usr/libexec/mu300-bt-autoconnect
rm -f /usr/libexec/mu300-bt-hfp.py
rm -f /usr/libexec/mu300-bt-start
rm -f /opt/mu300/bin/bluetooth-start
rm -f /usr/share/luci/menu.d/luci-app-mu300-bt.json
rm -f /usr/share/rpcd/acl.d/luci-app-mu300-bt.json
rm -f /www/luci-static/resources/view/mu300-bt/status.js
rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*.json
/etc/init.d/rpcd restart
echo "Removed MU300 Bluetooth integration; BlueZ, firmware, pairing data and bluetooth.conf were preserved."

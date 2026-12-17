#!/bin/sh
set -eu
test "$(id -u)" = 0

for service in airsim-hfp-guard mu300-bt-pan mu300-bt-phy mu300-bt-hfp mu300-bt-autoauth mu300-bt-autoconnect mu300-bt-battery mu300-bt-agent mu300-bluetooth; do
	if [ -x "/etc/init.d/$service" ]; then
		"/etc/init.d/$service" stop || true
		"/etc/init.d/$service" disable || true
		rm -f "/etc/init.d/$service"
	fi
done

state=/etc/mu300/bt-pan-bridge-mac.state
if [ -r "$state" ] && [ "$(uci -q get network.@device[0].name 2>/dev/null)" = br-lan ]; then
	applied=$(sed -n 's/^applied=//p' "$state")
	old_live=$(sed -n 's/^original_runtime=//p' "$state")
	old_configured=$(sed -n 's/^original_configured=//p' "$state")
	if [ -n "$applied" ] && [ "$(uci -q get network.@device[0].macaddr 2>/dev/null)" = "$applied" ]; then
		if [ "$old_configured" = none ]; then
			uci -q delete network.@device[0].macaddr
		else
			uci set network.@device[0].macaddr="$old_configured"
		fi
		uci commit network
		[ -z "$old_live" ] || ip link set dev br-lan address "$old_live"
		rm -f "$state"
	else
		echo "Keeping modified br-lan MAC; automatic PAN MAC rollback skipped." >&2
	fi
fi

rm -f /usr/libexec/rpcd/mu300-bt
rm -f /usr/libexec/mu300-bt-battery-gatt.py
rm -f /usr/libexec/mu300-bt-battery-start
rm -f /usr/libexec/mu300-bt-autoconnect
rm -f /usr/libexec/mu300-bt-wcn-recover /etc/hotplug.d/misc/20-mu300-bt-wcn-recover
rm -f /usr/libexec/mu300-bt-hfp.py
rm -f /usr/libexec/mu300-bt-autoauth.py
rm -f /usr/libexec/mu300-bt-pan
rm -f /usr/libexec/mu300-bt-phy
rm -f /usr/libexec/airsim-hfp-guard
rm -f /usr/libexec/mu300-bt-start
rm -f /opt/mu300/bin/bluetooth-start
rm -f /usr/share/luci/menu.d/luci-app-mu300-bt.json
rm -f /usr/share/rpcd/acl.d/luci-app-mu300-bt.json
rm -f /www/luci-static/resources/view/mu300-bt/status.js
rm -f /www/luci-static/resources/view/mu300-bt/status2.js
rm -f /www/luci-static/resources/view/mu300-bt/status3.js
rm -f /www/luci-static/resources/view/mu300-bt/status4.js
rm -f /www/luci-static/resources/view/mu300-bt/status5.js
rm -f /www/luci-static/resources/view/mu300-bt/status6.js
if [ -e /etc/init.d/bluetoothd.before-mu300-bt-luci ]; then
	mv /etc/init.d/bluetoothd.before-mu300-bt-luci /etc/init.d/bluetoothd
	/etc/init.d/bluetoothd restart || true
fi
rm -f /tmp/luci-indexcache /tmp/luci-indexcache.*.json
/etc/init.d/rpcd restart
echo "Removed MU300 Bluetooth integration; BlueZ, firmware, pairing data and bluetooth.conf were preserved."

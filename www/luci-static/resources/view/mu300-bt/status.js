'use strict';
'require view';
'require rpc';
'require ui';
'require mu300.common as M';

var getStatus = rpc.declare({ object: 'mu300-bt', method: 'status' });
var pairWindow = rpc.declare({ object: 'mu300-bt', method: 'pair_window', params: ['seconds'] });
var deviceAction = rpc.declare({ object: 'mu300-bt', method: 'device_action', params: ['mac', 'action'] });
var batteryGatt = rpc.declare({ object: 'mu300-bt', method: 'battery_gatt', params: ['action'] });
var autoConnect = rpc.declare({ object: 'mu300-bt', method: 'auto_connect', params: ['action'] });
var deviceIcon = rpc.declare({ object: 'mu300-bt', method: 'device_icon', params: ['icon'] });
var hfpAction = rpc.declare({ object: 'mu300-bt', method: 'hfp', params: ['action'] });
var panAction = rpc.declare({ object: 'mu300-bt', method: 'pan', params: ['action'] });

var CSS = `
.mbth-hero{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.mbth-icon{width:66px;height:66px;border-radius:20px;display:flex;align-items:center;justify-content:center;color:#fff;background:linear-gradient(135deg,var(--brand,var(--primary,#2f7bf6)),#7c3aed);box-shadow:0 8px 22px color-mix(in oklab,var(--brand,var(--primary,#2f7bf6)) 30%,transparent)}
.mbth-icon svg{width:36px;height:36px}
.mbth-name{font-size:34px;font-weight:750;line-height:1.05;letter-spacing:.01em}
.mbth-state{display:flex;align-items:center;gap:6px;font-size:.8rem;color:var(--text-muted,var(--text-light,#777));margin-top:5px}
.mbth-dot{width:8px;height:8px;border-radius:50%;background:var(--text-subtle,#aaa);flex:0 0 auto}
.mbth-dot.on{background:var(--success,#2FBF71);box-shadow:0 0 0 3px color-mix(in oklab,var(--success,#2FBF71) 18%,transparent)}
.mud-kpis.mbth-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}
@media(max-width:700px){.mud-kpis.mbth-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
.mbth-icon-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:9px}
.mbth-icon-label{font-size:.78rem;color:var(--text-muted,var(--text-light,#777));min-width:4.3em}
.mbth-seg{display:flex;gap:5px;flex-wrap:wrap}
.mbth-sm{padding:5px 9px;font-size:.74rem}
.mbth-devices{display:grid;gap:9px}
.mbth-device{padding:12px 14px}
.mbth-device-inner{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mbth-avatar{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:0 0 auto;font-weight:700;color:var(--brand,var(--primary,#2f7bf6));background:color-mix(in oklab,var(--brand,var(--primary,#2f7bf6)) 12%,transparent)}
.mbth-avatar.on{color:var(--success,#2FBF71);background:color-mix(in oklab,var(--success,#2FBF71) 14%,transparent)}
.mbth-devinfo{min-width:0;flex:1 1 180px}
.mbth-devinfo b{display:block;font-size:.95rem;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mbth-devinfo span{display:block;font-size:.72rem;color:var(--text-muted,var(--text-light,#777));margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mbth-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.mbth-empty{padding:16px;text-align:center;color:var(--text-muted,var(--text-light,#777));font-size:.82rem}
.mbth-more summary{cursor:pointer;color:var(--text-muted,var(--text-light,#777));font-weight:600;font-size:.8rem}
.mbth-more .mud-rows{margin-top:7px}
`;

return view.extend({
	load: getStatus,
	render: function(s) {
		if (!s) return E('p', {}, '无法读取蓝牙状态。');
		M.injectCss();
		var current = s;
		var notify = function(message) { ui.addNotification(null, E('p', {}, [message])); };
		var label = function(x) {
			if (x === undefined || x === null || x === '') return '--';
			return String(x);
		};
		var setText = function(node, text, color) {
			if (!node) return;
			node.textContent = text;
			if (color !== undefined) node.style.color = color;
		};
		var isTrue = function(v) { return v === true || v === 1 || v === '1'; };
		var dIcon = function(x) {
			return x.device_icon === 'headset' ? '耳机' : x.device_icon === 'phone' ? '手机' : '电脑';
		};
		var airsimText = function(x) {
			if (!isTrue(x.airsim_running)) return '未运行';
			if (isTrue(x.airsim_ready)) return '就绪';
			if (isTrue(x.airsim_paired)) return '已配对';
			return '未配对';
		};
		var airsimColor = function(x) {
			if (!isTrue(x.airsim_running)) return 'var(--text-subtle,#aaa)';
			if (isTrue(x.airsim_ready)) return 'var(--success,#2FBF71)';
			if (isTrue(x.airsim_paired)) return 'var(--warning,#F2B544)';
			return 'var(--text-muted,#777)';
		};
		var batteryColor = function(level) {
			return level <= 15 ? 'var(--danger,#E25555)' : level <= 30 ? 'var(--warning,#F2B544)' : 'var(--success,#2FBF71)';
		};

		var heroIcon = E('span', { class: 'mbth-icon' });
		heroIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="6.5 6.5 17.5 17.5 12 23 12 1 17.5 6.5 6.5 17.5"/></svg>';
		var heroName = E('span', { class: 'mbth-name' });
		var heroDot = E('span', { class: 'mbth-dot' });
		var heroState = E('span');
		var hero = E('div', { class: 'mud-card mbth-hero' }, [
			heroIcon,
			E('div', {}, [
				heroName,
				E('div', { class: 'mbth-state' }, [heroDot, heroState])
			])
		]);

		var kpiBattery = E('b', {}, '--');
		var kpiPaired = E('b', {}, '--');
		var kpiConnected = E('b', {}, '--');
		var kpiAirsim = E('b', {}, '--');
		var kpis = E('div', { class: 'mud-kpis mbth-kpis' }, [
			E('div', { class: 'mud-kpi' }, [kpiBattery, E('span', {}, '本机电量')]),
			E('div', { class: 'mud-kpi' }, [kpiPaired, E('span', {}, '已配对设备')]),
			E('div', { class: 'mud-kpi' }, [kpiConnected, E('span', {}, '已连接设备')]),
			E('div', { class: 'mud-kpi' }, [kpiAirsim, E('span', {}, 'AirSIM VoBLE')])
		]);

		var devices = E('div', { class: 'mbth-devices' });
		var moreAddress = E('span', { class: 'mud-v' }, '--');
		var moreClass = E('span', { class: 'mud-v' }, '--');
		var moreIcon = E('span', { class: 'mud-v' }, '--');
		var moreBlueBattery = E('span', { class: 'mud-v' }, '--');
		var moreHfp = E('span', { class: 'mud-v' }, '--');
		var moreGuard = E('span', { class: 'mud-v' }, '--');
		var morePan = E('span', { class: 'mud-v' }, '--');
		var moreAirsim = E('span', { class: 'mud-v' }, '--');
		var moreBleBattery = E('span', { class: 'mud-v' }, '--');
		var morePair = E('span', { class: 'mud-v' }, '--');
		var moreIdentity = E('span', { class: 'mud-v' }, '--');
		var row = function(name, node) {
			return E('div', { class: 'mud-r' }, [E('span', { class: 'mud-k' }, name), node]);
		};
		var more = E('div', { class: 'mud-card mbth-more' }, [
			E('details', {}, [
				E('summary', {}, '更多信息'),
				E('div', { class: 'mud-rows' }, [
					row('适配器', E('span', { class: 'mud-v', id: 'mbth-adapters' }, '--')),
					row('蓝牙地址', moreAddress),
					row('设备类别', moreClass),
					row('设备图标', moreIcon),
					row('BlueZ 电池插件', moreBlueBattery),
					row('HFP 主动连接', moreHfp),
					row('HFP 通话保护', moreGuard),
					row('蓝牙网络', morePan),
					row('AirSIM VoBLE', moreAirsim),
					row('AirSIM 身份', moreIdentity),
					row('BLE 电量广播', moreBleBattery),
					row('配对窗口', morePair)
				])
			])
		]);
		var adaptersNode = more.querySelector('#mbth-adapters');

		var actionButtons = {};
		var refreshing = false;

		function refresh() {
			if (refreshing) return Promise.resolve();
			refreshing = true;
			return getStatus().then(function(x) {
				current = x;
				update(x);
			}).catch(function() {
				/* keep the last painted state */
			}).then(function() {
				refreshing = false;
			});
		}

		function run(button, promiseFactory) {
			button.disabled = true;
			Promise.resolve().then(promiseFactory).then(function() {
				return refresh();
			}).catch(function(error) {
				notify((error && error.message) || '操作失败');
			}).then(function() {
				button.disabled = false;
			});
		}

		function button(text, key) {
			var b = E('button', { type: 'button', class: 'mud-btn' }, text);
			b.addEventListener('click', function() {
				var map = {
					auto: function() { return autoConnect(isTrue(current.auto_connect_enabled) ? 'off' : 'on'); },
					hfp: function() { return hfpAction(isTrue(current.hfp_enabled) ? 'off' : 'on'); },
					pan: function() { return panAction(isTrue(current.pan_enabled) ? 'off' : 'on'); },
					battery: function() { return batteryGatt(isTrue(current.battery_gatt_enabled) ? 'off' : 'on'); },
					pair: function() { return pairWindow(isTrue(current.discoverable) ? 0 : 180); }
				};
				run(b, map[key]);
			});
			actionButtons[key] = b;
			return b;
		}

		var autoBtn = button('自动连接手机', 'auto');
		var hfpBtn = button('HFP 主动连接', 'hfp');
		var panBtn = button('蓝牙网络（安卓）', 'pan');
		var batteryBtn = button('BLE 电量服务', 'battery');
		var pairBtn = button('开放配对窗口', 'pair');

		var iconButtons = {};
		var iconDefs = [['computer', '电脑'], ['phone', '手机'], ['headset', '耳机']];
		iconDefs.forEach(function(item) {
			var b = E('button', { type: 'button', class: 'mud-btn mbth-sm' }, item[1]);
			b.addEventListener('click', function() {
				if (current.device_icon === item[0]) return;
				run(b, function() { return deviceIcon(item[0]); });
			});
			iconButtons[item[0]] = b;
		});

		var controlsCard = E('div', { class: 'mud-card' }, [
			E('div', { class: 'mud-ctl' }, [autoBtn, hfpBtn, panBtn, batteryBtn, pairBtn]),
			E('div', { class: 'mbth-icon-row' }, [
				E('span', { class: 'mbth-icon-label' }, '设备图标'),
				E('div', { class: 'mbth-seg' }, [iconButtons.computer, iconButtons.phone, iconButtons.headset])
			]),
			E('div', { class: 'mud-note' }, '配对窗口 180 秒。手机端先忽略 MU300，再重新配对；旧的 Service 缓存可能导致 Android 看不到“互联网访问 / Internet access”入口。'),
			E('div', { class: 'mud-note' }, 'HFP 主动连接让 U30 作为手机耳机；AirSIM 通话 busy 时保护服务会暂停 HFP，避免抢占音频。蓝牙网络使用 br-lan 的 DHCP/NAT，Android 端需要打开 MU300 的“互联网访问”。'),
			E('div', { class: 'mud-note' }, '设备图标只改变系统显示的类别；手机可能需要重新连接蓝牙才能刷新图标。')
		]);

		function renderDevices(x) {
			while (devices.firstChild) devices.removeChild(devices.firstChild);
			var paired = x.paired || [];
			if (!paired.length) {
				devices.appendChild(E('div', { class: 'mud-card mbth-empty' }, '没有已配对设备。打开配对窗口后，从手机蓝牙设置配对 MU300。'));
				return;
			}
			paired.forEach(function(d) {
				var name = d.name || '未知设备';
				var card = E('div', { class: 'mud-card mbth-device' }, [
					E('div', { class: 'mbth-device-inner' }, [
						E('span', { class: 'mbth-avatar' + (d.connected ? ' on' : '') }, [(name || '?').slice(0, 1).toUpperCase()]),
						E('div', { class: 'mbth-devinfo' }, [
							E('b', {}, [name]),
							E('span', {}, [d.mac + ' · ' + (d.connected ? '已连接' : '已配对')])
						]),
						E('div', { class: 'mbth-actions' }, [
							makeDeviceButton(d, d.connected ? '断开' : '连接', d.connected ? 'disconnect' : 'connect'),
							makeDeviceButton(d, d.trusted ? '取消信任' : '信任', d.trusted ? 'untrust' : 'trust'),
							makeDeviceButton(d, '移除', 'remove', true)
						])
					])
				]);
				devices.appendChild(card);
			});
		}

		function makeDeviceButton(d, text, action, danger) {
			var b = E('button', { type: 'button', class: 'mud-btn mbth-sm' + (danger ? ' warn' : '') }, text);
			b.addEventListener('click', function() {
				if (action === 'remove' && !window.confirm('移除设备 ' + (d.name || d.mac) + '？')) return;
				run(b, function() { return deviceAction(d.mac, action); });
			});
			return b;
		}

		function update(x) {
			setText(heroName, x.alias || 'MU300');
			heroDot.classList.toggle('on', isTrue(x.powered));
			setText(heroState, isTrue(x.powered) ? ('蓝牙已开启' + (isTrue(x.discoverable) ? ' · 可被发现' : '')) : '蓝牙已关闭');

			if (Number.isInteger(x.battery)) {
				setText(kpiBattery, x.battery + '%', batteryColor(x.battery));
			} else {
				setText(kpiBattery, '--', '');
			}
			var paired = x.paired || [];
			var connected = paired.filter(function(d) { return d.connected; }).length;
			setText(kpiPaired, String(paired.length));
			setText(kpiConnected, String(connected));
			setText(kpiAirsim, airsimText(x), airsimColor(x));

			actionButtons.auto.classList.toggle('on', isTrue(x.auto_connect_enabled));
			actionButtons.auto.title = isTrue(x.auto_connect) ? '自动连接服务运行中' : '自动连接服务未运行';
			actionButtons.hfp.classList.toggle('on', isTrue(x.hfp_enabled));
			actionButtons.hfp.title = isTrue(x.hfp_running) ? 'HFP profile 运行中' : 'HFP profile 已停止';
			actionButtons.pan.classList.toggle('on', isTrue(x.pan_enabled));
			actionButtons.pan.title = isTrue(x.pan_running) ? 'NAP 服务运行中' : 'NAP 服务已停止';
			actionButtons.battery.classList.toggle('on', isTrue(x.battery_gatt_enabled));
			actionButtons.battery.title = isTrue(x.battery_gatt_running) ? 'BLE 电量服务运行中' : 'BLE 电量服务已停止';
			actionButtons.pair.classList.toggle('on', isTrue(x.discoverable));
			actionButtons.pair.textContent = isTrue(x.discoverable) ? '关闭配对窗口' : '开放配对窗口';

			iconDefs.forEach(function(item) {
				iconButtons[item[0]].classList.toggle('on', x.device_icon === item[0]);
			});

			setText(adaptersNode, (x.controllers || []).join('、') || '未注册');
			setText(moreAddress, label(x.address));
			setText(moreClass, label(x.device_class));
			setText(moreIcon, dIcon(x));
			setText(moreBlueBattery, isTrue(x.bluez_battery_disabled) ? '已禁用（-P battery）' : '启用');
			setText(moreHfp, (isTrue(x.hfp_running) ? '运行中' : '已停止') + ' · ' + (x.hfp_connections || 0) + ' 个会话');
			setText(moreGuard, isTrue(x.hfp_guard_running) ? '运行中' : '未运行');
			setText(morePan, (isTrue(x.pan_running) ? '运行中' : '已停止') + ' · ' + (x.pan_bridge || 'br-lan') + ' · ' + (x.pan_connections || 0) + ' 个 BNEP');
			setText(moreAirsim, (isTrue(x.airsim_running) ? '运行中' : '未运行') + ' · ' + airsimText(x));
			setText(moreIdentity, x.airsim_identity || '--');
			setText(moreBleBattery, isTrue(x.battery_gatt_running) ? '运行中' : '已停止');
			setText(morePair, isTrue(x.discoverable) ? '可被发现' : '关闭');
			renderDevices(x);
		}

		update(s);
		setInterval(refresh, 3000);

		return E('div', { class: 'mud' }, [
			E('style', {}, CSS),
			E('div', { class: 'mud-sec' }, [E('h3', {}, '蓝牙'), hero, kpis]),
			E('div', { class: 'mud-sec' }, [E('h3', {}, '控制'), controlsCard]),
			E('div', { class: 'mud-sec' }, [E('h3', {}, '配对与设备'), devices]),
			E('div', { class: 'mud-sec' }, [E('h3', {}, '更多'), more])
		]);
	}
});

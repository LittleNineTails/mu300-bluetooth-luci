'use strict';
'require view';
'require rpc';
'require ui';

const status = rpc.declare({ object: 'mu300-bt', method: 'status' });
const pairWindow = rpc.declare({ object: 'mu300-bt', method: 'pair_window', params: ['seconds'] });
const deviceAction = rpc.declare({ object: 'mu300-bt', method: 'device_action', params: ['mac', 'action'] });
const batteryGatt = rpc.declare({ object: 'mu300-bt', method: 'battery_gatt', params: ['action'] });
const autoConnect = rpc.declare({ object: 'mu300-bt', method: 'auto_connect', params: ['action'] });
const deviceIcon = rpc.declare({ object: 'mu300-bt', method: 'device_icon', params: ['icon'] });

return view.extend({
	load: status,
	handleSaveApply: null,
	handleSave: null,
	handleReset: null,

	render: function(s) {
		const notify = message => ui.addNotification(null, E('p', {}, message));
		const result = async promise => {
			const response = await promise;
			if (!response || !response.ok)
				throw new Error(response?.error || '操作失败');
		};
		const row = (title, control) => E('div', { class: 'cbi-value' }, [
			E('label', { class: 'cbi-value-title' }, title),
			E('div', { class: 'cbi-value-field' }, control)
		]);
		const pairable = E('input', { type: 'checkbox' });
		pairable.checked = !!s.discoverable;
		const pairState = E('span', {}, s.discoverable ? '可被发现' : '未开放');
		const battery = E('input', { type: 'checkbox' });
		battery.checked = !!s.battery_gatt_enabled;
		const batteryState = E('span', {}, s.battery_gatt_running ? '运行中' : '已停止');
		const auto = E('input', { type: 'checkbox' });
		auto.checked = !!s.auto_connect_enabled;
		const autoState = E('span', {}, s.auto_connect ? '运行中' : '已停止');
		const icon = E('select', { class: 'cbi-input-select' }, [
			E('option', { value: 'computer' }, '电脑'),
			E('option', { value: 'phone' }, '手机'),
			E('option', { value: 'headset' }, '耳机')
		]);
		icon.value = s.device_icon || 'computer';

		pairable.addEventListener('change', async () => {
			pairable.disabled = true;
			try {
				await result(pairWindow(pairable.checked ? 180 : 0));
				pairState.textContent = pairable.checked ? '配对开放 180 秒' : '未开放';
			} catch (e) {
				pairable.checked = !pairable.checked;
				notify(e.message);
			} finally {
				pairable.disabled = false;
			}
		});

		auto.addEventListener('change', async () => {
			auto.disabled = true;
			try {
				await result(autoConnect(auto.checked ? 'on' : 'off'));
				autoState.textContent = auto.checked ? '运行中' : '已停止';
			} catch (e) {
				auto.checked = !auto.checked;
				notify(e.message);
			} finally {
				auto.disabled = false;
			}
		});
		icon.addEventListener('change', async () => {
			const previous = s.device_icon || 'computer';
			icon.disabled = true;
			try {
				await result(deviceIcon(icon.value));
				s.device_icon = icon.value;
				notify('设备图标已更新；手机可能需要关闭再打开蓝牙才能刷新图标。');
			} catch (e) {
				icon.value = previous;
				notify(e.message);
			} finally {
				icon.disabled = false;
			}
		});
		battery.addEventListener('change', async () => {
			battery.disabled = true;
			try {
				await result(batteryGatt(battery.checked ? 'on' : 'off'));
				batteryState.textContent = battery.checked ? '运行中' : '已停止';
			} catch (e) {
				battery.checked = !battery.checked;
				notify(e.message);
			} finally {
				battery.disabled = false;
			}
		});

		const actions = E('div', { class: 'cbi-page-actions' }, E('button', {
			type: 'button', class: 'cbi-button', click: () => window.location.reload()
		}, '刷新状态'));
		const devices = E('div', { class: 'cbi-section' });
		if (!s.paired?.length) {
			devices.appendChild(E('p', { class: 'cbi-section-descr' }, '没有已配对设备'));
		} else {
			const table = E('table', { class: 'table cbi-section-table' });
			table.appendChild(E('tr', { class: 'tr table-titles' }, [
				E('th', { class: 'th' }, '设备'), E('th', { class: 'th' }, '地址'),
				E('th', { class: 'th' }, '状态'), E('th', { class: 'th' }, '操作')
			]));
			for (const d of s.paired) {
				const controls = E('div', { class: 'cbi-button-container' });
				for (const [label, action] of [
					[d.connected ? '断开' : '连接', d.connected ? 'disconnect' : 'connect'],
					[d.trusted ? '取消信任' : '信任', d.trusted ? 'untrust' : 'trust'],
					['移除', 'remove']
				]) {
					const button = E('button', { type: 'button', class: action === 'remove' ? 'cbi-button cbi-button-remove' : 'cbi-button', click: async () => {
						button.disabled = true;
						try { await result(deviceAction(d.mac, action)); window.location.reload(); }
						catch (e) { notify(e.message); button.disabled = false; }
					} }, label);
					controls.appendChild(button);
				}
				table.appendChild(E('tr', { class: 'tr' }, [
					E('td', { class: 'td' }, d.name || '未知设备'),
					E('td', { class: 'td' }, d.mac),
					E('td', { class: 'td' }, d.connected ? '已连接' : '已配对'),
					E('td', { class: 'td' }, controls)
				]));
			}
			devices.appendChild(table);
		}

		return E('div', { class: 'cbi-map' }, [
			E('h2', {}, '蓝牙'),
			E('div', { class: 'cbi-section' }, [
				E('h3', { class: 'content' }, '控制器状态'),
				row('适配器', (s.controllers || []).join('、') || '未注册'),
				row('设备名称', s.alias || 'MU300-U30-Air'),
				row('蓝牙状态', s.powered ? '已开启' : '未开启'),
				row('设备图标', [icon, ' ', '仅改变系统显示的设备类别，手机可能需重新连接后刷新']),
				row('本机电量', Number.isInteger(s.battery) ? s.battery + '%' : '不可用'),
				row('BLE 电量服务', [battery, ' ', batteryState, ' · Battery Service 0x180F']),
				row('BLE 广播', s.advertising ? '已开启' : '未开启'),
				row('自动连接手机', [auto, ' ', autoState, ' · 已配对手机靠近时自动重连'])
			]),
			E('div', { class: 'cbi-section' }, [
				E('h3', { class: 'content' }, '配对与设备'),
				row('允许新设备配对', [pairable, ' ', pairState]),
				E('p', { class: 'cbi-section-descr' }, '开启后设备可被发现 180 秒，窗口结束会自动关闭。'),
				devices
			]),
			actions
		]);
	}
});

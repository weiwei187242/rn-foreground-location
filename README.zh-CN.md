# React Native 的 Android 前台定位权限

[English](./README.md) · Android · TypeScript · MIT

首次安装后，简单的权限检查只能告诉你当前有没有权限。如果把“未授权”直接当成“系统不会再弹窗”，用户可能第一次点击定位就被引导去设置页。

这个单文件示例把权限检查和用户主动请求分开。**检查时不弹窗，用户只允许大致位置时也能继续。** 多次点击共享同一次请求。示例只读权限状态，不读取坐标、不初始化地图、不请求后台定位，也不向网络发送数据。

## 不接手机也能运行

在仓库根目录用 Node.js 24 或更新版本执行，无需安装依赖、注册账号或配置地图密钥。

```sh
node --test test/location.test.mjs
```

自动化测试模拟 Android 的权限返回值。要查看系统弹窗，请在实际的 React Native Android 构建中使用[示例页面](./example/App.tsx)。

## 接入 Android 项目

1. 将 [src/location.ts](./src/location.ts) 复制到项目内。模块没有第三方依赖。
2. 在 Android 应用清单的 `<manifest>` 下加入以下声明。使用 Expo 生成原生工程时，在应用的 Android 配置中声明相同权限，然后重新构建。
3. 同一权限流程复用一个实例。用户主动选择定位功能后，再调用 `request()`。

```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```

```ts
import { AppState, PermissionsAndroid } from 'react-native';
import { createLocationAccess } from './src/location';

const location = createLocationAccess(
  PermissionsAndroid,
  () => AppState.currentState === 'active',
);

export const onScreenFocus = () => location.check();
export const onLocationPress = () => location.request();
```

需要完整页面时，保留 `src/location.ts` 和 `example/App.tsx` 两个文件的相对目录，在 Android 应用中渲染示例的默认导出组件。示例处理原生异常、从设置返回时的刷新和页面卸载后的过期结果。其他平台只显示提示。

## 如何处理返回值

| 状态 | 含义 | 界面建议 |
| --- | --- | --- |
| `precise` | 已允许精确位置 | 继续用户请求的功能 |
| `approximate` | 只允许大致位置 | 继续使用，避免追问精确位置 |
| `ungranted` | 尚未确认授权，包含第一次请求前的状态 | 保留用户主动请求的入口 |
| `denied` | 没有获得权限，至少一项收到拒绝结果 | 保留手动操作和重试入口 |
| `blocked` | 实际请求时两项都返回 `never_ask_again` | 允许用户自行选择是否前往设置 |

`check()` 只返回前三种状态。`request()` 先检查已有授权，足够时直接返回。`createLocationAccess` 的第二个参数可选，在弹窗前调用。页面失去焦点或已卸载时应返回 false。原生接口发生异常时，调用方可捕获错误，下次主动请求仍可重试。

在已有高德地图或 Expo 地图项目里，先判断权限，再按需要查询位置。拒绝授权后保留搜索和手动选点功能。系统定位开关、服务异常和地图配置需要分别检查。

## 真机验证清单

| 场景 | 预期 |
| --- | --- |
| 首次安装 | 启动时不弹窗，点击按钮后能进入系统请求流程 |
| 仅允许大致位置 | 再次点击不追问精确位置 |
| 拒绝授权 | 可以重试或继续手动操作 |
| 两项均不再询问 | 提供设置入口，由用户决定是否打开 |
| 在设置里改变授权 | 返回应用后自动刷新权限状态 |
| 连续点击或离开页面 | 同一实例只保留一个待处理请求，过期结果不覆盖新状态 |

以上是人工验证步骤。随附的自动化测试没有连接 Android 真机。本地类型检查使用 React Native 0.86.3 和 TypeScript 6.0.3。可对照 [Android 运行时权限说明](https://developer.android.com/training/permissions/requesting?hl=zh-cn) 和 [React Native PermissionsAndroid](https://reactnative.dev/docs/permissionsandroid)。

## 参与改进

反馈请注明 Android 和 React Native 版本、起始权限状态、复现步骤、预期和实际结果。欢迎提供模拟原生返回值的最小测试。请省略坐标、个人标识、密钥和未经脱敏的日志。

[MIT 许可证](./LICENSE)

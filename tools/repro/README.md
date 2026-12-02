# Reproducible build check (dev-only)

「同一份源码 → 同一份产物」在这里是**可验证**的,不是口号。

`check.mjs` 在仓库里构建一次,然后把源码复制到另一个绝对路径(共用同一份
`node_modules`)再构建一次,逐文件比对 `lib/` 的字节;最后断言产物里没有
泄漏本机 checkout 路径。

```bash
npm run repro
```

- 通过:每次发布出来的 npm 包与你本地 `npm run build` 的产物字节一致。
- 失败:写出 `failure.json`(差异文件与两边的 sha256)并以 `1` 退出。

## 为什么需要它

0.19.0 之前这个检查会失败:

1. CSS module 的作用域名用 `[hash]_[local]`,`[hash]` 由「文件名 + 构建路径」
   派生 —— 换个 checkout 目录,类名就变,产物字节跟着变;
2. CSS 虚拟模块 id 用的是绝对路径,该 id 会被原样写进产物注释。

第一次是 CI 与本机构建出不同字节时发现的(`_8LSg3W_` vs `_54xtAa_`):同一份
源码,同一份样式,发布的包却和本地跑的不是同一份产物。

现在作用域名改用 `[content-hash]_[local]`(只由样式内容派生),虚拟模块 id
改用仓库相对路径,于是产物与 checkout 位置无关。

## 局限

`node_modules` 是符号链接过去的,所以这个检查证明的是「构建路径无关」,
不覆盖「依赖版本漂移」(CI 用 `npm install`,本地可能解析到不同的
lightningcss / rolldown 小版本)。依赖层面的复现要靠锁文件。

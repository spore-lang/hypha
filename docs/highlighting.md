# 高亮语义

Lab 编辑器与源码阅读器使用 [`lezer/`](../grammars/lezer/) 的编辑文法；VS Code／Cursor 与 Shiki 使用 [`textmate/syntaxes/spore.tmLanguage.json`](../grammars/textmate/syntaxes/spore.tmLanguage.json) 的独立完整 TextMate 文法。两者依据相同的[具体语法](https://github.com/spore-lang/spore-spec/blob/main/spec/grammar/spore.ohm)和本文的展示角色，分别维护和验证。

高亮不是验证。未完成、语法错误或类型错误的程序仍可着色；颜色不能证明名称解析、类型正确性或可执行性。[Ohm 文法](https://github.com/spore-lang/spore-spec/blob/main/spec/grammar/spore.ohm)负责具体语法接受，[语义正文](https://github.com/spore-lang/spore-spec/blob/main/spec/semantics.md)负责静态与动态语义。

## 实现与所有权

| 文件 | 职责 |
| --- | --- |
| `grammars/lezer/spore.grammar` | Lab 编辑器与阅读器的容错编辑文法 |
| `grammars/lezer/lexicon.json` | Lezer 的硬关键字及句法类别 |
| `grammars/lezer/highlights.json` | Lezer 节点到展示角色的映射 |
| `grammars/lezer/spore.syntax.json` | 自动生成的 `lezer/1` 解析表、角色和折叠节点 |
| `grammars/lezer/index.mjs` | Node 中的共享解析器与高亮区间接口 |
| `grammars/textmate/syntaxes/spore.tmLanguage.json` | 独立维护的完整 TextMate 文法，直接由编辑器加载 |
| `grammars/textmate/language-configuration.json` | 注释、括号配对与自动闭合 |
| `grammars/textmate/shiki.mjs` | 同一份 TextMate 文法的 Shiki 导出 |

Lezer 编辑文法保留局部结构，允许比 Ohm 更多的未完成片段。测试要求规范的正向语法案例能在 Lezer 中解析，不能反过来把 Lezer 无恢复节点当作语言符合性结果。

Lab 后端打包 `spore.syntax.json`，通过 manifest 的 `editor.syntax`／`reader.syntax` 提供给领域无关的工作台。CodeMirror 使用 `LRLanguage`；阅读器使用 `@lezer/highlight` 渲染普通文本。前端只反序列化数据，不执行提供方代码。实验关键字可扩充词表。

位于 `grammars/textmate/` 的 VS Code 高亮扩展是纯声明式语言包：没有 JavaScript 运行入口、Semantic Tokens provider、Lezer 依赖、文档缓存或项目扫描。TextMate 负责声明、参数、层级、维度、边界、字面量、运算符和括号等完整语法着色，分词调度与缓存由编辑器管理。Shiki 也直接消费这份文法。Lezer 构建不会生成或覆盖 TextMate 文件。

## 角色

颜色由客户端主题选择；TextMate 使用通用 scope 层次，兼容已有主题。

| 结构 | Lezer 角色 | TextMate scope（省略 `.spore`） |
| --- | --- | --- |
| `#` 行注释，包括层级列表内注释 | `comment` | `comment.line.number-sign` |
| 字符串，包括前缀、多行块字符串与原始换行 | `string` | `string.quoted.double`／`string.quoted.double.block` |
| 字符串转义 | `string` | `constant.character.escape` |
| 数字，包括指数、后缀与层级偏移 | `number` | `constant.numeric` |
| 声明关键字／其他硬关键字 | `keyword` | `keyword.declaration`／`keyword.control` |
| `type` 和 `case` 后的声明名 | `type` | `entity.name.type` |
| `module` 后的声明名 | `namespace` | `entity.name.namespace` |
| `fn` 和 `method` 后的声明名 | `function` | `entity.name.function` |
| `field` 和 `property` 声明、构造填值键、点后成员名 | `property` | `variable.other.property` |
| 字段与参数的 `erased` 修饰符 | `keyword` | `storage.modifier.erased` |
| `axiom`、`primitive`、`extern` 来源修饰符 | `keyword` | `storage.modifier.axiom`／`storage.modifier.primitive`／`storage.modifier.extern` |
| 文档与版本属性 `@doc`、`@doc.module`、`@doc.example`、`@since`、`@deprecated` | `keyword` | `keyword.declaration` |
| 普通引用、`let`／`static` 声明名（含带修饰符的 `static`） | `variable` | `variable.other` |
| 具名参数、lambda binder | `parameter` | `variable.parameter` |
| 维度名 | `parameter` | `variable.parameter.dimension` |
| 声明处 `[]` 的参数名 | `genericParameter` | `variable.parameter.generic` |
| 声明处 `@<>` 的层级名 | `universeParameter` | `variable.parameter.universe` |
| 层级实参中的变量名，如 `Type@<u>` 的 `u` | `variable` | `variable.other.universe` |
| 显式洞 `@{}` | `keyword` | `constant.language.hole` |
| 匿名洞 `_` | `variable` | `constant.language.hole` |
| 连续运算符、层级 `+` 和 `\/` | `operator` | `keyword.operator` |
| 层级列表的 `@<` 和 `>` | `punctuation` | `punctuation.definition.universe.begin`／`punctuation.definition.universe.end` |
| 其他括号、分隔符与维度标记 | `punctuation` | `punctuation.*` |

在适配的 VS Code 与 Cursor 深浅主题中，`pub erased field controls: S.Point;` 的 `erased` 和其他修饰符同色，`controls` 用蓝色粗体，点后的 `Point` 和构造填值键用紫色。字段声明名靠父 scope `meta.field-declaration.spore` 区分，主题仍可覆盖。裸写的 `delta(eps)` 可能调用字段、参数或函数，按普通引用显示。

`erased` 不是保留字。TextMate 根据同一行后面的 `field` 或参数名识别修饰符；`field erased: T`、`(erased: T)` 和 `x.erased` 仍是名字。跨行或注释隔开的修饰符可能按普通名字显示。

普通引用不按首字母大小写猜测类型。`Type`、`Path`、`Nat`、`Self`、`self`、`true`、`false`、`refl`、`max` 等名字不是硬关键字；写出 `Prop` 或 `Eq` 也按普通名字着色。类型／索引参数的 kind、成员是方法还是字段、名字是否来自序幕，需要名称解析或类型服务；当前高亮不提供这些结论。

## 默认解释与具名结构

```spore
type Monoid {
    pub field carrier: Type@<0>;
    pub field op: (carrier, carrier) -> carrier;
    as type = carrier;
    as fn = op;
}
type Increment {
    as type: Type@<0> = Int;
    as fn: Int -> Int = n => n + 1;
}
```

`as` 和后面的小写 `type`、`fn` 都是声明关键字，期间允许换行和注释。Lezer 用 `InterpretationKind` 标识位置，TextMate 在 `meta.interpretation` 内标出两个关键字。这里没有新名字。可选的结果注解使用普通表达式角色，`Type` 是引用，裸名 `carrier` 是引用，lambda 的 `n` 是参数。

类型项与分支的 `:` 约束宇宙。类型提供的结构值写成具名的 `static`，例如 `Nat.additive` 中的 `additive` 是成员。`x: m` 和 `m(x, y)` 中的 m 都按引用着色。选择载体或直接调用的解释由类型检查器完成。

在记录正文中，`as super = raw;` 和 `from raw;` 分别指定投影字段和构造输入。`super` 与 `from` 只在相应位置按关键字着色。`from` 后的字段名使用成员角色。只有方法为当前实例引入 `self`，普通引用与显式选择器沿用各自的角色。

## 条件与默认匹配

`type` 和 `case` 正文中的 `match P;` 声明默认模式。例如 `match Status { code: 0 };` 直接匹配当前记录，`code` 是字段名。需要计算时直接写谓词调用，如 `if user.eligible()`。TextMate 将声明中的 `match` 标成 `keyword.declaration.spore`，将表达式中的 `if` 和带臂的 `match` 标成 `keyword.control.spore`。Lezer 统一使用 `keyword`。

显式条件的 `=`、比较中的 `>` 和匹配臂的 `=>` 都是运算符。层级组的结束符 `>` 仍是标点。高亮只依据源码结构。构造头的静态解析和归纳分支上的模式特化由语言实现检查。

## 绑定与应用

声明的层级参数属于声明关键字，泛型参数属于声明名：

```spore
fn@<u> identity[A: Type@<u>](x: A) -> A { x }
type@<u> Family[A] { field value: A; }
field@<u> apply[A: Type@<u>]: A -> A;
```

第一处 `u` 是层级 binder，声明的 `A` 是泛型 binder，`x` 是参数。类型注解中的 `u`、调用 `identity@<u>[A](x)` 的 `u` 与 `A` 都是引用，不因使用相同括号就变为 binder。声明头、层级列表及函数参数列表允许跨行和注释。

`type F[T] where T: Type, F[T]: Type, F[T] <: Base[T]` 中，`where` 按声明关键字着色。只有开头的 F 和 T 引入名字，判断中的主语、参数和目标都是引用。`case` 沿用相同规则。`where`、`import`、`as` 是硬关键字。`impl` 作为普通名字处理。

独立归属检查 `@<u>[A] F[A].view: C[A];` 的前导层级与泛型属于声明，端点仍是引用。参数自己的 `f[X]: X -> X`、构造字段的 `@<u> apply[A]: ...` 保留绑定角色。高亮不核验约束和关联完整性。

`A@[...]` 是边界，`@i`／`@(i, j)` 是维度；它们不与泛型或层级列表混用。`when` 保持独立关键字。

VS Code／Cursor 支持 `@<` 和 `>` 的自动闭合与配对跳转。按嵌套深度轮换颜色的括号只有 `()`、`[]` 和 `{}`。比较、`->` 和 `=>` 中的 `>` 是运算符。

在扩展适配的内置深浅主题下，层级界符、变量和数字使用同一种青绿色，声明处的变量名加粗。例如 `Type@<1>` 和 `Type@<u + 2>` 中的 `1`、`u`、`2` 同色。数字通过层级列表的父 scope 区分，普通数值和维度端点沿用主题配色。扩展在 [package.json](../grammars/textmate/package.json) 中声明 Spore 专用的默认规则，其他主题可按上表选取相应的 scope。

TextMate 逐行匹配，通过规则栈保留多行上下文。对没有声明关键字的歧义片段，例如普通括号中的参数、构造字段和 lambda，使用当前行的简单结构识别绑定。跨行或包含嵌套泛型约束的匿名 binder 名可能按普通引用显示；其中的字面量、运算符与括号仍正常着色。Lezer 可以利用更远处的结构。两者不要求每个容错片段的角色完全一致，也不根据未来任意多行的内容构造回溯正则。

## 词法与恢复

字符串和注释内部不识别声明。字符串可包含换行、`#`、转义引号；未闭合字符串延续到输入末尾，补上结束引号后恢复后续声明角色。行注释在换行处结束。

连续运算符保持完整区间，`->>`、`==>`、`+->`、`=+`、`::`、`:=`、`<:>` 不拆成多个已知算子。`~=`、`~~` 和 `==` 均按运算符呈现，分别用于同一性、路径和普通中缀比较。层级结束符独立于后续算子，因此 `F@<u>==x` 的 `>` 不吞掉 `==`。维度名字、端点 `0`／`1` 和 `@[...]` 面条件分开着色；面条件里的 `&`／`|` 按运算符呈现。

声明入口会恢复缺名、缺括号等不完整输入，并尽量保留后续声明名。恢复不检查声明的合法作用域：局部 `type`、错放的 `field` 或未完成的函数体可以着色，仍须经过 Ohm 与后续检查器验证。

## 修改与验证

在仓库根目录运行：

```sh
mise run setup
mise run test
mise run test:spec
```

`mise run test` 只依赖 Hypha。`mise run test:spec` 默认读取相邻的 `../spore-spec`，也可用 `SPORE_SPEC_DIR` 指向其他 checkout 的根目录。

修改 Lezer 文法、词表或角色后运行 `mise run build:grammars`，将生成的解析表一起审阅。TextMate 文件直接编辑，不需要构建。语言语法变化时检查两套实现及各自的行为测试。

Lezer 测试检查生成物是否过期、规范正向案例与展示角色；TextMate 测试使用真实 Oniguruma 分词器，覆盖声明／引用区分、嵌套 binder、Unicode、字面量、字符串编辑恢复与规范正向语法案例。Lab 与工作台分别验证资源打包、协议、编辑器与阅读器的浏览器行为。

`grammars/textmate/tests/host.cjs` 可通过 VS Code／Cursor 的 `--extensionDevelopmentPath` 与 `--extensionTestsPath` 在隔离的测试 profile 中运行。它调用宿主的 `_workbench.captureSyntaxTokens` 测试命令，检查原生 TextMate scopes、主题着色、文件关联和文件切换，并确认没有运行入口或 semantic provider。该内部测试命令依赖宿主版本，不参与扩展运行。更新本地扩展后，重新加载编辑器窗口以载入新 manifest 与文法。

手动压测使用：

```sh
SPORE_BENCHMARK_REPORT=/tmp/spore-textmate-performance.json \
  mise run benchmark
```

可用 `SPORE_BENCHMARK_SOURCE=/absolute/path/example.sp` 指定真实输入。默认将声明 fixture 重复到约十万、一百万和五百万字符，各测三次；另外覆盖超长注释、字符串、标识符、未完成泛型及多行字符串。压测使用编辑器常规着色的 `tokenizeLine2` 二进制 token 路径，角色正确性测试使用 `tokenizeLine` scope 路径。报告记录输入哈希、总耗时和最长单行耗时。它测量 TextMate 分词，不代表窗口绘制或整个 Cursor 的响应时间，不设跨机器通用性能阈值。编辑器自身仍可能对超大文件或超长行启用降级。

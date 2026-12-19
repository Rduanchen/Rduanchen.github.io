---
title: Lecture 1: C 入門
description: 這篇文章介紹 C 語言中的變數，包含變數的宣告、初始化以及使用方法。
---

# C 入門

## Hello World

在 C 語言中，第一個程式通常是輸出 "Hello, World!" 的程式。以下是這個程式的範例：

```c
#include <stdio.h>
int main() {
    printf("Hello, World!\n");
    return 0;
}
```

**解說**

1. `#include <stdio.h>`: 這行程式碼是用來包含標準輸入輸出庫，讓我們可以使用 `printf` 函數來輸出文字。
2. `int main() { ... }`: 這是主函數，是程式的入口點。當程式執行時，會從這裡開始執行。
3. `printf("Hello, World!\n");`: 這行程式碼使用 `printf` 函數來輸出 "Hello, World!"，並且在文字

# 變數

變數是一種容器，可以用來儲存資料(在執行階段)，並且可以在程式中被修改。變數有不同的型態，根據儲存的資料類型來決定。

## 變數命名規則

在 C 語言中，變數的命名必須遵守以下規則：

**變數可以包含**:

- 字母 (a-z, A-Z)
- 數字 (0-9，但不能作為開頭)
- 底線 (\_)

**變數名稱不可以出現**:

- 空格
- 特殊符號 (如 @, #, $, %, ^, &, \*, (, ), +, -, =, |, \, /, ?, <, >)

**變數名稱不可以是**:

- C 語言的關鍵字 (如 int, float, if, else, while, for 等)

## 變數宣告與初始化

在 C 語言中，變數的宣告和初始化可以分開進行。宣告變數時，需要指定變數的類型和名稱；初始化則是給變數賦予一個初始值。

### 宣告變數

宣告變數的語法如下：

```c
int age; // 宣告一個整數變數 age
int i, j, k; // 同時宣告多個整數變數 i, j, k
```

### 初始化變數

初始化變數的語法如下：

公式:
` 變數類型 變數名稱 = 初始值;`

**Tips: 賦值的順序**
給值得動作一律是由後往前的順序，先計算等號右邊的值，再將結果賦值給等號左邊的變數。

```c
int age = 25; // 宣告並初始化變數 age 為 25
int i = 10, j = 20, k = 30; // 同時宣告並初始化多個整數變數 i, j, k
```

## 變數型態

### 基本變數

C 語言中有多種基本資料型態，常見的包括：
| 型態 | 說明 | 位元數 |
| --- | --- | --- |
| int | 整數型態 | 4 |
| float | 單精度浮點數型態 | 4 |
| double | 雙精度浮點數型態 | 8 |
| char | 字元型態 | 1 |

![alt text](image.png)

### 常數

常數是指在程式執行過程中不會改變的值。在 C 語言中，可以使用 `const` 關鍵字以及 `define` 預處理指令來定義常數。

```c
#define PI 3.14159 // 使用 define 定義常數 PI
const int MAX_SIZE = 100; // 使用 const 定義常數 MAX_SIZE

MAX_SIZE = 200; // 錯誤: 常數 MAX_SIZE 的值不能被修改
```

## 字元(基礎)

### 字元

字元也是變數型態的一種，但是因為其型別特殊，所以我們會單獨介紹。

字元是用來表示單一字母、數字或符號的資料型態。在 C 語言中，字元使用 `char` 型態來宣告，並且需要使用單引號 (' ') 來包裹字元。

請注意，字元實際上是以 ASCII 編碼的形式存儲在電腦中的，每個字元對應一個整數值。例如，字元 'A' 對應的 ASCII 值是 65。

```c
char letter = 'A'; // 宣告並初始化字元變數 letter 為 'A'
char digit = '5'; // 宣告並初始化字元變數 digit 為 '5'

printf("The ASCII value of %c is %d\n", letter, letter); // 輸出字元 letter 的 ASCII 值

printf("The ASCII value of %c is %d\n", digit, digit); // 輸出字元 digit 的 ASCII 值

```

### 字串

字串是由多個字元組成的資料型態。在 C 語言中，字串使用 `char` 型態的陣列來宣告，並且需要使用雙引號 (" ") 來包裹字串。

```c
char name[20] = "Alice"; // 宣告並初始化字串變數 name 為 "Alice"
printf("Hello, %s!\n", name); // 輸出字串 name
```

在 C 語言中，字串是以 null 結尾的字元陣列，這意味著字串的最後一個字元是 '\0'，用來表示字串的結束。因此，在宣告字串時，需要確保陣列的大小足夠容納字串內容以及結尾的 null 字元。

例如 Alice 這個字串實際儲存在 list 裡面的內容如下  
`| A | l | i | c | e | \0 |`

### 跳脫字元

跳脫字元是用來表示一些特殊字元的符號。在 C 語言中，常見的跳脫字元包括：
| 跳脫字元 | 說明 |
| --- | --- |
| \n | 換行 |
| \t | 水平製表符 (Tab) |
| \\ | 反斜線 |
| \' | 單引號 |
| \" | 雙引號 |

```c
printf("Hello, World!\n"); // 輸出 "Hello, World!"
printf("This is a tab:\tEnd of tab\n"); // 輸出 "This is a tab:  End of tab"
printf("This is a backslash: \\\n"); // 輸出 "This is a backslash: \"
```

## 基本算術運算

C 語言提供了基本的算術運算符，包括加法 (+)、減法 (-)、乘法 (\*)、除法 (/) 和取餘數 (%)。

```c
int a = 10;
int b = 3;
printf("a + b = %d\n", a + b); // 輸出 a + b 的結果
printf("a - b = %d\n", a - b); // 輸出
printf("a * b = %d\n", a * b); // 輸出 a * b 的結果
printf("a / b = %d\n", a / b); // 輸出
printf("a %% b = %d\n", a % b); // 輸出 a 取餘數 b 的結果
```

## 變數型別轉換

不同的型別間可以進行轉換，這稱為型別轉換。在 C 語言中，型別轉換可以分為隱式轉換和顯式轉換。

## 顯式轉換

顯式轉換是指程式員主動將一個變數從一種型別轉換成另一種型別，這通常使用強制轉換運算符來實現。強制轉換的語法如下：

```c
int a = 10;
float b = (float)a; // 將整數 a 強制轉換成浮點數
printf("The value of b is: %f\n", b); // 輸出 b 的值
```

### 隱式轉換

在隱式轉換的時候，C 語言會自動先轉換成最長空間的型別再進行運算，例如 int 和 float 進行運算的時候，int 會先轉換成 float 再進行運算。

```c
// Ex: 隱式轉換
int a = 10;
float b = 3.5;
float result = a + b; // a 會先轉換成 float 再進行運算
printf("The result of a + b is: %f\n", result);
```

# 運算子

## 遞增以及遞減運算子

遞增運算子 (++) 和遞減運算子 (--) 是用來增加或減少變數值的運算子。這兩個運算子可以放在變數的前面或後面，分別稱為前置遞增/遞減和後置遞增/遞減。

```c
int x = 5;
printf("x = %d\n", x); // 輸出 x 的初始值
printf("x after x++ = %d\n", x++); // 輸出 x 的值，然後 x 的值增加 1
printf("x after ++x = %d\n", ++x); // 先將 x 的值增加 1，然後輸出 x 的值
```

## 位移運算子

位移運算子 (<< 和 >>) 是用來將二進位數字向左或向右移動的運算子。左移運算子 (<<) 將數字的位元向左移動，右移運算子 (>>) 將數字的位元向右移動。

```c
int a = 5; // 二進位表示為 0000 0101
int leftShift = a << 1; // 左移 1 位，結果為0000 1010，即 10
int rightShift = a >> 1; // 右移 1 位，結果為0000 0010，即 2
printf("Left shift: %d\n", leftShift); // 輸出左移的結果
printf("Right shift: %d\n", rightShift); // 輸出右移的結果
```

## 位元運算子

位元運算子是用來對二進位數字進行操作的運算子，包括 AND (&)、OR (|)、XOR (^) 和 NOT (~)。

```c
int a = 5; // 二進位表示為 0000 0101
int b = 3; // 二進位表示為 0000 0011
int andResult = a & b; // AND 運算，結果為 00000001，即 1
int orResult = a | b; // OR 運算，結果為 00000111，即 7
int xorResult = a ^ b; // XOR 運算，結果為 00000110，即 6
int notResult = ~a; // NOT 運算，結果為 1111 1010，即 -6 (在二進位補數表示中)
printf("AND result: %d\n", andResult); // 輸出 AND 運算的結果
printf("OR result: %d\n", orResult); // 輸出 OR 運算的結果
printf("XOR result: %d\n", xorResult); // 輸出 XOR 運算的結果
printf("NOT result: %d\n", notResult); // 輸出 NOT 運算的結果
```

## IO

C 語言提供了標準輸入輸出庫 (stdio.h)，讓我們可以使用 `printf` 函數來輸出資料，以及 `scanf` 函數來讀取使用者輸入的資料。

```c

```

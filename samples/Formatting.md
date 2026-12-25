# Configuration notes

Start with `project.config.json`. Use **bold** for required values, *italics* for terms, <u>underline</u> for emphasis and ~~strikeout~~ for retired keys. Keep <mark>local changes</mark> separate.[^scope]

## Review checklist

- [x] Read the [format guide][guide].
- [ ] Check the output.
  - Confirm the filename.
  - Verify the page count.

> [!NOTE]
> Keep the [format guide][guide] open while reviewing the file.

> [!TIP]
> Use `preview` before exporting.

> [!IMPORTANT]
> Keep image paths relative to the document.

> [!WARNING]
> External images will be skipped.

> [!CAUTION]
> Replacing the original file can discard local edits.

## Reference values {#values}

| Setting | State | Count |
| :--- | :---: | ---: |
| `preview` | On | 2 |
| Export | Ready | 1 |

### Example

~~~json
{
  "preview": true,
  "copies": 1
}
~~~

Review the [reference values](#values) again.[^scope]

[^scope]: These settings apply to **one document**.
[guide]: https://spec.commonmark.org/

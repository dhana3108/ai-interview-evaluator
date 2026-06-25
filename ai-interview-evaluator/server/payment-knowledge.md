# Dummy payment knowledge base (for project demo only)

## Success card (placeholder)

- Card number: 1111 1111 1111 1111
- Expiry: any future date in MM/YY format
- CVV: 111

If you use this combination, the backend will treat the dummy payment as **successful** and add coins.

## Failure card (placeholder)

- Card number: 9999 9999 9999 9999
- Expiry: any value
- CVV: 999

If you use this combination, the backend will treat the dummy payment as a **failure** and will not add coins.

## Any other card

- Any other combination will be rejected with a message telling you to use the test success card from this file.



-- แยกจาก migration ถัดไป เพราะค่า enum ใหม่ใช้ใน transaction เดียวกับที่เพิ่มไม่ได้
ALTER TYPE "TransactionType" ADD VALUE 'ADJUST_IN';
ALTER TYPE "TransactionType" ADD VALUE 'ADJUST_OUT';
ALTER TYPE "TransactionType" ADD VALUE 'RETURN';

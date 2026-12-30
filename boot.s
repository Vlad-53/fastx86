.code16
.global _start

_start:
    cli
    xorw %ax, %ax
    movw %ax, %ds
    movw %ax, %es
    movw %ax, %ss
    movw $0x7c00, %sp
    sti

    movb $0x03, %al
    movb $0, %ah
    int $0x10

    movw $banner, %si
    call print_string

prompt:
    movw $prompt_text, %si
    call print_string

key_loop:
    movb $0, %ah
    int $0x16
    cmpb $13, %al
    je newline
    cmpb $8, %al
    jne echo_key
    movw $backspace, %si
    call print_string
    jmp key_loop

echo_key:
    movb $0x0e, %ah
    movb $7, %bl
    int $0x10
    jmp key_loop

newline:
    movw $crlf, %si
    call print_string
    jmp prompt

print_string:
    lodsb
    testb %al, %al
    jz print_done
    movb $0x0e, %ah
    movb $7, %bl
    int $0x10
    jmp print_string
print_done:
    ret

banner:
    .asciz "FASTX86 READY\r\n64 MB RAM  |  VGA  |  BOOT FLOPPY\r\n"
prompt_text:
    .asciz "A:\\> "
crlf:
    .asciz "\r\n"
backspace:
    .asciz "\b \b"

.org 510
.word 0xaa55

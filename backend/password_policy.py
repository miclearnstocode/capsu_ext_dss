import string

MIN_PASSWORD_LENGTH = 12
MAX_PASSWORD_LENGTH = 128
PASSWORD_REQUIREMENTS = (
    "Use 12 to 128 characters with an uppercase letter, a lowercase letter, a number, and a symbol."
)


def strong_password(password):
    return (
        MIN_PASSWORD_LENGTH <= len(password) <= MAX_PASSWORD_LENGTH
        and any(character in string.ascii_uppercase for character in password)
        and any(character in string.ascii_lowercase for character in password)
        and any(character in string.digits for character in password)
        and any(character in string.punctuation for character in password)
    )

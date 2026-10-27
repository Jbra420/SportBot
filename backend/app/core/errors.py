class DomainError(Exception):
    def __init__(self, message: str, status_code: int = 400, code: str = "domain_error"):
        super().__init__(message)
        self.message, self.status_code, self.code = message, status_code, code


class ProviderError(DomainError):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message, status_code, "provider_error")

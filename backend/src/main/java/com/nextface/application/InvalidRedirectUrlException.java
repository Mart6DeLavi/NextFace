package com.nextface.application;

public class InvalidRedirectUrlException extends RuntimeException {

    public InvalidRedirectUrlException(String message) {
        super(message);
    }
}

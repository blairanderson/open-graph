require "erb"

module Snippets
  class RenderController < ApplicationController
    layout false
    skip_forgery_protection

    before_action :set_snippet

    def show
      html = render_snippet
      apply_security_headers

      render html: html.html_safe
    rescue Snippets::RenderService::RenderingError => e
      render html: error_markup(e.message).html_safe, status: :unprocessable_entity
    end

    private

    def render_snippet
      Snippets::RenderService.new(snippet: @snippet, assigns: sanitized_params).call
    end

    def sanitized_params
      request.query_parameters.transform_values { |value| sanitize_value(value) }
    end

    def sanitize_value(value)
      value.is_a?(String) ? value[0, 1_000] : value
    end

    def set_snippet
      @snippet = Snippet.find_by_identifier!(params[:id])
    end

    def apply_security_headers
      response.set_header(
        "Content-Security-Policy",
        "default-src 'none'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src data: https:; font-src https://cdn.jsdelivr.net;"
      )
      response.set_header("X-Content-Type-Options", "nosniff")
    end

    def error_markup(message)
      <<~HTML
        <!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@3.4.13/dist/tailwind.min.css" />
          </head>
          <body class="min-h-screen bg-slate-100 flex items-center justify-center">
            <div class="max-w-lg p-8 bg-white shadow rounded text-center">
              <h1 class="text-xl font-semibold text-red-600">Template Rendering Error</h1>
              <p class="mt-4 text-sm text-gray-600">#{ERB::Util.html_escape(message)}</p>
            </div>
          </body>
        </html>
      HTML
    end
  end
end


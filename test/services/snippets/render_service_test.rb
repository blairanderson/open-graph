require "test_helper"

class Snippets::RenderServiceTest < ActiveSupport::TestCase
  setup do
    @snippet = snippets(:one)
  end

  test "injects tailwind and sanitized body" do
    service = Snippets::RenderService.new(snippet: @snippet, assigns: { "title" => "Howdy" })
    html = service.call

    assert_includes html, "tailwind.min.css"
    assert_includes html, "Howdy"
    refute_includes html, "<script>"
  end

  test "raises rendering error for invalid template" do
    @snippet.html_content = "{% invalid %}"
    service = Snippets::RenderService.new(snippet: @snippet)

    assert_raises Snippets::RenderService::RenderingError do
      service.call
    end
  end

  test "strips script tags from css" do
    @snippet.css_content = "body { color: red; } </style><script>alert('x')</script>"
    html = Snippets::RenderService.new(snippet: @snippet).call

    refute_includes html, "<script>alert('x')</script>"
  end
end


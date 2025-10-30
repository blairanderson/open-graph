require "test_helper"

class Snippets::RenderServiceTest < ActiveSupport::TestCase
  setup do
    @snippet = snippets(:one)
  end

  test "injects tailwind and sanitized body" do
    compiler = Object.new
    compiler.define_singleton_method(:call) { "body { color: red; }" }

    Snippets::TailwindCompiler.stub(:new, ->(**_kwargs) { compiler }) do
      service = Snippets::RenderService.new(snippet: @snippet, assigns: { "title" => "Howdy" })
      html = service.call

      assert_includes html, "Howdy"
      assert_includes html, "body { color: red; }"
      refute_includes html, "<script>"
    end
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
    compiler = Object.new
    compiler.define_singleton_method(:call) do
      raise Snippets::TailwindCompiler::CompilationError, "boom"
    end

    Snippets::TailwindCompiler.stub(:new, ->(**_kwargs) { compiler }) do
      html = Snippets::RenderService.new(snippet: @snippet).call

      refute_includes html, "<script>alert('x')</script>"
    end
  end
end

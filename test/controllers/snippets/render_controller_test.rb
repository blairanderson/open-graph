require "test_helper"

class Snippets::RenderControllerTest < ActionDispatch::IntegrationTest
  setup do
    @snippet = snippets(:one)
  end

  test "renders snippet with query params" do
    get render_snippet_url(@snippet.slug), params: { title: "Howdy", description: "Friend" }

    assert_response :success
    assert_includes response.body, "Howdy"
    assert_includes response.body, "Friend"
    refute_includes response.body, "<script>"
  end

  test "returns 404 for missing snippet" do
    get render_snippet_url("missing")

    assert_response :not_found
  end

  test "returns error markup for invalid liquid" do
    @snippet.update!(html_content: "{% invalid %}")

    get render_snippet_url(@snippet.slug)

    assert_response :unprocessable_entity
    assert_includes response.body, "Template Rendering Error"
  end
end


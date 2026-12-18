from app.services.phase3_service import bfs_depths_via_shared_groups


def test_direct_neighbor_via_shared_group():
    pages_by_group = {"g1": {"root", "a"}}
    groups_by_page = {"root": {"g1"}, "a": {"g1"}}
    depths = bfs_depths_via_shared_groups(pages_by_group, groups_by_page, "root", max_depth=2)
    assert depths == {"root": 0, "a": 1}


def test_transitive_neighbor_two_hops():
    # root-a share g1, a-b share g2: b should be depth 2 from root
    pages_by_group = {"g1": {"root", "a"}, "g2": {"a", "b"}}
    groups_by_page = {"root": {"g1"}, "a": {"g1", "g2"}, "b": {"g2"}}
    depths = bfs_depths_via_shared_groups(pages_by_group, groups_by_page, "root", max_depth=2)
    assert depths == {"root": 0, "a": 1, "b": 2}


def test_depth_limit_excludes_farther_pages():
    pages_by_group = {"g1": {"root", "a"}, "g2": {"a", "b"}}
    groups_by_page = {"root": {"g1"}, "a": {"g1", "g2"}, "b": {"g2"}}
    depths = bfs_depths_via_shared_groups(pages_by_group, groups_by_page, "root", max_depth=1)
    assert depths == {"root": 0, "a": 1}
    assert "b" not in depths


def test_isolated_root_has_no_neighbors():
    depths = bfs_depths_via_shared_groups({}, {}, "root", max_depth=2)
    assert depths == {"root": 0}


def test_shortest_path_wins_when_multiple_routes_exist():
    # root reaches c both directly (g1) and via a (g2 -> g3) - shortest (1) should win
    pages_by_group = {"g1": {"root", "c"}, "g2": {"root", "a"}, "g3": {"a", "c"}}
    groups_by_page = {"root": {"g1", "g2"}, "a": {"g2", "g3"}, "c": {"g1", "g3"}}
    depths = bfs_depths_via_shared_groups(pages_by_group, groups_by_page, "root", max_depth=3)
    assert depths["c"] == 1

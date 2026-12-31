//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/profile_cell_draft_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_cell_draft_page_view.g.dart';

/// ProfileCellDraftPageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class ProfileCellDraftPageView
    implements
        Built<ProfileCellDraftPageView, ProfileCellDraftPageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ProfileCellDraftView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  ProfileCellDraftPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  ProfileCellDraftPageView._();

  factory ProfileCellDraftPageView(
          [void updates(ProfileCellDraftPageViewBuilder b)]) =
      _$ProfileCellDraftPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileCellDraftPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileCellDraftPageView> get serializer =>
      _$ProfileCellDraftPageViewSerializer();
}

class _$ProfileCellDraftPageViewSerializer
    implements PrimitiveSerializer<ProfileCellDraftPageView> {
  @override
  final Iterable<Type> types = const [
    ProfileCellDraftPageView,
    _$ProfileCellDraftPageView
  ];

  @override
  final String wireName = r'ProfileCellDraftPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileCellDraftPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ProfileCellDraftView)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ProfileCellDraftPageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileCellDraftPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ProfileCellDraftPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ProfileCellDraftView)]),
          ) as BuiltList<ProfileCellDraftView>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProfileCellDraftPageViewPaginationEnum),
          ) as ProfileCellDraftPageViewPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProfileCellDraftPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileCellDraftPageViewBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class ProfileCellDraftPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ProfileCellDraftPageViewPaginationEnum LIVE_KEYSET =
      _$profileCellDraftPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ProfileCellDraftPageViewPaginationEnum> get serializer =>
      _$profileCellDraftPageViewPaginationEnumSerializer;

  const ProfileCellDraftPageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<ProfileCellDraftPageViewPaginationEnum> get values =>
      _$profileCellDraftPageViewPaginationEnumValues;
  static ProfileCellDraftPageViewPaginationEnum valueOf(String name) =>
      _$profileCellDraftPageViewPaginationEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/profile_cell_publication_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_cell_publication_page_view.g.dart';

/// ProfileCellPublicationPageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class ProfileCellPublicationPageView
    implements
        Built<ProfileCellPublicationPageView,
            ProfileCellPublicationPageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ProfileCellPublicationView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  ProfileCellPublicationPageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  ProfileCellPublicationPageView._();

  factory ProfileCellPublicationPageView(
          [void updates(ProfileCellPublicationPageViewBuilder b)]) =
      _$ProfileCellPublicationPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileCellPublicationPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileCellPublicationPageView> get serializer =>
      _$ProfileCellPublicationPageViewSerializer();
}

class _$ProfileCellPublicationPageViewSerializer
    implements PrimitiveSerializer<ProfileCellPublicationPageView> {
  @override
  final Iterable<Type> types = const [
    ProfileCellPublicationPageView,
    _$ProfileCellPublicationPageView
  ];

  @override
  final String wireName = r'ProfileCellPublicationPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileCellPublicationPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ProfileCellPublicationView)]),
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
      specifiedType:
          const FullType(ProfileCellPublicationPageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileCellPublicationPageView object, {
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
    required ProfileCellPublicationPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ProfileCellPublicationView)]),
          ) as BuiltList<ProfileCellPublicationView>;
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
                const FullType(ProfileCellPublicationPageViewPaginationEnum),
          ) as ProfileCellPublicationPageViewPaginationEnum;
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
  ProfileCellPublicationPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileCellPublicationPageViewBuilder();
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

class ProfileCellPublicationPageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ProfileCellPublicationPageViewPaginationEnum LIVE_KEYSET =
      _$profileCellPublicationPageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ProfileCellPublicationPageViewPaginationEnum>
      get serializer =>
          _$profileCellPublicationPageViewPaginationEnumSerializer;

  const ProfileCellPublicationPageViewPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ProfileCellPublicationPageViewPaginationEnum> get values =>
      _$profileCellPublicationPageViewPaginationEnumValues;
  static ProfileCellPublicationPageViewPaginationEnum valueOf(String name) =>
      _$profileCellPublicationPageViewPaginationEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/profile_choice_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'profile_choice_page_view.g.dart';

/// ProfileChoicePageView
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class ProfileChoicePageView
    implements Built<ProfileChoicePageView, ProfileChoicePageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<ProfileChoiceView> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  ProfileChoicePageViewPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  ProfileChoicePageView._();

  factory ProfileChoicePageView(
      [void updates(ProfileChoicePageViewBuilder b)]) = _$ProfileChoicePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProfileChoicePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProfileChoicePageView> get serializer =>
      _$ProfileChoicePageViewSerializer();
}

class _$ProfileChoicePageViewSerializer
    implements PrimitiveSerializer<ProfileChoicePageView> {
  @override
  final Iterable<Type> types = const [
    ProfileChoicePageView,
    _$ProfileChoicePageView
  ];

  @override
  final String wireName = r'ProfileChoicePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProfileChoicePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(ProfileChoiceView)]),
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
      specifiedType: const FullType(ProfileChoicePageViewPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProfileChoicePageView object, {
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
    required ProfileChoicePageViewBuilder result,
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
                const FullType(BuiltList, [FullType(ProfileChoiceView)]),
          ) as BuiltList<ProfileChoiceView>;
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
            specifiedType: const FullType(ProfileChoicePageViewPaginationEnum),
          ) as ProfileChoicePageViewPaginationEnum;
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
  ProfileChoicePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProfileChoicePageViewBuilder();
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

class ProfileChoicePageViewPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ProfileChoicePageViewPaginationEnum LIVE_KEYSET =
      _$profileChoicePageViewPaginationEnum_LIVE_KEYSET;

  static Serializer<ProfileChoicePageViewPaginationEnum> get serializer =>
      _$profileChoicePageViewPaginationEnumSerializer;

  const ProfileChoicePageViewPaginationEnum._(String name) : super(name);

  static BuiltSet<ProfileChoicePageViewPaginationEnum> get values =>
      _$profileChoicePageViewPaginationEnumValues;
  static ProfileChoicePageViewPaginationEnum valueOf(String name) =>
      _$profileChoicePageViewPaginationEnumValueOf(name);
}

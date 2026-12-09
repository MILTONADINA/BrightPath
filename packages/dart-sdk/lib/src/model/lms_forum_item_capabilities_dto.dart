//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_forum_item_capabilities_dto.g.dart';

/// LmsForumItemCapabilitiesDto
///
/// Properties:
/// * [canReview]
/// * [canPublish]
/// * [canManage]
@BuiltValue()
abstract class LmsForumItemCapabilitiesDto
    implements
        Built<LmsForumItemCapabilitiesDto, LmsForumItemCapabilitiesDtoBuilder> {
  @BuiltValueField(wireName: r'can_review')
  bool get canReview;

  @BuiltValueField(wireName: r'can_publish')
  bool get canPublish;

  @BuiltValueField(wireName: r'can_manage')
  bool get canManage;

  LmsForumItemCapabilitiesDto._();

  factory LmsForumItemCapabilitiesDto([
    void updates(LmsForumItemCapabilitiesDtoBuilder b),
  ]) = _$LmsForumItemCapabilitiesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsForumItemCapabilitiesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsForumItemCapabilitiesDto> get serializer =>
      _$LmsForumItemCapabilitiesDtoSerializer();
}

class _$LmsForumItemCapabilitiesDtoSerializer
    implements PrimitiveSerializer<LmsForumItemCapabilitiesDto> {
  @override
  final Iterable<Type> types = const [
    LmsForumItemCapabilitiesDto,
    _$LmsForumItemCapabilitiesDto,
  ];

  @override
  final String wireName = r'LmsForumItemCapabilitiesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsForumItemCapabilitiesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'can_review';
    yield serializers.serialize(
      object.canReview,
      specifiedType: const FullType(bool),
    );
    yield r'can_publish';
    yield serializers.serialize(
      object.canPublish,
      specifiedType: const FullType(bool),
    );
    yield r'can_manage';
    yield serializers.serialize(
      object.canManage,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsForumItemCapabilitiesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LmsForumItemCapabilitiesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'can_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canReview = valueDes;
          break;
        case r'can_publish':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canPublish = valueDes;
          break;
        case r'can_manage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canManage = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsForumItemCapabilitiesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsForumItemCapabilitiesDtoBuilder();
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

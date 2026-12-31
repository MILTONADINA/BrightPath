//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_policy_view_dto.g.dart';

/// LmsDiscussionPolicyViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [appealWindowDays]
/// * [quarantineHidesDescendants]
@BuiltValue()
abstract class LmsDiscussionPolicyViewDto
    implements
        Built<LmsDiscussionPolicyViewDto, LmsDiscussionPolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'appealWindowDays')
  num? get appealWindowDays;

  @BuiltValueField(wireName: r'quarantineHidesDescendants')
  bool? get quarantineHidesDescendants;

  LmsDiscussionPolicyViewDto._();

  factory LmsDiscussionPolicyViewDto(
          [void updates(LmsDiscussionPolicyViewDtoBuilder b)]) =
      _$LmsDiscussionPolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionPolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionPolicyViewDto> get serializer =>
      _$LmsDiscussionPolicyViewDtoSerializer();
}

class _$LmsDiscussionPolicyViewDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionPolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionPolicyViewDto,
    _$LmsDiscussionPolicyViewDto
  ];

  @override
  final String wireName = r'LmsDiscussionPolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionPolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'appealWindowDays';
    yield object.appealWindowDays == null
        ? null
        : serializers.serialize(
            object.appealWindowDays,
            specifiedType: const FullType.nullable(num),
          );
    yield r'quarantineHidesDescendants';
    yield object.quarantineHidesDescendants == null
        ? null
        : serializers.serialize(
            object.quarantineHidesDescendants,
            specifiedType: const FullType.nullable(bool),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionPolicyViewDto object, {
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
    required LmsDiscussionPolicyViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'appealWindowDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.appealWindowDays = valueDes;
          break;
        case r'quarantineHidesDescendants':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.quarantineHidesDescendants = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionPolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionPolicyViewDtoBuilder();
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

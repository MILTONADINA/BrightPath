//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_restriction_dto.g.dart';

/// TertiaryGraduationRestrictionDto
///
/// Properties:
/// * [policyVersionId]
/// * [restrictionScope]
/// * [noticeRef]
/// * [appealUntil]
@BuiltValue()
abstract class TertiaryGraduationRestrictionDto
    implements
        Built<
          TertiaryGraduationRestrictionDto,
          TertiaryGraduationRestrictionDtoBuilder
        > {
  @BuiltValueField(wireName: r'policy_version_id')
  String? get policyVersionId;

  @BuiltValueField(wireName: r'restriction_scope')
  String? get restrictionScope;

  @BuiltValueField(wireName: r'notice_ref')
  String? get noticeRef;

  @BuiltValueField(wireName: r'appeal_until')
  DateTime? get appealUntil;

  TertiaryGraduationRestrictionDto._();

  factory TertiaryGraduationRestrictionDto([
    void updates(TertiaryGraduationRestrictionDtoBuilder b),
  ]) = _$TertiaryGraduationRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationRestrictionDto> get serializer =>
      _$TertiaryGraduationRestrictionDtoSerializer();
}

class _$TertiaryGraduationRestrictionDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationRestrictionDto,
    _$TertiaryGraduationRestrictionDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy_version_id';
    yield object.policyVersionId == null
        ? null
        : serializers.serialize(
            object.policyVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'restriction_scope';
    yield object.restrictionScope == null
        ? null
        : serializers.serialize(
            object.restrictionScope,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice_ref';
    yield object.noticeRef == null
        ? null
        : serializers.serialize(
            object.noticeRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_until';
    yield object.appealUntil == null
        ? null
        : serializers.serialize(
            object.appealUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationRestrictionDto object, {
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
    required TertiaryGraduationRestrictionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersionId = valueDes;
          break;
        case r'restriction_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.restrictionScope = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.noticeRef = valueDes;
          break;
        case r'appeal_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.appealUntil = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationRestrictionDtoBuilder();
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

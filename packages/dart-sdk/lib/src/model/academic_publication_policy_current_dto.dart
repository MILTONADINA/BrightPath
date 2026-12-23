//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_policy_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_policy_current_dto.g.dart';

/// AcademicPublicationPolicyCurrentDto
///
/// Properties:
/// * [policy]
@BuiltValue()
abstract class AcademicPublicationPolicyCurrentDto
    implements
        Built<AcademicPublicationPolicyCurrentDto,
            AcademicPublicationPolicyCurrentDtoBuilder> {
  @BuiltValueField(wireName: r'policy')
  AcademicPublicationPolicyResponseDto? get policy;

  AcademicPublicationPolicyCurrentDto._();

  factory AcademicPublicationPolicyCurrentDto(
          [void updates(AcademicPublicationPolicyCurrentDtoBuilder b)]) =
      _$AcademicPublicationPolicyCurrentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPolicyCurrentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPolicyCurrentDto> get serializer =>
      _$AcademicPublicationPolicyCurrentDtoSerializer();
}

class _$AcademicPublicationPolicyCurrentDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPolicyCurrentDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPolicyCurrentDto,
    _$AcademicPublicationPolicyCurrentDto
  ];

  @override
  final String wireName = r'AcademicPublicationPolicyCurrentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPolicyCurrentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy';
    yield object.policy == null
        ? null
        : serializers.serialize(
            object.policy,
            specifiedType:
                const FullType.nullable(AcademicPublicationPolicyResponseDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPolicyCurrentDto object, {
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
    required AcademicPublicationPolicyCurrentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(AcademicPublicationPolicyResponseDto),
          ) as AcademicPublicationPolicyResponseDto?;
          if (valueDes == null) continue;
          result.policy.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPolicyCurrentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPolicyCurrentDtoBuilder();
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

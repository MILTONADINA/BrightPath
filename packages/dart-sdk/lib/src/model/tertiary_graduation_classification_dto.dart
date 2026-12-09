//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_classification_dto.g.dart';

/// TertiaryGraduationClassificationDto
///
/// Properties:
/// * [id]
/// * [policyVersionId] - Exact award policy version
/// * [scaleVersion]
/// * [roundingVersion]
/// * [repeatTreatment]
/// * [finalScore] - Decimal string
/// * [classCode]
@BuiltValue()
abstract class TertiaryGraduationClassificationDto
    implements
        Built<
          TertiaryGraduationClassificationDto,
          TertiaryGraduationClassificationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Exact award policy version
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'scale_version')
  String get scaleVersion;

  @BuiltValueField(wireName: r'rounding_version')
  String get roundingVersion;

  @BuiltValueField(wireName: r'repeat_treatment')
  String get repeatTreatment;

  /// Decimal string
  @BuiltValueField(wireName: r'final_score')
  String get finalScore;

  @BuiltValueField(wireName: r'class_code')
  String get classCode;

  TertiaryGraduationClassificationDto._();

  factory TertiaryGraduationClassificationDto([
    void updates(TertiaryGraduationClassificationDtoBuilder b),
  ]) = _$TertiaryGraduationClassificationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationClassificationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationClassificationDto> get serializer =>
      _$TertiaryGraduationClassificationDtoSerializer();
}

class _$TertiaryGraduationClassificationDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationClassificationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationClassificationDto,
    _$TertiaryGraduationClassificationDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationClassificationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationClassificationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'scale_version';
    yield serializers.serialize(
      object.scaleVersion,
      specifiedType: const FullType(String),
    );
    yield r'rounding_version';
    yield serializers.serialize(
      object.roundingVersion,
      specifiedType: const FullType(String),
    );
    yield r'repeat_treatment';
    yield serializers.serialize(
      object.repeatTreatment,
      specifiedType: const FullType(String),
    );
    yield r'final_score';
    yield serializers.serialize(
      object.finalScore,
      specifiedType: const FullType(String),
    );
    yield r'class_code';
    yield serializers.serialize(
      object.classCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationClassificationDto object, {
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
    required TertiaryGraduationClassificationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'scale_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scaleVersion = valueDes;
          break;
        case r'rounding_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roundingVersion = valueDes;
          break;
        case r'repeat_treatment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.repeatTreatment = valueDes;
          break;
        case r'final_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.finalScore = valueDes;
          break;
        case r'class_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationClassificationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationClassificationDtoBuilder();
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

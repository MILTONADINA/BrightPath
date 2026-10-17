//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_appeal_dto.g.dart';

/// AssessmentAppealDto
///
/// Properties:
/// * [assessmentVersion]
/// * [body]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class AssessmentAppealDto
    implements Built<AssessmentAppealDto, AssessmentAppealDtoBuilder> {
  @BuiltValueField(wireName: r'assessment_version')
  num get assessmentVersion;

  @BuiltValueField(wireName: r'body')
  String get body;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AssessmentAppealDto._();

  factory AssessmentAppealDto([void updates(AssessmentAppealDtoBuilder b)]) =
      _$AssessmentAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentAppealDto> get serializer =>
      _$AssessmentAppealDtoSerializer();
}

class _$AssessmentAppealDtoSerializer
    implements PrimitiveSerializer<AssessmentAppealDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentAppealDto,
    _$AssessmentAppealDto,
  ];

  @override
  final String wireName = r'AssessmentAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_version';
    yield serializers.serialize(
      object.assessmentVersion,
      specifiedType: const FullType(num),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentAppealDto object, {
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
    required AssessmentAppealDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.assessmentVersion = valueDes;
          break;
        case r'body':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.body = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentAppealDtoBuilder();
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

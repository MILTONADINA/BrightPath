//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_course_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_classify_award_dto.g.dart';

/// TertiaryClassifyAwardDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [learnerRef]
/// * [awardRef]
/// * [policyVersionId] - Exact award policy version
/// * [results]
@BuiltValue()
abstract class TertiaryClassifyAwardDto
    implements
        Built<TertiaryClassifyAwardDto, TertiaryClassifyAwardDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  /// Exact award policy version
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'results')
  BuiltList<TertiaryCourseResultDto> get results;

  TertiaryClassifyAwardDto._();

  factory TertiaryClassifyAwardDto([
    void updates(TertiaryClassifyAwardDtoBuilder b),
  ]) = _$TertiaryClassifyAwardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryClassifyAwardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryClassifyAwardDto> get serializer =>
      _$TertiaryClassifyAwardDtoSerializer();
}

class _$TertiaryClassifyAwardDtoSerializer
    implements PrimitiveSerializer<TertiaryClassifyAwardDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryClassifyAwardDto,
    _$TertiaryClassifyAwardDto,
  ];

  @override
  final String wireName = r'TertiaryClassifyAwardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryClassifyAwardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'award_ref';
    yield serializers.serialize(
      object.awardRef,
      specifiedType: const FullType(String),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'results';
    yield serializers.serialize(
      object.results,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryCourseResultDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryClassifyAwardDto object, {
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
    required TertiaryClassifyAwardDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'award_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardRef = valueDes;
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
        case r'results':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TertiaryCourseResultDto),
                    ]),
                  )
                  as BuiltList<TertiaryCourseResultDto>;
          result.results.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryClassifyAwardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryClassifyAwardDtoBuilder();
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

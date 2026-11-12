//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_journey_answer_dto.g.dart';

/// LmsQuizJourneyAnswerDto
///
/// Properties:
/// * [organizationId]
/// * [sequence] - Per-attempt save sequence; exactly last + 1
/// * [response] - Answer payload
/// * [clientElapsedMs] - Client monotonic elapsed ms since start; evidence only, never authority
@BuiltValue()
abstract class LmsQuizJourneyAnswerDto
    implements Built<LmsQuizJourneyAnswerDto, LmsQuizJourneyAnswerDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Per-attempt save sequence; exactly last + 1
  @BuiltValueField(wireName: r'sequence')
  num get sequence;

  /// Answer payload
  @BuiltValueField(wireName: r'response')
  BuiltMap<String, JsonObject?> get response;

  /// Client monotonic elapsed ms since start; evidence only, never authority
  @BuiltValueField(wireName: r'client_elapsed_ms')
  num? get clientElapsedMs;

  LmsQuizJourneyAnswerDto._();

  factory LmsQuizJourneyAnswerDto([
    void updates(LmsQuizJourneyAnswerDtoBuilder b),
  ]) = _$LmsQuizJourneyAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizJourneyAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizJourneyAnswerDto> get serializer =>
      _$LmsQuizJourneyAnswerDtoSerializer();
}

class _$LmsQuizJourneyAnswerDtoSerializer
    implements PrimitiveSerializer<LmsQuizJourneyAnswerDto> {
  @override
  final Iterable<Type> types = const [
    LmsQuizJourneyAnswerDto,
    _$LmsQuizJourneyAnswerDto,
  ];

  @override
  final String wireName = r'LmsQuizJourneyAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizJourneyAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'sequence';
    yield serializers.serialize(
      object.sequence,
      specifiedType: const FullType(num),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    if (object.clientElapsedMs != null) {
      yield r'client_elapsed_ms';
      yield serializers.serialize(
        object.clientElapsedMs,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizJourneyAnswerDto object, {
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
    required LmsQuizJourneyAnswerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'sequence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sequence = valueDes;
          break;
        case r'response':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.response.replace(valueDes);
          break;
        case r'client_elapsed_ms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.clientElapsedMs = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizJourneyAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizJourneyAnswerDtoBuilder();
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

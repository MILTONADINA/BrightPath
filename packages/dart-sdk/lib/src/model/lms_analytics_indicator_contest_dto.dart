//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_analytics_indicator_contest_dto.g.dart';

/// LmsAnalyticsIndicatorContestDto
///
/// Properties:
/// * [intentId] - Idempotency key for this contest
/// * [reason]
@BuiltValue()
abstract class LmsAnalyticsIndicatorContestDto
    implements
        Built<
          LmsAnalyticsIndicatorContestDto,
          LmsAnalyticsIndicatorContestDtoBuilder
        > {
  /// Idempotency key for this contest
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsAnalyticsIndicatorContestDto._();

  factory LmsAnalyticsIndicatorContestDto([
    void updates(LmsAnalyticsIndicatorContestDtoBuilder b),
  ]) = _$LmsAnalyticsIndicatorContestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAnalyticsIndicatorContestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAnalyticsIndicatorContestDto> get serializer =>
      _$LmsAnalyticsIndicatorContestDtoSerializer();
}

class _$LmsAnalyticsIndicatorContestDtoSerializer
    implements PrimitiveSerializer<LmsAnalyticsIndicatorContestDto> {
  @override
  final Iterable<Type> types = const [
    LmsAnalyticsIndicatorContestDto,
    _$LmsAnalyticsIndicatorContestDto,
  ];

  @override
  final String wireName = r'LmsAnalyticsIndicatorContestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAnalyticsIndicatorContestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAnalyticsIndicatorContestDto object, {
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
    required LmsAnalyticsIndicatorContestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAnalyticsIndicatorContestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAnalyticsIndicatorContestDtoBuilder();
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

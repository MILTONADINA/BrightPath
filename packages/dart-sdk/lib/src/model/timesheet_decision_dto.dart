//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/timesheet_review_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timesheet_decision_dto.g.dart';

/// TimesheetDecisionDto
///
/// Properties:
/// * [expectedVersion] - Current version the approver reviewed
/// * [review]
/// * [reason]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class TimesheetDecisionDto
    implements Built<TimesheetDecisionDto, TimesheetDecisionDtoBuilder> {
  /// Current version the approver reviewed
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'review')
  TimesheetReviewDto? get review;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TimesheetDecisionDto._();

  factory TimesheetDecisionDto([void updates(TimesheetDecisionDtoBuilder b)]) =
      _$TimesheetDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimesheetDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimesheetDecisionDto> get serializer =>
      _$TimesheetDecisionDtoSerializer();
}

class _$TimesheetDecisionDtoSerializer
    implements PrimitiveSerializer<TimesheetDecisionDto> {
  @override
  final Iterable<Type> types = const [
    TimesheetDecisionDto,
    _$TimesheetDecisionDto,
  ];

  @override
  final String wireName = r'TimesheetDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimesheetDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.review != null) {
      yield r'review';
      yield serializers.serialize(
        object.review,
        specifiedType: const FullType(TimesheetReviewDto),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimesheetDecisionDto object, {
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
    required TimesheetDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'review':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimesheetReviewDto),
          ) as TimesheetReviewDto;
          result.review.replace(valueDes);
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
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
  TimesheetDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimesheetDecisionDtoBuilder();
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

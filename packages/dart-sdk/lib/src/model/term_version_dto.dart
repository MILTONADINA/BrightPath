//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'term_version_dto.g.dart';

/// TermVersionDto
///
/// Properties:
/// * [expectedVersion] - Version the edit is based on (0 for the first version)
/// * [effectiveFrom] - First effective day (omit when correcting a version)
/// * [effectiveTo] - Last effective day, inclusive
/// * [correctsVersion] - Version to correct instead of changing terms
/// * [scheduleRef] - Schedule reference
/// * [locationRef] - Work-location reference
/// * [compensationRef] - Compensation reference (no amounts are stored here)
/// * [benefitsRef] - Benefits reference
/// * [noticeRef] - Reference to the employee notice served for this version
/// * [reason] - Reason for the change
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class TermVersionDto
    implements Built<TermVersionDto, TermVersionDtoBuilder> {
  /// Version the edit is based on (0 for the first version)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// First effective day (omit when correcting a version)
  @BuiltValueField(wireName: r'effective_from')
  String? get effectiveFrom;

  /// Last effective day, inclusive
  @BuiltValueField(wireName: r'effective_to')
  JsonObject? get effectiveTo;

  /// Version to correct instead of changing terms
  @BuiltValueField(wireName: r'corrects_version')
  num? get correctsVersion;

  /// Schedule reference
  @BuiltValueField(wireName: r'schedule_ref')
  String? get scheduleRef;

  /// Work-location reference
  @BuiltValueField(wireName: r'location_ref')
  String? get locationRef;

  /// Compensation reference (no amounts are stored here)
  @BuiltValueField(wireName: r'compensation_ref')
  String? get compensationRef;

  /// Benefits reference
  @BuiltValueField(wireName: r'benefits_ref')
  String? get benefitsRef;

  /// Reference to the employee notice served for this version
  @BuiltValueField(wireName: r'notice_ref')
  String? get noticeRef;

  /// Reason for the change
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TermVersionDto._();

  factory TermVersionDto([void updates(TermVersionDtoBuilder b)]) =
      _$TermVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermVersionDto> get serializer =>
      _$TermVersionDtoSerializer();
}

class _$TermVersionDtoSerializer
    implements PrimitiveSerializer<TermVersionDto> {
  @override
  final Iterable<Type> types = const [TermVersionDto, _$TermVersionDto];

  @override
  final String wireName = r'TermVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.correctsVersion != null) {
      yield r'corrects_version';
      yield serializers.serialize(
        object.correctsVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.scheduleRef != null) {
      yield r'schedule_ref';
      yield serializers.serialize(
        object.scheduleRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.locationRef != null) {
      yield r'location_ref';
      yield serializers.serialize(
        object.locationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.compensationRef != null) {
      yield r'compensation_ref';
      yield serializers.serialize(
        object.compensationRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.benefitsRef != null) {
      yield r'benefits_ref';
      yield serializers.serialize(
        object.benefitsRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.noticeRef != null) {
      yield r'notice_ref';
      yield serializers.serialize(
        object.noticeRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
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
    TermVersionDto object, {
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
    required TermVersionDtoBuilder result,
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
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'corrects_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.correctsVersion = valueDes;
          break;
        case r'schedule_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.scheduleRef = valueDes;
          break;
        case r'location_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.locationRef = valueDes;
          break;
        case r'compensation_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.compensationRef = valueDes;
          break;
        case r'benefits_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.benefitsRef = valueDes;
          break;
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.noticeRef = valueDes;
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
  TermVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermVersionDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'term_version_response_dto.g.dart';

/// TermVersionResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [version]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [scheduleRef]
/// * [locationRef]
/// * [compensationRef]
/// * [benefitsRef]
/// * [reason]
/// * [priorVersionId]
/// * [correctsVersionId]
/// * [supersededById]
/// * [noticeRef]
/// * [createdAt]
/// * [replayed] - True when this is the committed result of an earlier retry
@BuiltValue()
abstract class TermVersionResponseDto
    implements Built<TermVersionResponseDto, TermVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  @BuiltValueField(wireName: r'schedule_ref')
  JsonObject? get scheduleRef;

  @BuiltValueField(wireName: r'location_ref')
  JsonObject? get locationRef;

  @BuiltValueField(wireName: r'compensation_ref')
  JsonObject? get compensationRef;

  @BuiltValueField(wireName: r'benefits_ref')
  JsonObject? get benefitsRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'prior_version_id')
  JsonObject? get priorVersionId;

  @BuiltValueField(wireName: r'corrects_version_id')
  JsonObject? get correctsVersionId;

  @BuiltValueField(wireName: r'superseded_by_id')
  JsonObject? get supersededById;

  @BuiltValueField(wireName: r'notice_ref')
  JsonObject? get noticeRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// True when this is the committed result of an earlier retry
  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  TermVersionResponseDto._();

  factory TermVersionResponseDto([
    void updates(TermVersionResponseDtoBuilder b),
  ]) = _$TermVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermVersionResponseDto> get serializer =>
      _$TermVersionResponseDtoSerializer();
}

class _$TermVersionResponseDtoSerializer
    implements PrimitiveSerializer<TermVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    TermVersionResponseDto,
    _$TermVersionResponseDto,
  ];

  @override
  final String wireName = r'TermVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(Date),
      );
    }
    if (object.scheduleRef != null) {
      yield r'schedule_ref';
      yield serializers.serialize(
        object.scheduleRef,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.locationRef != null) {
      yield r'location_ref';
      yield serializers.serialize(
        object.locationRef,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.compensationRef != null) {
      yield r'compensation_ref';
      yield serializers.serialize(
        object.compensationRef,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.benefitsRef != null) {
      yield r'benefits_ref';
      yield serializers.serialize(
        object.benefitsRef,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.priorVersionId != null) {
      yield r'prior_version_id';
      yield serializers.serialize(
        object.priorVersionId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.correctsVersionId != null) {
      yield r'corrects_version_id';
      yield serializers.serialize(
        object.correctsVersionId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.supersededById != null) {
      yield r'superseded_by_id';
      yield serializers.serialize(
        object.supersededById,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.noticeRef != null) {
      yield r'notice_ref';
      yield serializers.serialize(
        object.noticeRef,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TermVersionResponseDto object, {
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
    required TermVersionResponseDtoBuilder result,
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
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'schedule_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.scheduleRef = valueDes;
          break;
        case r'location_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.locationRef = valueDes;
          break;
        case r'compensation_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.compensationRef = valueDes;
          break;
        case r'benefits_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.benefitsRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'prior_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
          break;
        case r'corrects_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.correctsVersionId = valueDes;
          break;
        case r'superseded_by_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.noticeRef = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TermVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermVersionResponseDtoBuilder();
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

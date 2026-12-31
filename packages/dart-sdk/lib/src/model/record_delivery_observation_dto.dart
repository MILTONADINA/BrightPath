//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_delivery_observation_dto.g.dart';

/// RecordDeliveryObservationDto
///
/// Properties:
/// * [intentId] - Client intent; an exact replay returns the same record
/// * [reason]
/// * [evidence]
/// * [provenance]
/// * [issueId]
/// * [recipientGuardianId]
/// * [channel]
/// * [state]
/// * [failureCode] - Required when FAILED
/// * [supersedesId]
@BuiltValue()
abstract class RecordDeliveryObservationDto
    implements
        Built<RecordDeliveryObservationDto,
            RecordDeliveryObservationDtoBuilder> {
  /// Client intent; an exact replay returns the same record
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  String get evidence;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  @BuiltValueField(wireName: r'issue_id')
  String get issueId;

  @BuiltValueField(wireName: r'recipient_guardian_id')
  String get recipientGuardianId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'state')
  RecordDeliveryObservationDtoStateEnum get state;
  // enum stateEnum {  PENDING,  FAILED,  };

  /// Required when FAILED
  @BuiltValueField(wireName: r'failure_code')
  JsonObject? get failureCode;

  @BuiltValueField(wireName: r'supersedes_id')
  JsonObject? get supersedesId;

  RecordDeliveryObservationDto._();

  factory RecordDeliveryObservationDto(
          [void updates(RecordDeliveryObservationDtoBuilder b)]) =
      _$RecordDeliveryObservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordDeliveryObservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordDeliveryObservationDto> get serializer =>
      _$RecordDeliveryObservationDtoSerializer();
}

class _$RecordDeliveryObservationDtoSerializer
    implements PrimitiveSerializer<RecordDeliveryObservationDto> {
  @override
  final Iterable<Type> types = const [
    RecordDeliveryObservationDto,
    _$RecordDeliveryObservationDto
  ];

  @override
  final String wireName = r'RecordDeliveryObservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordDeliveryObservationDto object, {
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
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'issue_id';
    yield serializers.serialize(
      object.issueId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_guardian_id';
    yield serializers.serialize(
      object.recipientGuardianId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RecordDeliveryObservationDtoStateEnum),
    );
    if (object.failureCode != null) {
      yield r'failure_code';
      yield serializers.serialize(
        object.failureCode,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordDeliveryObservationDto object, {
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
    required RecordDeliveryObservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'issue_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.issueId = valueDes;
          break;
        case r'recipient_guardian_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientGuardianId = valueDes;
          break;
        case r'channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(RecordDeliveryObservationDtoStateEnum),
          ) as RecordDeliveryObservationDtoStateEnum;
          result.state = valueDes;
          break;
        case r'failure_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.failureCode = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordDeliveryObservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordDeliveryObservationDtoBuilder();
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

class RecordDeliveryObservationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const RecordDeliveryObservationDtoStateEnum PENDING =
      _$recordDeliveryObservationDtoStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'FAILED')
  static const RecordDeliveryObservationDtoStateEnum FAILED =
      _$recordDeliveryObservationDtoStateEnum_FAILED;

  static Serializer<RecordDeliveryObservationDtoStateEnum> get serializer =>
      _$recordDeliveryObservationDtoStateEnumSerializer;

  const RecordDeliveryObservationDtoStateEnum._(String name) : super(name);

  static BuiltSet<RecordDeliveryObservationDtoStateEnum> get values =>
      _$recordDeliveryObservationDtoStateEnumValues;
  static RecordDeliveryObservationDtoStateEnum valueOf(String name) =>
      _$recordDeliveryObservationDtoStateEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_accommodation_decision_dto.g.dart';

/// RecordAccommodationDecisionDto
///
/// Properties:
/// * [expectedVersion] - Latest decision version the caller read (0 when none exists); a stale value is refused
/// * [decisionStatus]
/// * [operationalAdjustments] - Operational adjustments only; no clinical detail is accepted
/// * [reason] - Reason for the decision
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordAccommodationDecisionDto
    implements
        Built<
          RecordAccommodationDecisionDto,
          RecordAccommodationDecisionDtoBuilder
        > {
  /// Latest decision version the caller read (0 when none exists); a stale value is refused
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'decision_status')
  RecordAccommodationDecisionDtoDecisionStatusEnum get decisionStatus;
  // enum decisionStatusEnum {  approved,  withdrawn,  };

  /// Operational adjustments only; no clinical detail is accepted
  @BuiltValueField(wireName: r'operational_adjustments')
  BuiltList<RecordAccommodationDecisionDtoOperationalAdjustmentsEnum>
  get operationalAdjustments;
  // enum operationalAdjustmentsEnum {  extra_time,  accessible_room,  scribe,  };

  /// Reason for the decision
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordAccommodationDecisionDto._();

  factory RecordAccommodationDecisionDto([
    void updates(RecordAccommodationDecisionDtoBuilder b),
  ]) = _$RecordAccommodationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordAccommodationDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordAccommodationDecisionDto> get serializer =>
      _$RecordAccommodationDecisionDtoSerializer();
}

class _$RecordAccommodationDecisionDtoSerializer
    implements PrimitiveSerializer<RecordAccommodationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordAccommodationDecisionDto,
    _$RecordAccommodationDecisionDto,
  ];

  @override
  final String wireName = r'RecordAccommodationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordAccommodationDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision_status';
    yield serializers.serialize(
      object.decisionStatus,
      specifiedType: const FullType(
        RecordAccommodationDecisionDtoDecisionStatusEnum,
      ),
    );
    yield r'operational_adjustments';
    yield serializers.serialize(
      object.operationalAdjustments,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordAccommodationDecisionDtoOperationalAdjustmentsEnum),
      ]),
    );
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
    RecordAccommodationDecisionDto object, {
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
    required RecordAccommodationDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'decision_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordAccommodationDecisionDtoDecisionStatusEnum,
                    ),
                  )
                  as RecordAccommodationDecisionDtoDecisionStatusEnum;
          result.decisionStatus = valueDes;
          break;
        case r'operational_adjustments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        RecordAccommodationDecisionDtoOperationalAdjustmentsEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    RecordAccommodationDecisionDtoOperationalAdjustmentsEnum
                  >;
          result.operationalAdjustments.replace(valueDes);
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  RecordAccommodationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordAccommodationDecisionDtoBuilder();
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

class RecordAccommodationDecisionDtoDecisionStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const RecordAccommodationDecisionDtoDecisionStatusEnum approved =
      _$recordAccommodationDecisionDtoDecisionStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const RecordAccommodationDecisionDtoDecisionStatusEnum withdrawn =
      _$recordAccommodationDecisionDtoDecisionStatusEnum_withdrawn;

  static Serializer<RecordAccommodationDecisionDtoDecisionStatusEnum>
  get serializer =>
      _$recordAccommodationDecisionDtoDecisionStatusEnumSerializer;

  const RecordAccommodationDecisionDtoDecisionStatusEnum._(String name)
    : super(name);

  static BuiltSet<RecordAccommodationDecisionDtoDecisionStatusEnum>
  get values => _$recordAccommodationDecisionDtoDecisionStatusEnumValues;
  static RecordAccommodationDecisionDtoDecisionStatusEnum valueOf(
    String name,
  ) => _$recordAccommodationDecisionDtoDecisionStatusEnumValueOf(name);
}

class RecordAccommodationDecisionDtoOperationalAdjustmentsEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'extra_time')
  static const RecordAccommodationDecisionDtoOperationalAdjustmentsEnum
  extraTime =
      _$recordAccommodationDecisionDtoOperationalAdjustmentsEnum_extraTime;
  @BuiltValueEnumConst(wireName: r'accessible_room')
  static const RecordAccommodationDecisionDtoOperationalAdjustmentsEnum
  accessibleRoom =
      _$recordAccommodationDecisionDtoOperationalAdjustmentsEnum_accessibleRoom;
  @BuiltValueEnumConst(wireName: r'scribe')
  static const RecordAccommodationDecisionDtoOperationalAdjustmentsEnum scribe =
      _$recordAccommodationDecisionDtoOperationalAdjustmentsEnum_scribe;

  static Serializer<RecordAccommodationDecisionDtoOperationalAdjustmentsEnum>
  get serializer =>
      _$recordAccommodationDecisionDtoOperationalAdjustmentsEnumSerializer;

  const RecordAccommodationDecisionDtoOperationalAdjustmentsEnum._(String name)
    : super(name);

  static BuiltSet<RecordAccommodationDecisionDtoOperationalAdjustmentsEnum>
  get values =>
      _$recordAccommodationDecisionDtoOperationalAdjustmentsEnumValues;
  static RecordAccommodationDecisionDtoOperationalAdjustmentsEnum valueOf(
    String name,
  ) => _$recordAccommodationDecisionDtoOperationalAdjustmentsEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_safeguarding_escalation_record_dto.g.dart';

/// EmploymentSafeguardingEscalationRecordDto
///
/// Properties:
/// * [id]
/// * [reportId]
/// * [routeRef]
/// * [escalatedBy]
/// * [evidenceCustodyRef]
/// * [evidenceCustodianUserId]
@BuiltValue()
abstract class EmploymentSafeguardingEscalationRecordDto
    implements
        Built<
          EmploymentSafeguardingEscalationRecordDto,
          EmploymentSafeguardingEscalationRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'report_id')
  String get reportId;

  @BuiltValueField(wireName: r'route_ref')
  String get routeRef;

  @BuiltValueField(wireName: r'escalated_by')
  String get escalatedBy;

  @BuiltValueField(wireName: r'evidence_custody_ref')
  String? get evidenceCustodyRef;

  @BuiltValueField(wireName: r'evidence_custodian_user_id')
  String? get evidenceCustodianUserId;

  EmploymentSafeguardingEscalationRecordDto._();

  factory EmploymentSafeguardingEscalationRecordDto([
    void updates(EmploymentSafeguardingEscalationRecordDtoBuilder b),
  ]) = _$EmploymentSafeguardingEscalationRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentSafeguardingEscalationRecordDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentSafeguardingEscalationRecordDto> get serializer =>
      _$EmploymentSafeguardingEscalationRecordDtoSerializer();
}

class _$EmploymentSafeguardingEscalationRecordDtoSerializer
    implements PrimitiveSerializer<EmploymentSafeguardingEscalationRecordDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentSafeguardingEscalationRecordDto,
    _$EmploymentSafeguardingEscalationRecordDto,
  ];

  @override
  final String wireName = r'EmploymentSafeguardingEscalationRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentSafeguardingEscalationRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'report_id';
    yield serializers.serialize(
      object.reportId,
      specifiedType: const FullType(String),
    );
    yield r'route_ref';
    yield serializers.serialize(
      object.routeRef,
      specifiedType: const FullType(String),
    );
    yield r'escalated_by';
    yield serializers.serialize(
      object.escalatedBy,
      specifiedType: const FullType(String),
    );
    yield r'evidence_custody_ref';
    yield object.evidenceCustodyRef == null
        ? null
        : serializers.serialize(
            object.evidenceCustodyRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'evidence_custodian_user_id';
    yield object.evidenceCustodianUserId == null
        ? null
        : serializers.serialize(
            object.evidenceCustodianUserId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentSafeguardingEscalationRecordDto object, {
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
    required EmploymentSafeguardingEscalationRecordDtoBuilder result,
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
        case r'report_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportId = valueDes;
          break;
        case r'route_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeRef = valueDes;
          break;
        case r'escalated_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.escalatedBy = valueDes;
          break;
        case r'evidence_custody_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceCustodyRef = valueDes;
          break;
        case r'evidence_custodian_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceCustodianUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentSafeguardingEscalationRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentSafeguardingEscalationRecordDtoBuilder();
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

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_approval_record_dto.g.dart';

/// StaffPayrollApprovalRecordDto
///
/// Properties:
/// * [runId]
/// * [runVersion]
/// * [approverId]
/// * [cohortDigest]
/// * [calculationDigest]
/// * [approvedAt]
/// * [status]
/// * [invalidatedReason]
@BuiltValue()
abstract class StaffPayrollApprovalRecordDto
    implements
        Built<
          StaffPayrollApprovalRecordDto,
          StaffPayrollApprovalRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'runVersion')
  num get runVersion;

  @BuiltValueField(wireName: r'approverId')
  String get approverId;

  @BuiltValueField(wireName: r'cohortDigest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'calculationDigest')
  String get calculationDigest;

  @BuiltValueField(wireName: r'approvedAt')
  DateTime get approvedAt;

  @BuiltValueField(wireName: r'status')
  StaffPayrollApprovalRecordDtoStatusEnum get status;
  // enum statusEnum {  APPROVED,  INVALIDATED,  };

  @BuiltValueField(wireName: r'invalidatedReason')
  StaffPayrollApprovalRecordDtoInvalidatedReasonEnum? get invalidatedReason;
  // enum invalidatedReasonEnum {  SOURCE_CHANGED,  };

  StaffPayrollApprovalRecordDto._();

  factory StaffPayrollApprovalRecordDto([
    void updates(StaffPayrollApprovalRecordDtoBuilder b),
  ]) = _$StaffPayrollApprovalRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollApprovalRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollApprovalRecordDto> get serializer =>
      _$StaffPayrollApprovalRecordDtoSerializer();
}

class _$StaffPayrollApprovalRecordDtoSerializer
    implements PrimitiveSerializer<StaffPayrollApprovalRecordDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollApprovalRecordDto,
    _$StaffPayrollApprovalRecordDto,
  ];

  @override
  final String wireName = r'StaffPayrollApprovalRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollApprovalRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'runVersion';
    yield serializers.serialize(
      object.runVersion,
      specifiedType: const FullType(num),
    );
    yield r'approverId';
    yield serializers.serialize(
      object.approverId,
      specifiedType: const FullType(String),
    );
    yield r'cohortDigest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'calculationDigest';
    yield serializers.serialize(
      object.calculationDigest,
      specifiedType: const FullType(String),
    );
    yield r'approvedAt';
    yield serializers.serialize(
      object.approvedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(StaffPayrollApprovalRecordDtoStatusEnum),
    );
    yield r'invalidatedReason';
    yield object.invalidatedReason == null
        ? null
        : serializers.serialize(
            object.invalidatedReason,
            specifiedType: const FullType.nullable(
              StaffPayrollApprovalRecordDtoInvalidatedReasonEnum,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollApprovalRecordDto object, {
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
    required StaffPayrollApprovalRecordDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'runVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.runVersion = valueDes;
          break;
        case r'approverId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approverId = valueDes;
          break;
        case r'cohortDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortDigest = valueDes;
          break;
        case r'calculationDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calculationDigest = valueDes;
          break;
        case r'approvedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.approvedAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollApprovalRecordDtoStatusEnum,
                    ),
                  )
                  as StaffPayrollApprovalRecordDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'invalidatedReason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      StaffPayrollApprovalRecordDtoInvalidatedReasonEnum,
                    ),
                  )
                  as StaffPayrollApprovalRecordDtoInvalidatedReasonEnum?;
          if (valueDes == null) continue;
          result.invalidatedReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollApprovalRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollApprovalRecordDtoBuilder();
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

class StaffPayrollApprovalRecordDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const StaffPayrollApprovalRecordDtoStatusEnum APPROVED =
      _$staffPayrollApprovalRecordDtoStatusEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'INVALIDATED')
  static const StaffPayrollApprovalRecordDtoStatusEnum INVALIDATED =
      _$staffPayrollApprovalRecordDtoStatusEnum_INVALIDATED;

  static Serializer<StaffPayrollApprovalRecordDtoStatusEnum> get serializer =>
      _$staffPayrollApprovalRecordDtoStatusEnumSerializer;

  const StaffPayrollApprovalRecordDtoStatusEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollApprovalRecordDtoStatusEnum> get values =>
      _$staffPayrollApprovalRecordDtoStatusEnumValues;
  static StaffPayrollApprovalRecordDtoStatusEnum valueOf(String name) =>
      _$staffPayrollApprovalRecordDtoStatusEnumValueOf(name);
}

class StaffPayrollApprovalRecordDtoInvalidatedReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SOURCE_CHANGED')
  static const StaffPayrollApprovalRecordDtoInvalidatedReasonEnum
  SOURCE_CHANGED =
      _$staffPayrollApprovalRecordDtoInvalidatedReasonEnum_SOURCE_CHANGED;

  static Serializer<StaffPayrollApprovalRecordDtoInvalidatedReasonEnum>
  get serializer =>
      _$staffPayrollApprovalRecordDtoInvalidatedReasonEnumSerializer;

  const StaffPayrollApprovalRecordDtoInvalidatedReasonEnum._(String name)
    : super(name);

  static BuiltSet<StaffPayrollApprovalRecordDtoInvalidatedReasonEnum>
  get values => _$staffPayrollApprovalRecordDtoInvalidatedReasonEnumValues;
  static StaffPayrollApprovalRecordDtoInvalidatedReasonEnum valueOf(
    String name,
  ) => _$staffPayrollApprovalRecordDtoInvalidatedReasonEnumValueOf(name);
}

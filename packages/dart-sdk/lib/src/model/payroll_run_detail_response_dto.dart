//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payroll_run_export_ref_response_dto.dart';
import 'package:brightpath_api/src/model/payroll_run_approval_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_run_detail_response_dto.g.dart';

/// PayrollRunDetailResponseDto
///
/// Properties:
/// * [runId]
/// * [version]
/// * [status]
/// * [cohortDigest]
/// * [calculationDigest]
/// * [memberCount]
/// * [organizationId]
/// * [periodStart]
/// * [periodEnd]
/// * [parentRunId]
/// * [currency]
/// * [approvalCurrent]
/// * [approvals]
/// * [exports]
/// * [instructionCount]
/// * [correctionVersionCount]
@BuiltValue()
abstract class PayrollRunDetailResponseDto
    implements
        Built<PayrollRunDetailResponseDto, PayrollRunDetailResponseDtoBuilder> {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  PayrollRunDetailResponseDtoStatusEnum get status;
  // enum statusEnum {  DRAFT,  FROZEN,  CALCULATED,  APPROVED,  EXPORTED,  CLOSED,  };

  @BuiltValueField(wireName: r'cohortDigest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'calculationDigest')
  String? get calculationDigest;

  @BuiltValueField(wireName: r'memberCount')
  num get memberCount;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'periodStart')
  String get periodStart;

  @BuiltValueField(wireName: r'periodEnd')
  String get periodEnd;

  @BuiltValueField(wireName: r'parentRunId')
  String? get parentRunId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'approvalCurrent')
  bool get approvalCurrent;

  @BuiltValueField(wireName: r'approvals')
  BuiltList<PayrollRunApprovalResponseDto> get approvals;

  @BuiltValueField(wireName: r'exports')
  BuiltList<PayrollRunExportRefResponseDto> get exports;

  @BuiltValueField(wireName: r'instructionCount')
  num get instructionCount;

  @BuiltValueField(wireName: r'correctionVersionCount')
  num get correctionVersionCount;

  PayrollRunDetailResponseDto._();

  factory PayrollRunDetailResponseDto([
    void updates(PayrollRunDetailResponseDtoBuilder b),
  ]) = _$PayrollRunDetailResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollRunDetailResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRunDetailResponseDto> get serializer =>
      _$PayrollRunDetailResponseDtoSerializer();
}

class _$PayrollRunDetailResponseDtoSerializer
    implements PrimitiveSerializer<PayrollRunDetailResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollRunDetailResponseDto,
    _$PayrollRunDetailResponseDto,
  ];

  @override
  final String wireName = r'PayrollRunDetailResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRunDetailResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PayrollRunDetailResponseDtoStatusEnum),
    );
    yield r'cohortDigest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'calculationDigest';
    yield object.calculationDigest == null
        ? null
        : serializers.serialize(
            object.calculationDigest,
            specifiedType: const FullType.nullable(String),
          );
    yield r'memberCount';
    yield serializers.serialize(
      object.memberCount,
      specifiedType: const FullType(num),
    );
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'periodStart';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(String),
    );
    yield r'periodEnd';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(String),
    );
    yield r'parentRunId';
    yield object.parentRunId == null
        ? null
        : serializers.serialize(
            object.parentRunId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'approvalCurrent';
    yield serializers.serialize(
      object.approvalCurrent,
      specifiedType: const FullType(bool),
    );
    yield r'approvals';
    yield serializers.serialize(
      object.approvals,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollRunApprovalResponseDto),
      ]),
    );
    yield r'exports';
    yield serializers.serialize(
      object.exports,
      specifiedType: const FullType(BuiltList, [
        FullType(PayrollRunExportRefResponseDto),
      ]),
    );
    yield r'instructionCount';
    yield serializers.serialize(
      object.instructionCount,
      specifiedType: const FullType(num),
    );
    yield r'correctionVersionCount';
    yield serializers.serialize(
      object.correctionVersionCount,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollRunDetailResponseDto object, {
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
    required PayrollRunDetailResponseDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollRunDetailResponseDtoStatusEnum,
                    ),
                  )
                  as PayrollRunDetailResponseDtoStatusEnum;
          result.status = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.calculationDigest = valueDes;
          break;
        case r'memberCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.memberCount = valueDes;
          break;
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'periodStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodStart = valueDes;
          break;
        case r'periodEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodEnd = valueDes;
          break;
        case r'parentRunId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentRunId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'approvalCurrent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.approvalCurrent = valueDes;
          break;
        case r'approvals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollRunApprovalResponseDto),
                    ]),
                  )
                  as BuiltList<PayrollRunApprovalResponseDto>;
          result.approvals.replace(valueDes);
          break;
        case r'exports':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PayrollRunExportRefResponseDto),
                    ]),
                  )
                  as BuiltList<PayrollRunExportRefResponseDto>;
          result.exports.replace(valueDes);
          break;
        case r'instructionCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.instructionCount = valueDes;
          break;
        case r'correctionVersionCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.correctionVersionCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollRunDetailResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollRunDetailResponseDtoBuilder();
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

class PayrollRunDetailResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const PayrollRunDetailResponseDtoStatusEnum DRAFT =
      _$payrollRunDetailResponseDtoStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'FROZEN')
  static const PayrollRunDetailResponseDtoStatusEnum FROZEN =
      _$payrollRunDetailResponseDtoStatusEnum_FROZEN;
  @BuiltValueEnumConst(wireName: r'CALCULATED')
  static const PayrollRunDetailResponseDtoStatusEnum CALCULATED =
      _$payrollRunDetailResponseDtoStatusEnum_CALCULATED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const PayrollRunDetailResponseDtoStatusEnum APPROVED =
      _$payrollRunDetailResponseDtoStatusEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'EXPORTED')
  static const PayrollRunDetailResponseDtoStatusEnum EXPORTED =
      _$payrollRunDetailResponseDtoStatusEnum_EXPORTED;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PayrollRunDetailResponseDtoStatusEnum CLOSED =
      _$payrollRunDetailResponseDtoStatusEnum_CLOSED;

  static Serializer<PayrollRunDetailResponseDtoStatusEnum> get serializer =>
      _$payrollRunDetailResponseDtoStatusEnumSerializer;

  const PayrollRunDetailResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PayrollRunDetailResponseDtoStatusEnum> get values =>
      _$payrollRunDetailResponseDtoStatusEnumValues;
  static PayrollRunDetailResponseDtoStatusEnum valueOf(String name) =>
      _$payrollRunDetailResponseDtoStatusEnumValueOf(name);
}

//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_run_list_item_response_dto.g.dart';

/// PayrollRunListItemResponseDto
///
/// Properties:
/// * [runId]
/// * [organizationId]
/// * [periodStart]
/// * [periodEnd]
/// * [version]
/// * [parentRunId]
/// * [status]
/// * [cohortDigest]
/// * [calculationDigest]
/// * [memberCount]
/// * [currency]
@BuiltValue()
abstract class PayrollRunListItemResponseDto
    implements
        Built<
          PayrollRunListItemResponseDto,
          PayrollRunListItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  @BuiltValueField(wireName: r'periodStart')
  String get periodStart;

  @BuiltValueField(wireName: r'periodEnd')
  String get periodEnd;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'parentRunId')
  String? get parentRunId;

  @BuiltValueField(wireName: r'status')
  PayrollRunListItemResponseDtoStatusEnum get status;
  // enum statusEnum {  DRAFT,  FROZEN,  CALCULATED,  APPROVED,  EXPORTED,  CLOSED,  };

  @BuiltValueField(wireName: r'cohortDigest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'calculationDigest')
  String? get calculationDigest;

  @BuiltValueField(wireName: r'memberCount')
  num get memberCount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  PayrollRunListItemResponseDto._();

  factory PayrollRunListItemResponseDto([
    void updates(PayrollRunListItemResponseDtoBuilder b),
  ]) = _$PayrollRunListItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollRunListItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRunListItemResponseDto> get serializer =>
      _$PayrollRunListItemResponseDtoSerializer();
}

class _$PayrollRunListItemResponseDtoSerializer
    implements PrimitiveSerializer<PayrollRunListItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollRunListItemResponseDto,
    _$PayrollRunListItemResponseDto,
  ];

  @override
  final String wireName = r'PayrollRunListItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRunListItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'parentRunId';
    yield object.parentRunId == null
        ? null
        : serializers.serialize(
            object.parentRunId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PayrollRunListItemResponseDtoStatusEnum),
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
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollRunListItemResponseDto object, {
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
    required PayrollRunListItemResponseDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollRunListItemResponseDtoStatusEnum,
                    ),
                  )
                  as PayrollRunListItemResponseDtoStatusEnum;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollRunListItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollRunListItemResponseDtoBuilder();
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

class PayrollRunListItemResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const PayrollRunListItemResponseDtoStatusEnum DRAFT =
      _$payrollRunListItemResponseDtoStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'FROZEN')
  static const PayrollRunListItemResponseDtoStatusEnum FROZEN =
      _$payrollRunListItemResponseDtoStatusEnum_FROZEN;
  @BuiltValueEnumConst(wireName: r'CALCULATED')
  static const PayrollRunListItemResponseDtoStatusEnum CALCULATED =
      _$payrollRunListItemResponseDtoStatusEnum_CALCULATED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const PayrollRunListItemResponseDtoStatusEnum APPROVED =
      _$payrollRunListItemResponseDtoStatusEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'EXPORTED')
  static const PayrollRunListItemResponseDtoStatusEnum EXPORTED =
      _$payrollRunListItemResponseDtoStatusEnum_EXPORTED;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PayrollRunListItemResponseDtoStatusEnum CLOSED =
      _$payrollRunListItemResponseDtoStatusEnum_CLOSED;

  static Serializer<PayrollRunListItemResponseDtoStatusEnum> get serializer =>
      _$payrollRunListItemResponseDtoStatusEnumSerializer;

  const PayrollRunListItemResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PayrollRunListItemResponseDtoStatusEnum> get values =>
      _$payrollRunListItemResponseDtoStatusEnumValues;
  static PayrollRunListItemResponseDtoStatusEnum valueOf(String name) =>
      _$payrollRunListItemResponseDtoStatusEnumValueOf(name);
}
